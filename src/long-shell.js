import {areaControl,boundedShell,grids,gridSeed,panelSizes} from './modular-shell.js';
import {add,cross,dot,mul,unit,dist,mean} from './geometry.js';
import {strictLocalFamily} from './strict-panels.js';
import {applyCrownSlope} from './crown-slope.js';

// Offset the support planes towards the two ends of a capsule. Intersect
// each triple just once so adjacent panels cannot drift apart at a seam.
export function longShell(w,l,h,slope,maxCellArea){
 const span=Math.max(w,l),baseSpan=Math.min(w,l);
 const initial=boundedShell(span,baseSpan,h,undefined,maxCellArea);
 // If the adjacent finer courses are already too short for the frame,
 // return to the rounded solver instead of refining to the global ceiling.
 const start=+initial.meshInfo.template.split('/')[0];
 for(const template of grids(start)){
  if(+template.split('/')[0]>start+2)break;
  const seed=gridSeed(span,baseSpan,h,template,maxCellArea);
  // Retain the original extra course for default layouts. A larger
  // explicit limit may fit the initial grid even after elongation.
  if(seed.faces.length<initial.faces.length||
     (seed.faces.length===initial.faces.length&&!(maxCellArea>areaControl.initial)))continue;
  const fitted=fitLong(seed,w,l,h,slope,maxCellArea);
  if(fitted)return fitted;
  if(seed.meshInfo.max<.14)break
 }
}
function fitLong(seed,w,l,h,slope,maxCellArea){
 const span=Math.max(w,l),baseSpan=Math.min(w,l),added=span-baseSpan;
 const axis=w>l?'x':'z',turn=([x,y,z])=>axis==='x'?[x,y,z]:[-z,y,x];

 const nodes=new Map(),key=p=>p.map(x=>Math.round(x*1e7)).join('/');
 for(const {n,p} of [...seed.faces,{n:[0,-1,0],p:seed.floor}]){
  const plane={n,d:dot(n,p[0])};
  for(const q of p){const k=key(q);if(!nodes.has(k))nodes.set(k,[]);nodes.get(k).push(plane)}
 }
 if([...nodes.values()].some(a=>a.length!==3))return;
 let best,score=Infinity;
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
  const sizes=panelSizes(s.faces,maxCellArea);
  if(!sizes.within||sizes.areaCV>=score)continue;
  score=sizes.areaCV;
  const lengths=s.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
  const min=lengths[0],max=lengths.at(-1),target=seed.meshInfo.target;
  s.meshInfo={...seed.meshInfo,panelSizes:sizes,min,max,median:lengths[lengths.length>>1],maxDeviation:Math.max(1-min/target,max/target-1)};
  s.extension={axis,baseSpan,added,middleFaces:faces.filter(f=>f.middle).length,handlesCrown:true,continuous:true};
  best={...s,faces:s.faces.map(f=>({...f,n:turn(f.n),p:f.p.map(turn)})),floor:s.floor.map(turn)}
 }
 return best
}
