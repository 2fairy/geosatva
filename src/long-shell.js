import {adaptiveShell} from './modular-shell.js';
import {add,cross,dot,mul,unit,dist,mean} from './geometry.js';
import {strictLocalFamily} from './strict-panels.js';
import {applyCrownSlope} from './crown-slope.js';

// Offset the support planes towards the two ends of a capsule. Intersect
// each triple just once so adjacent panels cannot drift apart at a seam.
export function longShell(w,l,h,slope){
 const span=Math.max(w,l),baseSpan=Math.min(w,l),added=span-baseSpan;
 const axis=w>l?'x':'z',turn=([x,y,z])=>axis==='x'?[x,y,z]:[-z,y,x];
 const initial=adaptiveShell(span,baseSpan,h),freq=Math.min(8,+initial.meshInfo.template.split("/")[0]+Math.ceil(added/8));
 const seed=adaptiveShell(span,baseSpan,h,freq+"/"+Math.ceil(freq/2)),nodes=new Map(),key=p=>p.map(x=>Math.round(x*1e7)).join('/');
 for(const {n,p} of [...seed.faces,{n:[0,-1,0],p:seed.floor}]){
  const plane={n,d:dot(n,p[0])};
  for(const q of p){const k=key(q);if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push(plane)}
 }
 if([...nodes.values()].some(a=>a.length!==3))return;
 for(let t=added/3;t>added*.01;t*=.72){
  const pts=new Map();
  for(const [k,triple] of nodes){
   const [a,b,c]=triple.map(f=>f.n);
   const q=triple.reduce((v,{n,d},i)=>add(v,mul(cross(triple[(i+1)%3].n,triple[(i+2)%3].n),d+t*(Math.hypot(n[0],.24)-.24))),[0,0,0]);
   pts.set(k,mul(q,1/dot(a,cross(b,c))))
  }
  const scale=[span,h,baseSpan].map((d,i)=>{
   const a=Array.from(pts.values(),p=>p[i]);return d/(Math.max(...a)-Math.min(...a))
  });
  const fit=p=>pts.get(key(p)).map((x,i)=>x*scale[i]);
  const faces=seed.faces.map(f=>{
   const p=f.p.map(fit),middle=Math.abs(mean(p)[0])<=added/2+1e-8;
   return {...f,n:unit(f.n.map((x,i)=>x/scale[i])),p,middle,zone:middle?'middle':'end'}
  });
  if(faces.some(f=>!strictLocalFamily(f)||f.p.some((p,i)=>dist(p,f.p[(i+1)%f.p.length])<.14)))continue;
  let s={faces,floor:seed.floor.map(fit),meshInfo:seed.meshInfo};
  if(slope){
   const requested=typeof slope==='number'?slope:5;
   for(const factor of [1,.75,.5,.25,.125]){
    const tilted=applyCrownSlope(s,requested*factor);
    if(tilted.faces.some(f=>!strictLocalFamily(f)||f.p.some((p,i)=>dist(p,f.p[(i+1)%f.p.length])<.14)))continue;
    s=tilted;s.crownSlope.requestedPercent=requested;break
   }
   if(!s.crownSlope)continue
  }
  const lengths=s.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
  const min=lengths[0],max=lengths.at(-1),target=seed.meshInfo.target;
  s.meshInfo={...seed.meshInfo,min,max,median:lengths[lengths.length>>1],maxDeviation:Math.max(1-min/target,max/target-1)};
  s.extension={axis,baseSpan,added,middleFaces:faces.filter(f=>f.middle).length,handlesCrown:true,continuous:true};
  return {...s,faces:s.faces.map(f=>({...f,n:turn(f.n),p:f.p.map(turn)})),floor:s.floor.map(turn)}
 }
}
