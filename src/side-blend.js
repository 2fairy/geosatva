// Planar side transition between real transverse sections of two overlapping
// convex shells. Keep the two outside portions and replace their facing ends
// with one closed loft. Internal temporary section caps disappear in the union.
import {add,sub,mul,cross,dot,dist,mag,unit,mean} from './geometry.js';
import {freeUnionCells} from './free-union.js';
import {planGap} from './docking.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {analyzeDrainage} from './roof-drainage.js';
import {checkWalkStrip} from './passage-clearance.js';
const eps=1e-7;
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
function cycle(points,n){
 const c=mean(points),u=unit(sub(points[0],c)),v=cross(n,u);
 const p=points.slice().sort((a,b)=>Math.atan2(dot(sub(a,c),v),dot(sub(a,c),u))-Math.atan2(dot(sub(b,c),v),dot(sub(b,c),u)));
 return p.filter((q,i)=>{const a=sub(q,p[(i+p.length-1)%p.length]),b=sub(p[(i+1)%p.length],q);return mag(cross(a,b))>eps*(mag(a)+mag(b))})
}
function section(body,axis,x){
 const hits=new Map(),addPoint=p=>hits.set(key(p),p);
 for(const f of body)for(const [i,p] of f.p.entries()){
  const q=f.p[(i+1)%f.p.length],a=dot(p,axis)-x,b=dot(q,axis)-x;
  if(Math.abs(a)<=eps)addPoint(p);
  if(a< -eps&&b>eps||b< -eps&&a>eps)addPoint(add(p,mul(sub(q,p),a/(a-b))))
 }
 return hits.size>=3?cycle([...hits.values()],axis):[]
}
// For parallel ends every supporting side passes through an edge of either
// end and the support vertex (or a whole parallel edge) of the other end.
function loft(a,b,axis,id,owners,y){
 const faces=[],seen=new Set(),ca=mean(a),cb=mean(b);
 function face(p,n,s){
  if(p.length<3)return;
  const bottom=n[1]<-.99999&&Math.abs(p[0][1]-y)<eps;
  faces.push({faceKey:'side-'+owners.join('-')+'/'+s,id,owners,kind:'transition',bottom,p,n})
 }
 face(a.toReversed(),mul(axis,-1),'a');face(b,axis,'b');
 for(const [which,ring,other,c] of [[0,a,b,ca],[1,b,a,cb]]){
  const step=dot(axis,sub(other[0],ring[0]));
  for(const [i,p] of ring.entries()){
   const q=ring[(i+1)%ring.length];let n=unit(cross(sub(q,p),axis));
   if(dot(n,sub(p,c))<0)n=mul(n,-1);
   const max=Math.max(...other.map(v=>dot(n,sub(v,p))));
   const support=other.filter(v=>max-dot(n,sub(v,p))<eps);
   const norm=unit(sub(n,mul(axis,max/step))),k=key(norm);
   if(seen.has(k))continue;seen.add(k);
   const points=[p,q,...support],u=unit(sub(q,p)),v=cross(norm,u),center=mean(points);
   points.sort((a,b)=>Math.atan2(dot(sub(a,center),v),dot(sub(a,center),u))-Math.atan2(dot(sub(b,center),v),dot(sub(b,center),u)));
   face(points,norm,which+'-'+i)
  }
 }
 return faces
}
function crop(body,n,k,ring,owner){
 const faces=[];
 for(const f of body){
  const values=f.p.map(p=>dot(p,n)-k);
  if(values.every(s=>s<=eps)){faces.push(f);continue}
  if(values.every(s=>s>=-eps))continue;
  const p=[];
  for(const [i,a] of f.p.entries()){
   const j=(i+1)%f.p.length,b=f.p[j],s=values[i],t=values[j];
   if(s<=eps)p.push(a);
   if(s< -eps&&t>eps||s>eps&&t< -eps)p.push(add(a,mul(sub(b,a),s/(s-t))))
  }
  if(p.length>=3)faces.push({...f,p,trimmed:true})
 }
 faces.push({id:owner,p:ring,n,faceKey:'side-cut/'+owner+'/'+key(n)+'/'+Math.round(k/eps),kind:'transition',sideCap:true});return faces
}
const extrema=bodies=>[0,1,2].flatMap(k=>{const values=bodies.flatMap(body=>body.flatMap(f=>f.p.map(p=>p[k])));return [Math.min(...values),Math.max(...values)]});
const inside=(inner,outer)=>inner.every(f=>f.p.every(p=>outer.every(g=>dot(g.n,sub(p,g.p[0]))<=eps)));
const moduleKind=f=>!f.trimmed&&(f.kind==='hex'||f.kind==='pent');
function moduleCount(faces){
 const full=new Set(),cut=new Set(),infill=new Set();
 for(const f of faces){
  if(moduleKind(f))full.add(f.faceKey);
  else if(f.trimmed&&f.kind!=='transition')cut.add(f.faceKey);
  else if(f.kind==='transition')infill.add(f.faceKey)
 }
 return {full:full.size,cut:cut.size,infill:infill.size}
}
function verify(result,walk){
 const {rails}=result;for(const r of rails)r.floorY=0;
 const solids=buildRailSolids(rails),pairs=otherRailIntersections(rails,solids);
 if(walk)result.clearance=checkWalkStrip(walk,result.faces,rails.map((r,i)=>({...r,solid:solids[i]})),.8);
 const misses=p=>p.neighbour!=null&&p.contactArea<=1e-6;
 const cuts=solids.filter(s=>s.valid).flatMap(s=>[...s.endAPlanes,...s.endBPlanes]),affected=new Set(pairs.flat());
 for(const [i,s] of solids.entries())if(!s.valid||s.limitedSection||rails[i].issues.some(v=>v!=='ends')||
  [...s.endAPlanes,...s.endBPlanes].some(misses)||
  [s.endAContact,s.endBContact].some(c=>c?.contactArea===0))affected.add(i);
 return [solids.filter(s=>!s.valid).length,pairs.length,
  cuts.filter(misses).length,
  solids.reduce((n,s)=>n+[s.endAContact,s.endBContact].filter(c=>c?.contactArea===0).length,0),[...affected].filter(i=>rails[i].seam).length,solids.filter(s=>s.limitedSection).length]
}
// Sort stations on native vertices by the number of uncut roof modules
// that would stay on the retained side. No corners are inserted in a panel.
function rows(body,n,origin,min,max){
 const levels=new Map();
 for(const f of body)if(!f.bottom)for(const p of f.p){
  const x=dot(n,p);if(x<=min+eps||x>=max-eps)continue;
  const k=Math.round(x/eps);if(!levels.has(k))levels.set(k,{x,vertices:new Set()});levels.get(k).vertices.add(key(p))
 }
 const scores=[...levels.values()].map(({x,vertices})=>({x,count:vertices.size,full:body.filter(f=>moduleKind(f)&&f.p.every(p=>dot(p,n)<=x+eps)).length}));
 return scores.sort((a,b)=>b.full-a.full||b.count-a.count||Math.abs(a.x-origin)-Math.abs(b.x-origin)).slice(0,6)
}
// A short extrusion of two congruent shells has an exact polygonal envelope.
// Keep the original module on each outer end. Faces parallel to the travel
// are complete, rigid copies at the centre, with true ruled strips between
// the adjoining panel edges. This candidate needs no artificial corners.
function planarHull(points,n){
 const o=points[0],u=unit(sub(points[1],o)),v=cross(n,u),uv=points.map(p=>({p,x:dot(sub(p,o),u),y:dot(sub(p,o),v)})).sort((a,b)=>a.x-b.x||a.y-b.y);
 const chain=seq=>{const out=[];for(const c of seq){
  while(out.length>=2){const [a,b]=out.slice(-2);if((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>eps)break;out.pop()}
  out.push(c)
 }return out.slice(0,-1).map(s=>s.p)};
 return [...chain(uv),...chain(uv.toReversed())]
}
function congruentBand(body,other,delta,owners,keep){
 const signature=(f,d)=>f.p.map(p=>key(sub(p,d))).sort().join('|');
 const axis=unit(delta),zeros=[0,0,0],byShape=new Map(other.map(f=>[signature(f,delta),f]));
 const faces=[],edges=new Map(),center=add(mean(body.flatMap(f=>f.p)),mul(delta,.5));
 const middle=body.filter(f=>!f.bottom&&Math.abs(dot(f.n,axis))<=eps&&moduleKind(f)).sort((a,b)=>mean(b.p)[1]-mean(a.p)[1]);
 const stock=new Set(middle.slice(0,keep));
 for(const [i,f] of body.entries()){
  const mate=byShape.get(signature(f,zeros));if(!mate||f.kind!==mate.kind||f.trimmed||mate.trimmed)return null;
  const facing=dot(axis,f.n),t=facing>eps?1:facing< -eps?0:.5;
  const merged=t===.5&&!stock.has(f);
  faces.push(merged?{...f,p:planarHull([...f.p,...f.p.map(p=>add(p,delta))],f.n),owners,id:owners[1],
   kind:'transition',faceKey:'side-span-'+owners.join('-')+'/'+i}:t===0?f:t===1?mate:{...f,p:f.p.map(p=>add(p,mul(delta,.5))),
   faceKey:'side-stock-'+owners.join('-')+'/'+i,reusedFrom:f.faceKey,owners,id:owners[1]});
  for(const [j,a] of f.p.entries()){
   const b=f.p[(j+1)%f.p.length],k=[key(a),key(b)].sort().join('|'),prev=edges.get(k);
   if(prev===undefined){edges.set(k,{t,merged});continue}
   if(prev.t===t||merged||prev.merged)continue;
   const earlier=mul(delta,Math.min(t,prev.t)),later=mul(delta,Math.max(t,prev.t));
   let p=[add(a,earlier),add(b,earlier),add(b,later),add(a,later)];
   const raw=cross(sub(p[1],p[0]),sub(p[2],p[0]));if(mag(raw)<eps*eps)return null;
   let n=unit(raw);if(dot(n,sub(p[0],center))<0){n=mul(n,-1);p=p.toReversed()}
   faces.push({id:owners[1],owners,kind:'transition',faceKey:'side-strip-'+owners.join('-')+'/'+i+'-'+j,p,n,bottom:n[1]<-1+eps})
  }
 }
 return faces
}
const polyArea=p=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
function bisectPanel(p,u,t){
 const a=[],b=[];
 for(const [i,v] of p.entries()){
  const w=p[(i+1)%p.length],d=dot(v,u)-t,e=dot(w,u)-t;
  if(d<=eps)a.push(v);if(d>=-eps)b.push(v);
  if(d< -eps&&e>eps||d>eps&&e< -eps){const q=add(v,mul(sub(w,v),d/(d-e)));a.push(q);b.push(q)}
 }
 return [a,b]
}
// Bound the cut list by the area of a real full hexagon. Parallel cuts
// preserve the exterior plane, produce convex subpanels and keep equal
// domes reflected. Each interior cut is exactly one new straight seam.
function panelBands(face,axis,limit,mode,nodes){
 const p=face.p,area=polyArea(p);
 if(p.length<=6&&area<=limit+eps)return [face];
 const tangent=sub(axis,mul(face.n,dot(axis,face.n)));
 const longest=p.flatMap((v,i)=>p.slice(i+1).map(w=>sub(w,v))).sort((a,b)=>mag(b)-mag(a))[0];
 const u=unit(mag(tangent)>1e-5?tangent:longest),coords=p.map(v=>dot(u,v)),min=Math.min(...coords),max=Math.max(...coords);
 const stations=[];
 if(mode==='native')for(const q of nodes){
  if(!p.some((a,i)=>{const u=sub(p[(i+1)%p.length],a),r=sub(q,a),len=mag(u);
   return mag(cross(u,r))<=eps*len&&dot(r,u)>eps*len&&dot(r,u)<len*len-eps*len}))continue;
  const s=dot(q,u);if(s>min+eps&&s<max-eps)stations.push(s)
 }
 const needed=Math.max(Math.ceil(area/limit-1e-8),Math.ceil((p.length-2)/4));
 for(const n of [needed,needed+1]){
  const panels=[];let rest=p;
  for(let i=1;i<n;i++){
   let t=min+(max-min)*i/n;
   if(mode!=='length'){
    let lo=min,hi=max;
    for(let j=0;j<28;j++){const v=(lo+hi)/2;if(polyArea(bisectPanel(p,u,v)[0])<area*i/n)lo=v;else hi=v}t=(lo+hi)/2
   }
   if(stations.length){const nearest=stations.reduce((a,b)=>Math.abs(t-a)<Math.abs(t-b)?a:b);
    if(Math.abs(nearest-t)<.14*(max-min)/n)t=nearest
   }
   const [before,after]=bisectPanel(rest,u,t);panels.push(before);rest=after
  }
  panels.push(rest);
  if(panels.every(r=>r.length>=4&&r.length<=6&&polyArea(r)<=limit+eps))
   return panels.map((p,i)=>({...face,p,faceKey:face.faceKey+'/panel-'+(i+1),kind:'transition',trimmed:false}))
 }
 return null
}
function tileCandidate(c,axis,limit,mode){
 // Snap to existing frame nodes on the same perimeter edge. A tiny change in
 // station can otherwise create two nearly coincident joints and a short rail.
 const nodes=[...c.left,...c.right,...c.solid].flatMap(f=>f.p);
 const retile=(faces,source)=>{const out=[];for(const f of faces){
  if(f.bottom||f.sideCap||(!f.trimmed&&f.kind!=='transition')||(!source&&/\/(a|b)$/.test(f.faceKey)))out.push(f);
  else {const pieces=panelBands(f,axis,limit,mode,nodes);if(!pieces)return null;out.push(...pieces)}
 }return out};
 const left=retile(c.left,true),right=retile(c.right,true),solid=retile(c.solid,false);
 return left&&right&&solid?{...c,left,right,solid}:null
}
export function planSideBlend(parent,child,body,other,contours,canCut=()=>true,{refineFoot=false}={}){
 if(child.dir==='top'||child.link.manual||!(child.depth>eps)||Math.abs(parent.y-child.y)>eps)return null;
 const floorA=body.find(f=>f.bottom)?.p,floorB=other.find(f=>f.bottom)?.p;
 if(!floorA||!floorB||planGap(floorA,floorB)>=-eps)return null;
 const cp=mean(floorA),cq=mean(floorB),d=dist(cp,cq);if(d<=eps||inside(body,other)||inside(other,body))return null;
 const axes=[unit(sub(cq,cp))],portal=child.link.portalNormal;
 if(portal){
  const n=unit([portal[0],0,portal[2]]),s=dot(n,axes[0]);
  if(Math.abs(s)>.55&&Math.abs(s)<1-1e-8)axes.unshift(s<0?mul(n,-1):n)
 }
 const owners=[parent.id,child.id],candidates=[],wanted=extrema([body,other]),seen=new Set();
 const size=Math.min(parent.w,parent.l,child.w,child.l)*.5;
 for(const axis of axes){
  const xa=dot(axis,cp),xb=dot(axis,cq);
  const reachA=Math.max(...floorA.map(p=>dot(axis,p)-xa)),reachB=Math.max(...floorB.map(p=>xb-dot(axis,p)));
  const center=xa+(xb-xa)*reachA/(reachA+reachB),space=Math.min(center-xa,xb-center);
  if(space<eps*10)continue;
  const rev=mul(axis,-1),stations=[[xa,xb]];
  const unequal=Math.abs(reachA-reachB)>eps||Math.abs(parent.h-child.h)>eps;
  const halfWidths=[[.22,.22],[.35,.35],[.52,.52],[.7,.7]];
  if(unequal)halfWidths.push([.33,.58],[.58,.33],[.82,.35],[.35,.82]);
  for(const [a,b] of halfWidths)stations.push([center-Math.min(space*.89,a*reachA),center+Math.min(space*.89,b*reachB)]);
  // Mismatched modules benefit from independent section planes near each
  // dome's own meridian. The fractions are offsets of its projected radius.
  if(unequal)for(const [a,b] of [[-.1,.15],[.12,-.1],[-.17,-.17],[0,.15],[.15,0],[.24,.1],[-.3,.12],[.34,-.22]])
   stations.push([xa+a*reachA,xb-b*reachB]);
  const legacy=stations.length;
  const A=rows(body,axis,xa,xa-.25*reachA,center),B=rows(other,rev,-xb,-xb-.25*reachB,-center);
  if(!unequal){
   // Pair equivalent native rows symmetrically across the joint.
   for(const a of A)for(const b of B)if(Math.abs((center-a.x)-(-b.x-center))<=eps)
    stations.push([a.x,-b.x]);
  }else{
   const pairs=A.flatMap(a=>B.map(b=>({a,b}))).sort((p,q)=>
    q.a.full+q.b.full-p.a.full-p.b.full||q.a.count+q.b.count-p.a.count-p.b.count);
   for(const {a,b} of pairs.slice(0,9))stations.push([a.x,-b.x])
  }
  for(const [index,[ka,kb]] of stations.entries()){
   if(kb-ka<=.05*size)continue;
   const id=key([...axis,ka,kb]);if(seen.has(id))continue;seen.add(id);
   if(!canCut(parent,axis,ka)||!canCut(child,rev,-kb))continue;
   const a=section(body,axis,ka),b=section(other,axis,kb);
   if(a.length<3||b.length<3)continue;
   const solid=loft(a,b,axis,child.id,owners,parent.y);
   const left=crop(body,axis,ka,a,parent.id),right=crop(other,rev,-kb,b.toReversed(),child.id);
   if(extrema([left,right,solid]).some((v,i)=>Math.abs(v-wanted[i])>eps))continue;
   candidates.push({solid,left,right,half:(kb-ka)*.5,legacy:index<legacy})
  }
 }
 // Do not change the support geometry used by a third dome or by an
 // earlier cut. The parent precedes its child in the union, so coincident
 // original child surfaces defer to the labelled full envelope.
 if(d<size*.91&&canCut(parent,axes[0],-Infinity)&&canCut(child,axes[0],-Infinity)){
  for(const retain of [1,2,3]){
   const band=congruentBand(body,other,sub(cq,cp),owners,retain);
   if(!band)break;candidates.push({left:band,right:other,solid:[],half:d*.5,band:true})
  }
 }
 if(!candidates.length)return null;
 const evaluate=(c,retainRails=false)=>{
  const faces=freeUnionCells(c?[c.left,c.right,c.solid]:[body,other]).filter(f=>!f.bottom);
  const edges=contours(faces),water=analyzeDrainage({faces}).counts;
  const seam=edges.filter(e=>e.owners.length>1),ends=new Set(seam.flatMap(e=>[key(e.a),key(e.b)]));
  const lengths=edges.filter(e=>ends.has(key(e.a))||ends.has(key(e.b))).map(e=>dist(e.a,e.b));
  const shortest=lengths.length?Math.min(...lengths):0,target=Math.min(.25,size*.1);
  const short=lengths.reduce((s,l)=>s+Math.max(0,1-l/target)**2,0);
  const triangles=new Set(faces.filter(f=>f.kind==='transition'&&f.p.length===3).map(f=>f.faceKey)).size;
  const panels=new Set(faces.filter(f=>f.kind==='transition').map(f=>f.faceKey)).size;
  // Compare candidates with the active stock settings. The remaining-wood
  // fraction is a geometric penalty, not a structural acceptance threshold.
  const rails=buildRails({parts:[parent,child],freePlacement:true,faces,edges},child.designStock).rails;
  const bad=rails.filter(r=>!r.fit).length,loss=rails.reduce((s,r)=>s+Math.max(0,(r.loss??0)/r.depth-.78)*.45,0);
  return {rails:retainRails?rails:null,faces:retainRails?faces:null,modules:moduleCount(faces),score:bad*4+loss*2+water.basins*100+water.flatFaces*8+short*5+triangles*.3+seam.length*.014-Math.min(1,shortest/target),shortest,panels,water}
 };
 const initial=evaluate(null);let prior=null;
 const evaluated=candidates.filter(c=>c.legacy).map(c=>({...c,result:evaluate(c)}));
 for(const c of evaluated){
  const {result}=c;
  if(!result.panels||result.water.basins>initial.water.basins||result.score>=initial.score-eps)continue;
  if(!prior||result.score<prior.result.score-eps)prior=c
 }
 const baseline=prior?.result??initial,m=baseline.modules;
 // The three cut pieces have disjoint interiors. Before CSG the retained
 // shell and loft sides already reveal their module inventory. Use that
 // cheap bound to avoid building rails for dominated native stations.
 const proposal=c=>{
  if(c.result)return c.result.modules;
  if(c.band)return moduleCount(c.left.filter(f=>!f.bottom));
  return moduleCount([...c.left,...c.right,...c.solid.slice(2)].filter(f=>!f.bottom&&!f.sideCap))
 };
 const improves=g=>g.full>=m.full&&g.cut<=m.cut&&g.infill+g.cut<=m.infill+m.cut&&
  (g.full>m.full||g.cut<m.cut||g.infill<m.infill);
 const eligible=[...evaluated,...candidates.filter(c=>!c.legacy)].map(c=>({c,g:proposal(c)}))
  .filter(({g})=>improves(g)).sort((a,b)=>b.g.full-a.g.full||a.g.cut-b.g.cut||a.g.infill-b.g.infill||
   (a.c.result?.score??Infinity)-(b.c.result?.score??Infinity));
 let best=prior;
 if(eligible.length){
  const limits=verify(evaluate(prior,true));
  for(const {c} of eligible.slice(0,6)){
   const r=evaluate(c,true);
   if(r.water.basins<=baseline.water.basins&&r.water.flatFaces<=baseline.water.flatFaces&&
    improves(r.modules)&&verify(r).every((v,i)=>v<=limits[i])){best={...c,result:r};break}
  }
 }
 // A transverse plane can leave a narrow strip at the foot of the arch.
 // Try the real floor vertex and positions with clearance measured in stock
 // widths. These distances generate candidates; acceptance uses finished solids.
 // Keep intact source modules and require a physical improvement.
 if(refineFoot&&best&&!best.band){
  const left=best.left.findLast(f=>f.sideCap),right=best.right.findLast(f=>f.sideCap);
  const n=left?.n;
  if(n&&right&&dot(n,right.n)<-.9999999){
   const ka=dot(n,left.p[0]),kb=dot(n,right.p[0]),rev=mul(n,-1);
   const stock=(child.designStock?.width??95)/1000,near=stock*3;
   const floors=[floorA,floorB],limits=[ka,kb];
   const moves=[];for(const [i,ring] of floors.entries()){
    const portal=i?right:left;
    for(const p of ring){
     const x=dot(n,p),delta=Math.abs(x-limits[i]);if(delta<=eps||delta>near)continue;
     // A short physical ground edge must end on both the contour and the cut.
     if(!portal.p.some(q=>Math.abs(q[1]-p[1])<eps&&dist(q,p)<=near))continue;
     for(const target of [x,x+Math.sign(limits[i]-x)*near,x+Math.sign(limits[i]-x)*stock*4.5]){
      if(!moves.some(m=>m.i===i&&Math.abs(m.x-target)<eps))moves.push({i,x:target,delta:Math.abs(target-limits[i])})
     }
    }
   }
   if(moves.length){
    const orig=evaluate(best,true),reference=verify(orig);
    const intact=c=>new Set([...c.left,...c.right].filter(f=>!f.trimmed&&['hex','pent','half'].includes(f.kind)).map(f=>f.faceKey));
    const keep=intact(best),floorBounds=extrema([floorA,floorB].map(p=>[{p}]));let bestFit=reference;
    if(reference[0]||reference[1]||reference[3]||reference[5])for(const {i,x} of moves.sort((a,b)=>a.delta-b.delta).slice(0,6)){
     const a=i?ka:x,b=i?x:kb;if(b-a<=.05*size||!canCut(parent,n,a)||!canCut(child,rev,-b))continue;
     const r=section(body,n,a),q=section(other,n,b);
     if(r.length<3||q.length<3)continue;
     const c={left:crop(body,n,a,r,parent.id),right:crop(other,rev,-b,q.toReversed(),child.id),solid:loft(r,q,n,child.id,owners,parent.y),half:(b-a)/2};
     if(extrema([c.left,c.right,c.solid]).some((v,j)=>Math.abs(v-wanted[j])>eps))continue;
     if(extrema([c.left,c.right,c.solid].map(body=>body.filter(f=>f.bottom))).some((v,j)=>Math.abs(v-floorBounds[j])>eps))continue;
     const retained=intact(c);if([...keep].some(k=>!retained.has(k)))continue;
     const result=evaluate(c,true);
     if(result.water.basins>orig.water.basins||result.water.flatFaces>orig.water.flatFaces)continue;
     const fit=verify(result);if(fit.every((v,j)=>v<=bestFit[j])&&fit.some((v,j)=>v<bestFit[j])){
      best={...c,result};bestFit=fit
     }
    }
   }
  }
 }
 if(best){
  const native=[...parent.local.faces,...child.local.faces].filter(f=>f.kind==='hex').map(f=>polyArea(f.p));
  if(native.length){
   const limit=Math.max(...native),axis=unit(sub(cq,cp));
   for(const mode of ['native','area','length']){
    const revised=tileCandidate(best,axis,limit,mode);if(!revised)continue;
    if(revised.left.length===best.left.length&&revised.right.length===best.right.length&&revised.solid.length===best.solid.length)break;
    const r=evaluate(revised,true),limits=verify(best.result.rails?best.result:evaluate(best,true));
    if(r.water.basins<=best.result.water.basins&&r.water.flatFaces<=best.result.water.flatFaces&&verify(r).every((v,i)=>v<=limits[i])){
     best={...revised,result:r};break
    }
   }
  }
 }
 // Move the two parallel cuts inward. The retained halves can only grow,
 // so a complete original module remains complete. New hull facets meet on
 // the real section contours; no rail is inserted into an existing flat panel.
 if(refineFoot&&best&&!best.band){
  const lc=best.left.findLast(f=>f.sideCap),rc=best.right.findLast(f=>f.sideCap);
  if(lc&&rc&&dot(lc.n,rc.n)<-.9999999){
   const n=lc.n,rev=mul(n,-1),ka=dot(n,lc.p[0]),kb=dot(n,rc.p[0]),span=kb-ka;
   const lengths=[...body,...other].filter(moduleKind).flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
   const usual=lengths[Math.floor(lengths.length/2)];
   if(usual&&span>1.5*usual){
    const walk={from:[parent.x,parent.y,parent.z],to:[child.x,child.y,child.z]};
    const baseline=best.result.rails?best.result:evaluate(best,true),fit=verify(baseline,walk);
    const longest=r=>Math.max(0,...r.rails.filter(r=>r.signature.includes('side-')).map(r=>dist(r.a,r.b)));
    const originalMax=longest(baseline);let maxLength=originalMax,mostFull=baseline.modules.full;
    const keepFloor=extrema([floorA,floorB].map(p=>[{p}]));
    const retained=c=>new Set([...c.left,...c.right].filter(f=>!f.trimmed&&['hex','pent','half'].includes(f.kind)).map(f=>f.faceKey));
    const intact=retained(best);
    // Symmetric contraction first, then independent changes on each side.
    // These are search fractions of the existing span, not fit tolerances.
    for(const [la,rb] of [[.36,.36],[.42,.42],[.24,.48],[.48,.24],[.24,.36],[.36,.24]]){
     const a=ka+span*la,b=kb-span*rb;
     if(!canCut(parent,n,a)||!canCut(child,rev,-b))continue;
     const r=section(body,n,a),q=section(other,n,b);
     if(r.length<3||q.length<3)continue;
     const c={left:crop(body,n,a,r,parent.id),right:crop(other,rev,-b,q.toReversed(),child.id),solid:loft(r,q,n,child.id,owners,parent.y),half:(b-a)/2};
     const solids=[c.left,c.right,c.solid];
     if(extrema(solids).some((v,i)=>Math.abs(v-wanted[i])>eps)||extrema(solids.map(s=>s.filter(f=>f.bottom))).some((v,i)=>Math.abs(v-keepFloor[i])>eps))continue;
     const keep=retained(c);if([...intact].some(k=>!keep.has(k)))continue;
     const result=evaluate(c,true),long=longest(result);
     if(long>=originalMax-eps||result.modules.full<mostFull||result.modules.full===mostFull&&long>=maxLength-eps||result.water.basins>baseline.water.basins||result.water.flatFaces>baseline.water.flatFaces)continue;
     if(verify(result,walk).some((v,i)=>v>fit[i]))continue;
     if(baseline.clearance.ok?!result.clearance.ok:(result.clearance.height??0)+eps<(baseline.clearance.height??0))continue;
     best={...c,result};maxLength=long;mostFull=result.modules.full
    }
   }
  }
 }
 return best&&{solid:best.solid,parentBody:best.left,childBody:best.right,info:{kind:best.band?'module-band':'arch',span:2*best.half,panels:best.result.panels,minimum:best.result.shortest,modules:best.result.modules}}
}
