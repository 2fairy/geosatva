import {add,sub,mul,dot,cross,mag,unit,dist,mean} from './geometry.js';
import {ports,loopError,planGap,facePairs} from './docking.js';
import {adaptiveShell} from './modular-shell.js';

const EPS=1e-7;
const HORIZONTAL_LIMIT=0.65;
const MAX_CHANGE=0.5;
const Y=[0,1,0];
const side=([x,,z])=>[-z,0,x];
const world=(d,p)=>add(p,[d.x,d.y,d.z]);
const span=arr=>Math.max(...arr)-Math.min(...arr);

function portal(facing,ring){
 facing=unit([facing[0],0,facing[2]]);
 const across=side(facing),feet=ring.filter(p=>Math.abs(p[1])<EPS);
 if(feet.length!==2)return null;
 const origin=mean(feet),width=dist(...feet),height=Math.max(...ring.map(p=>p[1]));
 if(width<EPS||height<EPS)return null;
 const shape=ring.map(p=>[dot(sub(p,origin),across)/width,p[1]/height,0]);
 return {facing,across,origin,width,height,shape,ring}
}
function shellWithTemplate(part,template){
 let local=adaptiveShell(part.w,part.l,part.h,template);
 if(part.mirror){
  const flip=([x,y,z])=>[-x,y,z];
  local={...local,floor:local.floor.map(flip).reverse(),
   faces:local.faces.map(f=>({...f,n:flip(f.n),p:f.p.map(flip).reverse()}))};
 }
 return local
}
function compare(a,b){
 return a[0]-b[0]||a[1]-b[1]
}
function rotateTo(source,target,p){
 return add(add(mul(target.facing,dot(p,source.facing)),mul(target.across,dot(p,source.across))),mul(Y,p[1]))
}
function matchedLocal(part,candidate){
 const {source,target,local}=candidate;
 if(Math.abs(source.width-target.width)>EPS||Math.abs(source.height-target.height)>EPS)return adaptedLocal(part,candidate);
 const rotate=p=>rotateTo(source,target,p);
 return {local:{...local,faces:local.faces.map(f=>({...f,n:rotate(f.n),p:f.p.map(rotate)})),floor:local.floor.map(rotate),
  intrinsicAxes:[rotate([1,0,0]),rotate([0,0,1])]},center:mul(rotate(source.origin),-1),maxEdgeChange:0}
}
// For fixed denominator, the extent of the cloud along any axis is a convex
// piecewise-linear function of the normal and tangential shear coefficient.
function extentRoots(rows,index,wanted){
 let minB=Infinity,maxB=-Infinity,maxA=0;
 for(const p of rows){minB=Math.min(minB,p[2]);maxB=Math.max(maxB,p[2]);maxA=Math.max(maxA,Math.abs(p[index]))}
 if(maxB-minB<EPS)return [];
 const extent=slope=>{
  let low=Infinity,high=-Infinity;
  for(const p of rows){const a=p[index]+p[2]*slope;low=Math.min(low,a);high=Math.max(high,a)}
  return high-low
 };
 const bound=(wanted+2*maxA+EPS)/(maxB-minB);
 let a=-bound,b=bound;
 for(let i=0;i<45;i++){const c=(2*a+b)/3,d=(a+2*b)/3;if(extent(c)<extent(d))b=d;else a=c}
 const min=(a+b)/2,error=extent(min)-wanted;
 if(error>EPS)return [];
 if(Math.abs(error)<EPS)return [min];
 const roots=[];
 for(const sign of [-1,1]){
  let near=min,far=sign*bound;
  for(let i=0;i<48;i++){const m=(near+far)/2;if(extent(m)>wanted)far=m;else near=m}
  roots.push((near+far)/2)
 }
 return roots
}
function adaptedLocal(part,{local,source,target}){
 const {origin,facing,across}=source, sx=target.width/source.width,sy=target.height/source.height;
 if(Math.max(sx,1/sx,sy,1/sy)>1.65||target.height>=part.h-EPS)return;
 const q0=p=>dot(sub(p,origin),facing),t0=p=>dot(sub(p,origin),across)*sx;
 // Positive distance runs from the portal into the child shell. The projective
 // denominator depends only on distance, so reflection across the ground survives.
 const points=local.faces.flatMap(f=>f.p);
 let k=-Infinity;
 for(const p of points){
  const q=q0(p);
  if(q<-EPS)return;
  if(q>EPS)k=Math.max(k,(p[1]*sy/part.h-1)/q)
 }
 if(!Number.isFinite(k))return;
 const denom=q=>1+k*q;
 const express=p=>{const q=q0(p),c=denom(q);return [t0(p)/c,p[1]*sy/c,q/c,c]};
 const transformed=points.map(express);
 if(transformed.some(p=>p[3]<.6||p[3]>1.7))return;
 const coeffs=transformed.map(([t,,q])=>[across[0]*t,across[2]*t,q]);
 const rootsX=extentRoots(coeffs,0,part.w),rootsZ=extentRoots(coeffs,1,part.l);
 const slopes=[];
 for(const x of rootsX)for(const z of rootsZ){
  const normalFactor=dot([x,0,z],facing),shear=dot([x,0,z],across);
  if(normalFactor>EPS)slopes.push([normalFactor,shear])
 }
 slopes.sort((a,b)=>Math.hypot(a[0]-1,a[1])-Math.hypot(b[0]-1,b[1]));
 for(const [normalFactor,shear] of slopes){
  if(normalFactor<.5||normalFactor>1.8||Math.abs(shear)>.65)continue;
  const localPoint=p=>{const [t,y,q]=express(p);return [q*normalFactor,y,t+q*shear]};
  const intrinsic=points.map(p=>{const [q,y,t]=localPoint(p);return add(add(mul(facing,q),mul(across,t)),mul(Y,y))});
  if([part.w,part.h,part.l].some((d,i)=>Math.abs(span(intrinsic.map(p=>p[i]))-d)>EPS))continue;
  const map=p=>{const [q,y,t]=localPoint(p);return add(add(mul(target.facing,q),mul(target.across,t)),mul(Y,y))};
  const faces=[];
  let maxEdgeChange=0;
  for(const f of local.faces){
   const ps=f.p.map(map),v0=ps[0];
   let normal=[0,0,0];
   for(let i=1;i<ps.length-1;i++)normal=add(normal,cross(sub(ps[i],v0),sub(ps[i+1],v0)));
   if(mag(normal)<EPS*EPS){maxEdgeChange=Infinity;break}
   const n=unit(normal);
   if(ps.some(p=>Math.abs(dot(n,sub(p,v0)))>EPS)){maxEdgeChange=Infinity;break}
   for(let i=0;i<ps.length;i++){
    const j=(i+1)%ps.length,ratio=dist(ps[i],ps[j])/dist(f.p[i],f.p[j]);
    maxEdgeChange=Math.max(maxEdgeChange,Math.abs(1-ratio))
   }
   faces.push({...f,p:ps,n})
  }
  if(maxEdgeChange>MAX_CHANGE)continue;
  const floor=local.floor.map(map),center=mean(floor),lengths=faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
  const approx=local.meshInfo,min=lengths[0],max=lengths.at(-1),median=(lengths[Math.floor(lengths.length/2)]+lengths[Math.floor((lengths.length-1)/2)])/2;
  const meshInfo=approx&&{...approx,min,median,max,maxDeviation:Math.max(1-min/approx.target,max/approx.target-1)};
  const intrinsicAxes=[0,2].map(i=>add(mul(target.facing,facing[i]),mul(target.across,across[i])));
  return {local:{...local,meshInfo,intrinsicAxes,faces:faces.map(f=>({...f,p:f.p.map(p=>sub(p,center))})),floor:floor.map(p=>sub(p,center))},center,maxEdgeChange}
 }
}
export function fallbackPlacement(parent,part,placed,bearing){
 const theta=bearing*Math.PI/180,desired=[Math.cos(theta),0,Math.sin(theta)];
 const targets=ports(parent.local).filter(f=>dot(f.n,desired)>HORIZONTAL_LIMIT)
  .map(f=>portal(f.n,f.p)).filter(Boolean);
 const base=part.local,preferred=parent.local.meshInfo?.template;
 if(!base.meshInfo||!preferred)return;
 const shells=[base];
 if(base.meshInfo?.template!==preferred) shells.push(shellWithTemplate(part,preferred));
 const candidates=[];
 for(const [i,local] of shells.entries()){
  const sources=ports(local).map(f=>portal(mul(f.n,-1),f.p)).filter(Boolean);
  for(const source of sources)for(const target of targets){
   if(loopError(source.shape,target.shape)>EPS)continue;
   const angleCost=1-dot(target.facing,desired),yaw=1-dot(source.facing,target.facing);
   const ratio=Math.abs(Math.log(target.width/source.width))+Math.abs(Math.log(target.height/source.height));
   // Numerically identical directions should first use an already compatible
   // outline, then prefer small deformation and a small rotation.
   candidates.push({local,source,target,rank:[Math.round(angleCost*1e8),yaw*1e-3+ratio+i*.12]})
  }
 }
 candidates.sort((a,b)=>compare(a.rank,b.rank));
 for(const candidate of candidates){
  const {target}=candidate,r=matchedLocal(part,candidate);
  if(!r)continue;
  const [x,y,z]=world(parent,add(target.origin,r.center)),actualBearing=Math.atan2(target.facing[2],target.facing[0])*180/Math.PI;
  const d={...part,x,y,z,actualBearing,local:r.local,joint:'joined',
   seamAdapted:true,maxEdgeChange:r.maxEdgeChange,meshAdjusted:candidate.local!==base};
  if(!facePairs(d,parent).length)continue;
  const floor=d.local.floor.map(p=>world(d,p));
  if(placed.some(p=>{
   if(p===parent||p.y>=d.y+d.h-EPS||d.y>=p.y+p.h-EPS)return false;
   const gap=planGap(floor,p.local.floor.map(v=>world(p,v)));
   return gap<-EPS||gap<=EPS&&!facePairs(d,p).length
  }))continue;
  return d
 }
}
