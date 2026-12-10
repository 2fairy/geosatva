// Fixed polygon incidence from a polar geodesic dome. Each replacement face
// remains a plane. The bounded fit can also move support planes inward. The
// final affine fit restores exact extents and is checked in both directions.
import {add,sub,mul,cross,dot,mag,mean,dist,unit} from './geometry.js';
import {boundedShell,gridSeed,panelSizes} from './modular-shell.js';
import {applyCrownSlope} from './crown-slope.js';
import {freeUnionCells} from './free-union.js';
import {analyzeDrainage} from './roof-drainage.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {planGap} from './docking.js';
const eps=1e-6,key=p=>p.map(x=>Math.round(x/eps)).join('/');
const bounds=ps=>[0,1,2].map(k=>[Math.min(...ps.map(p=>p[k])),Math.max(...ps.map(p=>p[k]))]);
function measure(fs){
 let volume=0,foot=0;
 for(const f of fs){
  const area=f.p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,f.p[0]),sub(f.p[i+2],f.p[0])))/2,0);
  volume+=dot(f.p[0],f.n)*area/3;if(f.bottom)foot+=area
 }return {volume,foot}
}
const positiveRing=(p,n)=>p.every((q,i)=>{
 const a=sub(q,p[(i+p.length-1)%p.length]),b=sub(p[(i+1)%p.length],q);
 return mag(a)>eps&&dot(cross(a,b),n)>1e-5*mag(a)*mag(b)
});
function fitTemplate(template,pts,bb,minimum,slack,cap=0,symmetric=false){
 const fs=[...template.faces,{p:template.floor,n:[0,-1,0],bottom:true}],floor=fs.length-1;
 const h=fs.map(({n})=>{
  let high=-Infinity;
  for(const p of pts)high=Math.max(high,p[0]*n[0]+p[1]*n[1]+p[2]*n[2]);
  return high;
 });
 const lo=h.map((v,i)=>cap&&i!==floor?v-.19:v);
 const nodes=new Map();
 fs.forEach((f,i)=>f.p.forEach(q=>{const k=key(q),v=nodes.get(k)??{q,ids:[]};nodes.set(k,v);v.ids.push(i)}));
 for(const v of nodes.values()){
  if(v.ids.length!==3)return;
  const [a,b,c]=v.ids.map(i=>fs[i].n),den=dot(a,cross(b,c));if(Math.abs(den)<1e-6)return;
  v.coeff=[cross(b,c),cross(c,a),cross(a,b)].map(t=>mul(t,1/den))
 }
 const ring=fs.map(f=>f.p.map(q=>nodes.get(key(q))));
 const constraints=[],seen=new Set();
 const constraint=(terms,low)=>{
  const ks=new Map();for(const [v,u] of terms)for(let k=0;k<3;k++){
   const j=v.ids[k];if(j!==floor)ks.set(j,(ks.get(j)??0)+dot(u,v.coeff[k]))
  }const arr=[...ks].filter(([,v])=>Math.abs(v)>1e-10);
  if(arr.length)constraints.push({arr,low,den:arr.reduce((s,p)=>s+p[1]**2,0)})
 };
 for(const r of ring)for(const [i,v] of r.entries()){
  const w=r[(i+1)%r.length],k=[key(v.q),key(w.q)].sort().join(';');
  if(seen.has(k))continue;seen.add(k);
  const u=unit(sub(w.q,v.q));constraint([[w,u],[v,mul(u,-1)]],Math.min(minimum,.65*dist(w.q,v.q)))
  if(cap)constraint([[v,u],[w,mul(u,-1)]],-cap);
 }
 for(const v of nodes.values())for(let j=0;j<3;j++){
  const u=[0,0,0];u[j]=1;const tol=slack[j];
  constraint([[v,u]],bb[j][0]-tol);constraint([[v,mul(u,-1)]],-bb[j][1]-tol)
 }
 // Project successively onto linear half-spaces. If an incompatible normal
 // fan cannot satisfy the bounded solve we discard it; no distorted face
 // is emitted. All inequalities are checked again on the resulting mesh.
 // The same sparse rows are visited up to 260 times. Pack coefficients
 // once, keeping the insertion order and arithmetic of each projection.
 const terms=constraints.reduce((sum,c)=>sum+c.arr.length,0);
 const indices=new Uint32Array(terms),coefficients=new Float64Array(terms);
 let offset=0;
 for(const row of constraints){
  row.start=offset;
  for(const [index,coefficient] of row.arr){
   indices[offset]=index;
   coefficients[offset++]=coefficient;
  }
  row.end=offset;
 }
 let error=Infinity;
 const previous=new Float64Array(h.length);
 for(let sweep=0;sweep<260&&error>5e-8;sweep++){
  previous.set(h);
  error=0;
  for(const {start,end,low,den} of constraints){
   let projection=0;
   for(let i=start;i<end;i++)projection+=h[indices[i]]*coefficients[i];
   const deficit=low-projection;
   if(deficit<=1e-9)continue;
   error=Math.max(error,deficit);
   for(let i=start;i<end;i++)h[indices[i]]+=deficit*coefficients[i]/den;
  }
  let changed=false;
  for(let j=0;j<floor;j++){
   error=Math.max(error,lo[j]-h[j]);
   h[j]=Math.max(h[j],lo[j]);
   if(h[j]!==previous[j])changed=true;
  }
  // An exact fixed point will repeat the same residual on every later sweep.
  if(!changed)break;
 }
 // Reflection preserves each linear constraint. Average paired plane
 // distances before intersecting them to remove projection-order bias.
 if(symmetric){
  const ids=new Map(fs.map((f,i)=>[key(f.n),i]));
  for(const [i,{n:[x,y,z]}] of fs.entries()){
   const j=ids.get(key([-x,y,z]));if(j==null)return;
   // Each plane is offset from the pair midpoint, not the world origin.
   const mid=(h[i]+h[j])/2,delta=x*(bb[0][0]+bb[0][1])/2;
   h[i]=mid+delta;h[j]=mid-delta
  }
 }

 if(error>eps)return;
 for(const v of nodes.values()){
  v.p=v.coeff.reduce((p,c,i)=>add(p,mul(c,h[v.ids[i]])),[0,0,0]);
  if(fs.some((f,j)=>dot(v.p,f.n)>h[j]+eps))return;
 }
 const body=fs.map((f,i)=>({...f,p:ring[i].map(v=>v.p)}));
 // Floor winding can differ between source templates; the bottom has no rails.
 if(!body.slice(0,-1).every(f=>[5,6].includes(f.p.length)&&positiveRing(f.p,f.n)))return;
 return body
}
// Euclidean distance to a closed convex solid. The nearest point lies on
// a visible face, or on one of its boundary segments.
function distanceTo(b){
 const faces=b.map(f=>{
  const orient=Math.sign(f.p.reduce((s,p,i)=>s+dot(cross(sub(p,f.p[0]),sub(f.p[(i+1)%f.p.length],f.p[0])),f.n),0))||1;
  return {o:f.p[0],n:f.n,edges:f.p.map((a,i)=>{const u=sub(f.p[(i+1)%f.p.length],a);
   return {a,u,d:dot(u,u),side:mul(cross(f.n,u),orient)}})}
 });
 // This loop runs for every sampled point against every face. Keep the
 // same projections and edge distances without allocating temporary vectors.
 return (p,threshold=0)=>{
  let best=Infinity;
  for(const {o,n,edges} of faces){
   const d=(p[0]-o[0])*n[0]+(p[1]-o[1])*n[1]+(p[2]-o[2])*n[2];
   if(d<=1e-8||d>=best)continue;
   let inside=true;
   for(const {a,side} of edges){
    const value=(p[0]-a[0])*side[0]+(p[1]-a[1])*side[1]+(p[2]-a[2])*side[2];
    if(value< -1e-9){inside=false;break}
   }
   if(inside){if(d<=threshold)return d;best=d;continue}
   for(const {a,u,d:den} of edges){
    const x=p[0]-a[0],y=p[1]-a[1],z=p[2]-a[2];
    const t=Math.max(0,Math.min(1,(x*u[0]+y*u[1]+z*u[2])/den));
    best=Math.min(best,Math.hypot(x-u[0]*t,y-u[1]*t,z-u[2]*t));
    if(best<=threshold)return best;
   }
  }return Number.isFinite(best)?best:0
 }
}
function sampleDeviation(body,inward,distances,maxOut,score,bestRank){
 let outward=0,samples=0;
 for(const f of body)for(let i=1;i<f.p.length-1;i++){
  const [a,b,c]=[f.p[0],f.p[i],f.p[i+1]],u=sub(b,a),v=sub(c,a);
  const steps=Math.max(1,Math.ceil(Math.max(mag(u),mag(v),dist(b,c))/.42));
  for(let j=0;j<=steps;j++)for(let k=0;k<=steps-j;k++){const p=add(a,add(mul(u,j/steps),mul(v,k/steps)));
   // Once one host is nearer than the known maximum, the remaining
   // hosts cannot increase this sample's contribution to the maximum.
   let nearest=Infinity;
   for(const fn of distances){
    nearest=Math.min(nearest,fn(p,outward));
    if(nearest<=outward)break;
   }
   outward=Math.max(outward,nearest);
   if(outward>maxOut||Math.max(inward,outward)+.3*inward+.8*score>=bestRank)return null;
   samples++;
  }
 }
 return {inwardDeviation:inward,outwardDeviation:outward,maxDeviation:Math.max(inward,outward),sampleSpacing:.42,samples}
}
function exactBounds(body,bb){
 const old=bounds(body.flatMap(f=>f.p)),scale=old.map(([a,b],k)=>(bb[k][1]-bb[k][0])/(b-a));
 return body.map(f=>({...f,n:unit(f.n.map((x,k)=>x/scale[k])),p:f.p.map(p=>p.map((x,k)=>(x-old[k][0])*scale[k]+bb[k][0]))}))
}
function stocks(parts,faces,edges){
 const rs=buildRails({freePlacement:true,strictPanels:true,parts,faces,edges},parts[0].designStock).rails;
 for(const r of rs){r.floorY=0;if(r.issues.some(v=>v!=='ends'))return false}
 const ss=buildRailSolids(rs);return !ss.some(s=>!s.valid||s.limitedSection||[s.endAContact,s.endBContact].some(e=>e?.contactArea===0)||
 [...s.endAPlanes,...s.endBPlanes].some(p=>p.neighbour!=null&&p.contactArea<=1e-6))&&!otherRailIntersections(rs,ss).length
}
export function planStrictShell(parts,solids,contours){
 // Retain the tighter fit whenever it already closes the seam.
 return solveShell(parts,solids,contours,false)??(parts.length===2?solveShell(parts,solids,contours,true):null)
}
export function probeShell(parts,solids,contours){
 return solveShell(parts,solids,contours,true,true)
}
function solveShell(parts,solids,contours,retry,probe=false){
 if(parts.length<2||parts.length>5||solids.length!==parts.length||parts.some(d=>d.dir==='top'||d.link?.manual||Math.abs(d.y)>eps))return null;
 const floors=solids.map(b=>b.find(f=>f.bottom)?.p);if(floors.some(p=>!p?.length))return null;
 const connected=new Set([0]);for(const i of connected)for(let j=0;j<parts.length;j++)if(!connected.has(j)&&planGap(floors[i],floors[j])< -eps)connected.add(j);
 if(connected.size!==parts.length)return null;
 const pts=[...new Map(solids.flat(1).flatMap(f=>f.p.map(p=>[key(p),p]))).values()];
 const bb=bounds(pts),dims=bb.map(([a,b])=>b-a),reference=measure(freeUnionCells(solids));
 const {maxCellArea}=parts[0];
 const native=parts[0].local.meshInfo?.template??'3/1',target=boundedShell(dims[0],dims[2],dims[1],undefined,maxCellArea).meshInfo.template;
 const edgesOfModules=parts.flatMap(p=>p.local.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((q,i)=>dist(q,f.p[(i+1)%f.p.length])))).sort((a,b)=>a-b);
 const moduleEdge=edgesOfModules[edgesOfModules.length>>1];if(!(moduleEdge>eps))return null;
 // Design limits, not workshop tolerances. An inward change is limited to
 // three tenths of one native hex side. Filling the saddle between two caps
 // can use up to four fifths of a side, bounded by the overall footprint.
 // With middle extension enabled, a pair can fill its saddle by up to
 // one module. Keep the same global volume, footprint and panel limits.
 // Retry overlapping hosts up to a 2:1 size ratio. Different meshes need
 // additional orientations, still subject to the same footprint and volume limits.
 // Only impose exact reflection when both hosts are actually aligned.
 const span=Math.min(dims[0],dims[2]);
 const closePair=parts.length===2&&['w','l','h'].every(k=>Math.abs(parts[0][k]-parts[1][k])<=.5*Math.max(parts[0][k],parts[1][k]));
 const unequal=retry&&closePair&&parts[0].local.meshInfo?.template!==parts[1].local.meshInfo?.template;
 const twin=closePair&&Math.abs(parts[0].z-parts[1].z)<eps&&Math.abs(parts[0].x-parts[1].x)>eps&&['w','l','h'].every(k=>Math.abs(parts[0][k]-parts[1][k])<eps);
 if(retry&&!closePair)return null;
 const relaxed=retry&&closePair;
 const pair=parts.length===2&&parts.some(p=>p.extendMiddle);
 // Retessellating one host must not let it dominate the seam budget by
 // sheer face count. Use the coarser host's pitch for mismatched grids.
 // A finer manufacturing grid must not shrink the available saddle.
 // Anchor the retry to the same homes at their original panel setting.
 const seamPitch=maxCellArea==null?moduleEdge:Math.max(...parts.map(p=>boundedShell(p.w,p.l,p.h).meshInfo.median));
 const jointPitch=maxCellArea!=null?seamPitch:unequal?Math.max(...parts.map(p=>p.local.meshInfo?.median??moduleEdge)):moduleEdge;
 const maxIn=unequal?Math.min(jointPitch,.14*span):relaxed?Math.min(.8*jointPitch,.14*span):twin?Math.min(.7*moduleEdge,.12*span):pair?Math.min(.4*moduleEdge,.06*span):Math.min(.30*moduleEdge,.055*span);
 const maxOut=unequal?Math.min(1.6*jointPitch,.2*span):relaxed?Math.min(1.3*jointPitch,.22*span):twin?Math.min(moduleEdge,.17*span):pair?Math.min(moduleEdge,.14*span):Math.min(.80*moduleEdge,.11*span);
 const templates=[...new Set([target,native,'3/1','2/1','4/2','3/2','5/2',...(twin||relaxed?['5/3','6/3']:[])])];
 const direction=Math.atan2(parts[1].z-parts[0].z,parts[1].x-parts[0].x);
 const candidates=[],distances=solids.map(distanceTo);
 const addCandidate=(body,t,style)=>{
  const area=measure(body),dv=area.volume/reference.volume-1,df=area.foot/reference.foot-1;
  if(Math.abs(dv)>.13||Math.abs(df)>.10)return;
  // Every shape is remeasured after fitting; control domes retain their positions.
  const signature=[t,dv.toFixed(7),df.toFixed(7)].join('/');if(candidates.some(c=>c.signature===signature))return;
  // A close fit to the saddle alone can stretch one cell over the whole roof.
  // Compare the worst panel and span against the original 6 m dome kit.
  const sizes=panelSizes(body,maxCellArea);if(!sizes.within)return;
  let longest=0;
  for(const f of body)if(!f.bottom){
   const p=f.p;
   for(let i=0;i<p.length;i++)longest=Math.max(longest,dist(p[i],p[(i+1)%p.length]));
  }
  if((twin||relaxed)&&body.some(f=>f.p.some((p,i)=>dist(p,f.p[(i+1)%f.p.length])<.14)))return;
  if(longest>2.1)return;
  const penalty=2*Math.max(0,longest-2.05)+sizes.areaCV**2+.13*longest;
  candidates.push({body,t,dv,df,sizes,signature,style,score:Math.abs(dv)+Math.abs(df)+penalty})
 };
 const symmetric=twin||parts.length===3&&parts.some(p=>p.reflectFrom)&&parts[0].dir==="root";
 const angles=symmetric?[0]:[...new Set([0,direction,Math.PI/10,...(unequal?[Math.PI/2,-Math.PI/10]:[])].map(v=>Math.round(v*1e8)/1e8))];
 for(const t of probe?new Set([target,'6/3','5/2']):templates)for(const angle of probe?[0]:angles)for(const fraction of probe?[0]:[0,.5]){
  const co=Math.cos(angle),si=Math.sin(angle),turn=p=>[co*p[0]-si*p[2],p[1],si*p[0]+co*p[2]];
  const inv=p=>[co*p[0]+si*p[2],p[1],-si*p[0]+co*p[2]];
  const bx=bounds(pts.map(inv)),d=bx.map(([a,b])=>b-a),center=turn(bx.map(([a,b],k)=>k===1?a:(a+b)/2));
  const dimsOf=solids.map(b=>bounds(b.flatMap(f=>f.p).map(inv)).map(([a,b])=>b-a));
  const normDim=d.map((v,k)=>(1-fraction)*v+fraction*dimsOf.reduce((s,d)=>s+d[k],0)/dimsOf.length);
  let s=gridSeed(normDim[0],normDim[2],normDim[1],t,maxCellArea);
  if(parts.some(p=>p.local.crownSlope?.actualPercent>0)){
   const seed=s;
   for(const grade of [5,2.5,1.25,.625]){
    s=applyCrownSlope(seed,grade);
    if(maxCellArea==null||!s.faces.some(f=>f.crownAdjusted&&f.p.some((p,i)=>dist(p,f.p[(i+1)%f.p.length])<.17)))break
   }
  }
  const point=q=>add(turn(q),center);
  s={...s,faces:s.faces.map(f=>({...f,n:turn(f.n),p:f.p.map(point)})),floor:s.floor.map(point)};
  const original=[...s.faces,{p:s.floor,n:[0,-1,0],bottom:true}];
  // Compress across the first oblique axis (the centre line when angled).
  // All rows share the affine deformation and retain common vertices.
  if(relaxed&&!fraction&&!symmetric&&angle===angles[1]){
   for(const ratio of [.65,.7,.75,.8,.85,.9]){
    const scale=[1,1,ratio];
    const oriented=original.map(f=>({...f,n:turn(unit(inv(f.n).map((x,k)=>x/scale[k]))),p:f.p.map(p=>point(inv(sub(p,center)).map((x,k)=>x*scale[k])))}));
    addCandidate(exactBounds(oriented,bb),t,'oriented')
   }
  }
  if(!fraction)addCandidate(exactBounds(original,bb),t,'affine');
  for(const cap of probe?[0]:[0,1.85]){
   const body=fitTemplate(s,pts,bb,.30,dims.map(x=>x*.05),cap,symmetric);
   if(!body)continue;
   for(const a of (unequal?[0,.08,.16,.24,.32,.41,.5,.6,.7,.78,.85]:[0,.16,.32,.5,.7,.85])){
    const blended=body.map((f,i)=>({...f,p:f.p.map((p,j)=>add(mul(p,1-a),mul(original[i].p[j],a)))}));
    addCandidate(exactBounds(blended,bb),t,'support')
   }
  }
 }
 const coarse=candidates.map(c=>{
  // The maximum distance to a convex target occurs at a source vertex.
  const fn=distanceTo(c.body);
  let inside=0;
  for(const p of pts){
   inside=Math.max(inside,fn(p));
   if(inside>maxIn)return null;
  }
  const outside=Math.max(...c.body.filter(f=>!f.bottom).map(f=>Math.min(...distances.map(fn=>fn(mean(f.p))))));
  return {...c,inside,estimate:Math.max(inside,outside)+.3*inside+.8*c.score}
 }).filter(Boolean);
 const shortlist=coarse.sort((a,b)=>a.estimate-b.estimate).slice(0,twin||relaxed?80:16);
 // Rank only improves when a fully validated shell wins. The running
 // maximum deviation is a lower bound, so a later tie cannot displace it.
 let bestRank=Infinity,best=null;
 for(const c of shortlist){
  const deviation=sampleDeviation(c.body,c.inside,distances,maxOut,c.score,bestRank);
  if(!deviation)continue;
  const {body,t,style,dv,df}=c,counts={};
  for(const [i,f] of body.entries()){
   const q=mean(f.p),residuals=solids.map(s=>Math.max(...s.map(g=>dot(sub(q,g.p[0]),g.n))));
   const id=parts[residuals.indexOf(Math.min(...residuals))].id;
   f.id=id;f.faceKey=id+'/strict/'+i;if(!f.bottom)counts[id]=(counts[id]??0)+1;
   // The assembled panel no longer has a native face key. Keep its full
   // reflected outline so the exterior classifier can verify the bisection.
   if(f.kind==='half'){
    const start=f.p.findIndex((p,j)=>Math.abs(p[1])<eps&&f.p[(j+1)%f.p.length][1]>eps);
    const arch=f.p.map((_,j)=>f.p[(start+j)%f.p.length]);
    f.sourcePanel=[...arch,...arch.slice(1,-1).reverse().map(([x,y,z])=>[x,-y,z])]
   }
  }
  if(Object.keys(counts).length!==parts.length)continue;
  const faces=body.slice(0,-1);
  if(!faces.every(f=>[5,6].includes(f.p.length)&&positiveRing(f.p,f.n)&&f.p.every(p=>Math.abs(dot(sub(p,f.p[0]),f.n))<eps)))continue;
  const edges=contours(faces);
  if(edges.some(e=>e.signature.split(',').length!==(Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<eps?1:2)))continue;
  const water=analyzeDrainage({faces}).counts;
  const builtLengths=edges.map(e=>dist(e.a,e.b)).sort((a,b)=>a-b);
  const actualBounds=bounds(body.flatMap(f=>f.p)),boundsChange=bb.map(([a,b],k)=>Math.max(Math.abs(actualBounds[k][0]-a),Math.abs(actualBounds[k][1]-b)));
  if(boundsChange.some(d=>d>eps))continue;
  if(water.basins||parts.some(p=>p.local.crownSlope?.actualPercent>0)&&water.flatFaces||!stocks(parts,faces,edges))continue;
  bestRank=deviation.maxDeviation+.3*deviation.inwardDeviation+.8*c.score;
  best={body,info:{kind:'strict',panelSizes:c.sizes,template:t,method:style,counts,panels:faces.length,volumeChange:dv,footprintChange:df,...deviation,
   containsInput:deviation.inwardDeviation<eps,moduleEdge,jointPitch,builtMedian:builtLengths[builtLengths.length>>1],limits:{inward:maxIn,outward:maxOut,relativeVolume:.13,relativeFootprint:.10},bounds:actualBounds,boundsChange}}
 }
 return best
}
