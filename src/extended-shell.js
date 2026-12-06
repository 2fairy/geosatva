// Sweep the full meridian of one convex dome. The part outside its meridian
// translates rigidly; the new barrel is tangent to the cross-section, with
// no interior end walls. The source template is mirror-symmetric about X=0.
import {adaptiveShell,barrelSeed} from './modular-shell.js';
import {applyCrownSlope} from './crown-slope.js';
import {add,sub,mul,cross,dot,dist,mag,unit} from './geometry.js';
const eps=1e-8, key=p=>p.map(x=>Math.round(x/eps)).join('/');
const uniq=ps=>[...new Map(ps.map(p=>[key(p),p])).values()];
function side(poly,sign){
 const out=[];
 for(const [i,p] of poly.entries()){
  const q=poly[(i+1)%poly.length],a=sign*p[0],b=sign*q[0];
  if(a>=-eps)out.push(Math.abs(a)<eps?[0,p[1],p[2]]:p);
  if(a*b<0&&Math.abs(a)>eps&&Math.abs(b)>eps){
   const v=add(p,mul(sub(q,p),a/(a-b)));v[0]=0;out.push(v)
  }
 }
 return uniq(out)
}
function orient(p,n){
 const area=p.reduce((a,q,i)=>add(a,cross(sub(q,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]);
 return dot(area,n)>=0?p:p.toReversed()
}
const polygonArea=ps=>mag(ps.reduce((a,p,i)=>add(a,cross(sub(p,ps[0]),sub(ps[(i+1)%ps.length],ps[0]))),[0,0,0]))/2;
function measures(faces){
 let maxArea=0,maxEdge=0;
 for(const {p} of faces){maxArea=Math.max(maxArea,polygonArea(p));for(const [i,a] of p.entries())maxEdge=Math.max(maxEdge,dist(a,p[(i+1)%p.length]))}
 return {maxArea,maxEdge}
}
const shape=p=>p.length===6?'hex':p.length===5?'pent':'transition';
function hull(points,base,across){
 const pts=uniq(points).sort((a,b)=>Math.round(a[0]/eps)-Math.round(b[0]/eps)||dot(sub(a,b),across));
 const coord=p=>[p[0],dot(sub(p,base),across)];
 function half(arr){
  const done=[];
  for(const p of arr){
   while(done.length>=2){
    const [a,b,c]=[done.at(-2),done.at(-1),p].map(coord);
    if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])>eps*eps+1e-10*Math.hypot(c[0]-a[0],c[1]-a[1]))break;
    done.pop()
   }
   done.push(p)
  }
  return done.slice(0,-1)
 }
 return [...half(pts),...half(pts.toReversed())]
}
// Two staggered rows meet along a zigzag. Both end edges stay whole and
// fold stations match the adjoining strips. No collinear 'corners' required.
function barrelPanels(a,b,span,bays,reverse){
 const p=(s,v)=>{const q=add(a,mul(sub(b,a),reverse?1-v:v));return [span*(s/bays-.5),q[1],q[2]]};
 if(bays===1)return [[p(0,0),p(1,0),p(1,1),p(0,1)]];
 // A single end pentagon receives the entire meridian edge. Its fork
 // feeds both rows without splitting the neighbouring dome-end panel.
 const result=[],N=bays,C=j=>p(j,(j===1||j===N-1)?.54:.68),V=j=>p(j+.5,.32);
 result.push([p(0,0),p(.5,0),C(1),p(.5,1),p(0,1)],
  [p(N-.5,0),p(N,0),p(N,1),p(N-.5,1),C(N-1)]);
 for(let j=1;j<N;j++){
  const lower=[p(j-.5,0),p(j+.5,0)];
  if(j<N-1)lower.push(V(j));lower.push(C(j));if(j>1)lower.push(V(j-1));
  result.push(lower)
 }
 for(let j=1;j<N-1;j++){
  const left=j===1?.5:j,right=j===N-2?N-.5:j+1;
  result.push([p(left,1),C(j),V(j),C(j+1),p(right,1)])
 }
 return result
}
// The sill occupies the whole board width above the floor. When the short
// side of a staggered pair cannot clear it, project the joints of the adjacent
// roof course directly onto the sill. The transverse frame then has straight
// studs at genuine breaks on the fold, without new joints in the roof.
function lowerCourse(cells,a,b,width){
 const [foot,head]=a[1]<b[1]?[a,b]:[b,a],rise=head[1]-foot[1];
 if(Math.abs(foot[1])>eps||rise<eps)return null;
 const direction=sub(head,foot),S=mag(direction);
 const level=p=>((p[1]-foot[1])*direction[1]+(p[2]-foot[2])*direction[2])/S;
 const nodes=uniq(cells.flat()),inner=nodes.filter(p=>level(p)>eps&&level(p)<S-eps);
 if(!inner.length)return null;
 // At a fork the ground board fills one breadth and the oblique member
 // occupies up to another half breadth on that same surface.
 if(Math.min(...inner.map(level))>width*1.5)return null;
 const xs=[...new Set(nodes.filter(p=>Math.abs(level(p)-S)<eps).map(p=>p[0]))].sort((a,b)=>a-b);
 const station=(x,p)=>[x,p[1],p[2]];
 return xs.slice(1).map((x,i)=>[station(xs[i],foot),station(x,foot),station(x,head),station(xs[i],head)])
}
export function extendedShell(w,l,h,preferredTemplate,shedCrown=false,stock={},maxCellArea){
 const baseSpan=Math.min(w,l),added=Math.abs(l-w),axis=l>=w?'z':'x';
 if(![w,l,h].every(d=>Number.isFinite(d)&&d>0))throw RangeError('Габариты купола должны быть положительными');
 let base=maxCellArea==null?barrelSeed(baseSpan,h,preferredTemplate):adaptiveShell(baseSpan,baseSpan,h,preferredTemplate,maxCellArea);
 if(shedCrown)base=applyCrownSlope(base,typeof shedCrown==='number'?shedCrown:5);
 const turn=p=>axis==='z'?[-p[2],p[1],p[0]]:p;
 // Keep the paired middle arch as long as its actual faces and axial
 // edges fit the reference panels. Otherwise introduce staggered rows.
 const native=measures(base.faces),target=base.meshInfo.target,pitch=base.meshInfo.median;
 const areaLimit=1.35*native.maxArea,edgeLimit=1.5*native.maxEdge;
 // Splitting the convex sweep at its mirror plane gives area (A + D*S)/2
 // per twin, where S is the true local length of the meridian and D is travel.
 let compactLimit=2*edgeLimit,longestStrip=0;
 for(const f of base.faces){
  const on=side(f.p,1).filter(p=>Math.abs(p[0])<eps);
  if(on.length!==2)continue;
  const S=dist(...on),original=f.p.some(p=>p[0]>eps)&&f.p.some(p=>p[0]<-eps)?polygonArea(f.p):0;
  if(S<=eps)continue;
  compactLimit=Math.min(compactLimit,(2*areaLimit-original)/S);longestStrip=Math.max(longestStrip,S);
  if(original){
   const along=unit(sub(on[1],on[0]));
   // At either end of this chord, each half of a parallel side grows by D/2.
   for(const p of f.p){const t=dot(sub(p,on[0]),along);
    if(Math.abs(t)<eps||Math.abs(t-S)<eps)compactLimit=Math.min(compactLimit,2*(edgeLimit-Math.abs(p[0])))
   }
  }
 }
 let requested=added<=compactLimit?1:Math.max(3,Math.round(added/(1.22*pitch)));
 // Count modules using the physical section. The widest strip bounds all
 // shorter ones, since the template has affine coordinates on its plane.
 if(requested>1)while(requested<=96){
  const cells=barrelPanels([0,0,0],[0,longestStrip,0],added,requested,false);
  const study=measures(cells.map(p=>({p})));
  if(study.maxArea<=areaLimit&&study.maxEdge<=Math.max(edgeLimit,longestStrip)+eps)break;
  requested++
 }
 const bays=added<eps?0:Math.min(96,requested);
 const extension={axis,baseSpan,added,bays,simplifiedSills:0,handlesCrown:true,capFaces:0,middleFaces:0,capFillers:0,atLimit:requested>96};
 if(!bays){
  extension.capFaces=base.faces.length;
  extension.panelSizes={native,middle:{maxArea:0,maxEdge:0},areaLimit,edgeLimit,within:true};
  return {...base,extension,faces:base.faces.map(f=>({...f,n:turn(f.n),p:f.p.map(turn)})),floor:base.floor.map(turn)}
 }
 const faces=[],strips=new Map();
 function put(f,zone){
  const n=turn(f.n);faces.push({...f,zone,...(zone==='middle'?{middle:true}:{}),n,p:orient(f.p.map(turn),n)});
  extension[zone==='middle'?'middleFaces':zone==='end'?'capFaces':'capFillers']++
 }
 for(const f of base.faces){
  const crosses=f.p.some(p=>p[0]>eps)&&f.p.some(p=>p[0]<-eps);
  const clipped=side(f.p,1),on=clipped.filter(p=>Math.abs(p[0])<eps);
  if(on.length>=2){
   const [a,b]=on.toSorted((a,b)=>a[2]-b[2]||a[1]-b[1]),k=[key(a),key(b)].sort().join('|');
   if(dist(a,b)>eps&&!strips.has(k))strips.set(k,{a,b,f:crosses?f:null})
  }
  if(crosses&&bays===1)continue;
  for(const sign of [-1,1]){
   const ring=side(f.p,sign);
   if(ring.length<3)continue;
   const p=ring.map(v=>[v[0]+sign*added/2,v[1],v[2]]);
   put(crosses?{...f,p,kind:shape(p),cutFrom:f.kind}:{...f,p},crosses?'endCut':'end')
  }
 }
 // Walk along the arch from one floor endpoint to the other. Alternating
 // the local row orientation puts equal stations on both sides of each fold.
 const entries=[...strips.values()],first=entries.flatMap(s=>[s.a,s.b]).filter(p=>Math.abs(p[1])<eps).sort((a,b)=>a[2]-b[2])[0];
 // All complete hexagons in the multi-course barrel belong to the caps.
 // Their median is the same one used by the renderer's proportional stock.
 const hexSides=faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
 const proportional=stock?.proportional&&hexSides.length?(hexSides[(hexSides.length-1)>>1]+hexSides[hexSides.length>>1])/(2*target):1;
 const boardWidth=(stock?.width??95)*proportional/1000;
 let cursor=first;
 for(let i=0;i<strips.size;i++){
  const j=entries.findIndex(s=>dist(s.a,cursor)<eps||dist(s.b,cursor)<eps);
  if(j<0)throw Error('Разорван поперечный профиль купола');
  const {a,b,f}=entries.splice(j,1)[0],next=dist(a,cursor)<eps?b:a;
  const n=unit(cross([1,0,0],sub(next,cursor)));
  const normal=dot(n,[0,(cursor[1]+next[1])/2,(cursor[2]+next[2])/2])<0?mul(n,-1):n;
  if(f&&bays===1){
   const ps=f.p.flatMap(p=>[-1,1].map(s=>[p[0]+s*added/2,p[1],p[2]]));
   const p=hull(ps,cursor,unit(sub(next,cursor)));
   for(const sign of [-1,1]){const cell=side(p,sign);put({...f,p:cell,kind:shape(cell)},'middle')}
  }else{
   const regular=barrelPanels(cursor,next,added,bays,i%2);
   const simple=bays>1&&lowerCourse(regular,cursor,next,boardWidth);
   if(simple)extension.simplifiedSills++;
   for(const p of simple||regular){
    const cells=bays===1?[-1,1].map(s=>side(p,s)):[p];
    for(const cell of cells)put({p:cell,n:normal,kind:shape(cell)},'middle')
   }
  }
  cursor=next
 }
 const sizes=measures(faces.filter(f=>f.middle));
 extension.panelSizes={native,middle:sizes,areaLimit,edgeLimit,within:sizes.maxArea<=areaLimit+eps&&sizes.maxEdge<=edgeLimit+eps};
 const floor=uniq(faces.flatMap(f=>f.p.filter(v=>Math.abs(v[1])<eps))).sort((a,b)=>Math.atan2(a[2],a[0])-Math.atan2(b[2],b[0]));
 const lengths=faces.filter(f=>f.kind==='hex'||f.kind==='pent').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
 const min=lengths[0],max=lengths.at(-1),median=(lengths[(lengths.length-1)>>1]+lengths[lengths.length>>1])/2;
 return {faces,floor,meshInfo:{...base.meshInfo,min,max,median,count:faces.length,atLimit:base.meshInfo.atLimit||extension.atLimit,
  maxDeviation:Math.max(1-min/target,max/target-1)},extension,...(base.crownSlope?{crownSlope:{...base.crownSlope,faceIndex:null,changedFaces:[]}}:{})}
}
