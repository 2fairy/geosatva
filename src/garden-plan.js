import {stairProfile} from './terrace-descent.js';
import {relief} from './terrain.js';

// Local x runs along the facade and z points out through the door.
// Recompute the available extent from the deck, never the nominal diameter.
export function gardenPlan(plans,entry){
 if(!entry?.userData?.approach||!plans?.length)return null;
 const a=entry.userData.approach,angle=entry.rotation.y,c=Math.cos(angle),s=Math.sin(angle);
 const ox=entry.position.x+c*a.offset,oz=entry.position.z-s*a.offset;
 const at=(u,v)=>({x:ox+c*u+s*v,z:oz-s*u+c*v});
 let edge=a.start;
 for(const plan of plans)for(const p of plan.rim)edge=Math.max(edge,(p.x-ox)*s+(p.y-oz)*c);
 for(const child of entry.children){
  const path=child.userData.path;
  if(path?.length)edge=Math.max(edge,a.start+path.at(-1).z+1.35);
 }
 if(a.type==='stairs')edge=Math.max(edge,a.start+stairProfile().run+1.35);
 const car=at(7.7,edge+1.9),seats=at(-4.4,edge+3.45);
 if([car,seats].some(p=>Math.hypot(p.x,p.z)>52))return null;
 car.y=relief(car.x,car.z);seats.y=relief(seats.x,seats.z);
 const route=[seats,at(-2.2,edge+2.7),at(.1,edge+1.6),at(2.2,edge+1.8),at(4.5,edge+2.8),car,
  at(12,edge+1.3),at(19,edge+4.7),at(25,edge+1),at(34,edge+2),at(47,edge+10),at(65,edge+14)];
 const segments=route.slice(1).map((b,i)=>{
  const p=route[i],dx=b.x-p.x,dz=b.z-p.z;
  return {x:p.x,z:p.z,dx,dz,inv:1/(dx*dx+dz*dz),r:i<4?.61:1.55};
 });
 const start=at(0,a.start),end=route[2];
 const dx=end.x-start.x,dz=end.z-start.z;
 segments.push({...start,dx,dz,inv:1/(dx*dx+dz*dz),r:.61});
 const logs=at(-6.68,edge+1.98);
 function distance(x,z){
  let d=Math.min(Math.hypot(x-logs.x,z-logs.z)-1.08,Math.hypot(x-seats.x,z-seats.z)-2.15,Math.hypot(x-car.x,z-car.z)-2.68);
  for(const p of segments){
   const u=x-p.x,v=z-p.z,t=Math.min(1,Math.max(0,(p.dx*u+p.dz*v)*p.inv));
   const r=u-t*p.dx,h=v-t*p.dz;
   d=Math.min(d,Math.sqrt(r*r+h*h)-p.r);
  }
  return d;
 }
 return {car,seats,angle,distance};
}
