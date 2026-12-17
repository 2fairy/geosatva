import {mid} from './space-zones.js';
import {pointInside} from './space-contours.js';

function polar(a,d){return [Math.sin(a)*d,Math.cos(a)*d]}
function rect(x,z,w,d,yaw=0){
 const u=Math.cos(yaw),v=Math.sin(yaw);
 // Opposite corners are symmetric. Preserve their order for drawings
 // without allocating sign pairs and two extra arrays at every probe.
 const dx=(u*w+v*d)/2,dz=(u*d-v*w)/2,ex=(u*w-v*d)/2,ez=(u*d+v*w)/2;
 const shape=[[x-dx,z-dz],[x+ex,z-ez],[x+dx,z+dz],[x-ex,z+ez]];
 const hx=Math.max(Math.abs(dx),Math.abs(ex)),hz=Math.max(Math.abs(dz),Math.abs(ez));
 return {x,z,w,d,yaw,shape,box:[x-hx,x+hx,z-hz,z+hz],u,v};
}
const fromBox=box=>rect(...mid(box),box[1]-box[0],box[3]-box[2]);
export function intersects(a,b,dist=.0){
 // Same tolerance and order as overlaps(), without copying the padded
 // bounds for every pair of a station, a walkway and a piece of furniture.
 const A=a.box,B=b.box;
 if(A[0]-dist>=B[1]-1e-6||A[1]+dist<=B[0]+1e-6||
    A[2]-dist>=B[3]-1e-6||A[3]+dist<=B[2]+1e-6)return false;
 const dx=b.x-a.x,dz=b.z-a.z;
 const u=Math.abs(a.u*b.u+a.v*b.v),v=Math.abs(a.u*b.v-a.v*b.u);
 return 2*Math.abs(dx*a.u-dz*a.v)<a.w+b.w*u+b.d*v+2*dist-1e-6&&
  2*Math.abs(dx*a.v+dz*a.u)<a.d+b.d*u+b.w*v+2*dist-1e-6&&
  2*Math.abs(dx*b.u-dz*b.v)<b.w+a.w*u+a.d*v+2*dist-1e-6&&
  2*Math.abs(dx*b.v+dz*b.u)<b.d+a.d*u+a.w*v+2*dist-1e-6;
}
export function activityTouch(q,x,z,r=.24){
 const a=x-q.x,b=z-q.z;
 return Math.hypot(Math.max(0,Math.abs(a*q.u-b*q.v)-q.w/2),
  Math.max(0,Math.abs(a*q.v+b*q.u)-q.d/2))<r-1e-6;
}
function inside(ring,q){
 if(!ring.length||!q.shape.every(p=>pointInside(ring,...p)))return false;
 // A re-entrant crease between two corners must not cut the reservation.
 for(const [x,z] of ring)if(x>q.box[0]&&x<q.box[1]&&z>q.box[2]&&z<q.box[3]){
  const a=x-q.x,b=z-q.z;
  if(Math.abs(a*q.u-b*q.v)<q.w/2&&Math.abs(a*q.v+b*q.u)<q.d/2)return false;
 }
 return true;
}
function strip(a,b,w,endOverlap=w/2){
 const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
 const e=(endOverlap-w/2)/2;
 return rect((a[0]+b[0])/2+Math.sin(yaw)*e,(a[1]+b[1])/2+Math.cos(yaw)*e,w,d+w/2+endOverlap,yaw);
}

export {rect,fromBox,inside,strip,polar};
