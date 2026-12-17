import {area,cutBox} from './space-contours.js';
import {clip} from './room-envelope.js';
import {intersects} from './space-footprint.js';

export const publicWCHeight=2.18;

// The core is sized for a person and the door. Only the return against
// the house changes depth. In the entry bay it is a short end, elsewhere
// the whole back runs into the inner lining. Coordinates stay in the plan.
export const wcLocal=(q,[x,z])=>[(x-q.x)*q.u-(z-q.z)*q.v,(x-q.x)*q.v+(z-q.z)*q.u];
// The same plane runs beyond the jamb all the way to the shell. Keep
// z <= min(q.d/2, wcBevelLimit(bevel,x)) in the cabin's local frame.
export function wcBevelLimit(bevel,x){
 if(!bevel)return Infinity;
 const {corner:[a,b],edge:[u,v]}=bevel;
 return b+(x-a)*(v-b)/(u-a);
}
// Even a low mat or a route can occupy the sliver behind the room.
// The trial object may only have its bounds and axes, not a polygon.
export function wcIntersects(q,o,gap=0){
 if(intersects(q,o,gap))return true;
 const p=q.serviceShape;
 if(!p?.length)return false;
 const [l,r,a,b]=o.box;
 if(p.every(t=>t[0]<=l-gap)||p.every(t=>t[0]>=r+gap)||
    p.every(t=>t[1]<=a-gap)||p.every(t=>t[1]>=b+gap))return false;
 const w=o.w/2+gap,d=o.d/2+gap;
 return area(cutBox(p.map(t=>wcLocal(o,t)),[-w,w,-d,d]))>1e-8;
}
export function fitWCWall(plan,q){
 const side=q.radial?0:Math.sign(q.x*q.u-q.z*q.v);
 const floor=plan?.shell?.floor;
 const plain={side,builtInShape:q.shape,serviceShape:[],bevel:null};
 if(!floor?.length)return plain;
 let ring=floor.map(p=>wcLocal(q,p)),bevel=null;
 const at=([u,v])=>[q.x+q.u*u+q.v*v,q.z-q.v*u+q.u*v];
 const w=q.w/2,d=q.d/2;
 const frame=side&&plan.opening?.returns?.[side>0?1:0];
 if(frame){
  const edge=wcLocal(q,frame);
  if(side*edge[0]>w+1e-6&&edge[1]<d-1e-6){
   bevel={corner:[side*w,d],edge};
   ring=clip(ring.map(([x,z])=>[x,z,wcBevelLimit(bevel,x)-z]),2,0,1);
  }
 }
 const l=side<0?-Infinity:-w,r=side>0?Infinity:w,b=side?-d:-Infinity;
 const spare=side<0?[l,-w,b,d]:side>0?[w,r,b,d]:[l,r,b,-d];
 const serviceShape=cutBox(ring,spare).map(at);
 if(area(serviceShape)<1e-6)return plain;
 const builtInShape=cutBox(ring,[l,r,b,d]).map(at);
 return {side,builtInShape,serviceShape,bevel};
}
