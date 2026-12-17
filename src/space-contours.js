// Plan coordinates are [x,z] in the door frame. Sections are [distance,y].
// A single dome has star-shaped horizontal slices about its vertical axis.
// It need not be convex, or even narrower at the top of a given band.
import {clip,section} from './room-envelope.js';

const eps=1e-8;
const cross=([x,z],[a,b])=>x*b-z*a;
const sub=([x,z],[a,b])=>[x-a,z-b];
const close=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<eps;
export const area=p=>Math.abs(p.reduce((a,v,i)=>a+cross(p.at(i-1),v),0))/2;
export function pointInside(p,x,z){
 let on=false;
 for(let i=0;i<p.length;i++){
  const [a,b]=p.at(i-1),[u,v]=p[i];
  if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))on=!on;
 }
 return on;
}
function simplify(p){
 const unique=p.filter((a,i)=>!close(a,p.at(i-1)));
 return unique.filter((a,i)=>{
  const u=sub(a,unique.at(i-1)),v=sub(unique[(i+1)%unique.length],a);
  return Math.abs(cross(u,v))>1e-10*Math.hypot(u[0]+v[0],u[1]+v[1]);
 });
}
export function cutBox(p,[left,right,rear,front]){
 return simplify(clip(clip(clip(clip(p,0,left,1),0,right,-1),1,rear,1),1,front,-1));
}
export function spanAt(p,k,t){
 const hits=[];
 for(let i=0;i<p.length;i++){
  const a=p.at(i-1),b=p[i];
  if(Math.abs(a[k]-t)<eps)hits.push(a[1-k]);
  if((a[k]>t)!==(b[k]>t))hits.push(a[1-k]+(b[1-k]-a[1-k])*(t-a[k])/(b[k]-a[k]));
 }
 return hits.length?[Math.min(...hits),Math.max(...hits)]:null;
}

// The closest surface over the entire vertical interval is on an edge
// of a clipped triangle. The visible edge can switch at an endpoint or
// at the intersection of two projected edges. No polar sampling step.
function sweptOutline(triangles,lo,hi){
 const edges=[],seen=new Set(),angles=[];
 const add=p=>angles.push(Math.atan2(p[1],p[0]));
 for(const triangle of triangles){
  const ring=clip(clip(triangle.p,1,lo,1),1,hi,-1).map(([x,,z])=>[x,z]);
  for(let i=0;i<ring.length;i++){
   const a=ring.at(i-1),b=ring[i],d=sub(b,a),c=cross(a,b);
   if(Math.abs(c)<1e-12||close(a,b))continue;
   const key=(c<0?[...a,...b]:[...b,...a]).map(n=>Math.round(n*1e8)).join('/');
   if(seen.has(key))continue;
   seen.add(key);add(a);add(b);
   for(const e of edges){
    const den=cross(d,e.d);
    if(Math.abs(den)<1e-12)continue;
    const q=sub(e.a,a),u=cross(q,e.d)/den,v=cross(q,d)/den;
    if(u>eps&&u<1-eps&&v>eps&&v<1-eps)add([a[0]+u*d[0],a[1]+u*d[1]]);
   }
   edges.push({a,d,c});
  }
 }
 const ring=[];
 angles.sort((a,b)=>a-b);
 for(let i=0;i<angles.length;i++){
  const t=angles[i];
  if(i&&t-angles[i-1]<1e-10)continue;
  const ray=[Math.cos(t),Math.sin(t)];
  let r=Infinity;
  for(const {a,d,c} of edges){
   const den=cross(ray,d);
   if(Math.abs(den)<1e-12)continue;
   const u=cross(a,ray)/den;
   if(u>=-eps&&u<=1+eps&&c/den>0)r=Math.min(r,c/den);
  }
  if(Number.isFinite(r))ring.push([r*ray[0],r*ray[1]]);
 }
 return simplify(ring);
}
// Transfer only contours retained by the final plan. Trial heights can
// produce many more rings; those remain local to the solver.
const profileCache=new WeakMap();
export function publishedProfile(bands){
 const keep=new Set(Object.values(bands)),cache=profileCache.get(bands.profile);
 return {peak:bands.profile.peak,rings:[...cache].filter(([,ring])=>keep.has(ring))};
}
export function profiles(shell,{peak=shell.ceiling([0,0,0,0]),rings}={}){
 const cache=new Map(rings);
 function clear(lo,hi){
  if(hi>peak+eps||lo<0||lo>hi)return [];
  const key=lo+'/'+hi;
  if(!cache.has(key))cache.set(key,sweptOutline(shell.triangles,lo,hi));
  return cache.get(key);
 }
 function vertical(axis,offset){
  const points=section(shell.triangles,axis,offset).map(p=>[p[2-axis],p[1]]);
  if(points.length<3)return [];
  const [u,h]=points.reduce(([x,y],[a,b])=>[x+a/points.length,y+b/points.length],[0,0]);
  return simplify(points.sort(([a,b],[x,y])=>Math.atan2(b-h,a-u)-Math.atan2(y-h,x-u)));
 }
 const profile={peak,clear,vertical};
 profileCache.set(profile,cache);
 return profile;
}

export function circleHitsPolygon(p,x,z,d2){
 if(pointInside(p,x,z))return true;
 for(let i=0;i<p.length;i++){
  const [a,b]=p.at(i-1),[u,v]=p[i],dx=u-a,dz=v-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-t*dx)**2+(z-b-t*dz)**2<d2)return true;
 }
 return false;
}
