import {pointInside} from './space-contours.js';
import {sectorLocal} from './space-sauna-section.js';
export {fitSauna} from './space-sauna-section.js';

// Visual study in metres. The room frame owns the pose. +Z is the
// glazed front and the floor stays level through the opening.
const box=(l,r,a,b)=>[[l,a],[r,a],[r,b],[l,b]];
const clipped=(l,r,a,b,k)=>[[l,a],[r,a],[r,b-k],[r-k,b],[l+k,b],[l,b-k]];
export const saunaOpening=t=>Number.isFinite(+t)?Math.max(0,Math.min(1,t)):1;
const cache=new WeakMap();
function leaves(s,q){
 // One uninterrupted panel parks on the right where the return is
 // wide enough. A narrower sector needs two half-width panels.
 q.slides=s.leafCount===1?[{l:-q.half,r:q.half,handle:-q.half+.054,run:2*q.half}]:
  [{l:-q.leaf,r:0,handle:-.054,run:-q.half},{l:0,r:q.leaf,handle:.054,run:q.half}];
 cache.set(s,q);return q;
}
// The stationary reveal is free only when the door retracts the other
// way in a single piece. All loose items stay behind the outer jambs.
export function saunaHook(s){
 if(!s.section||s.leafCount!==1)return null;
 const x=s.w/2-.035,l=.435+s.lightWidth;
 return x-l>=.474?{x:-(x+l)/2,z:s.section.face}:null;
}
export function saunaLocal(s){
 const {w,d,h}=s,prev=cache.get(s);
 if(prev&&prev.w===w&&prev.d===d&&prev.h===h&&prev.section===s.section)return prev;
 if(s.section){
  const q=sectorLocal(s);q.section=s.section;
  const hook=saunaHook(s);
  if(hook)q.blocks.push(box(hook.x-.18,hook.x+.18,hook.z,hook.z+.121));
  return leaves(s,q);
 }
 const x=w/2,z=d/2,inner=x-.074,rear=-z+.074,front=z-.142;
 const half=.4,leaf=.424,track=z-.055,head=h-.18;
 const walls=[box(-x,-inner,-z,z),box(inner,x,-z,z),box(-inner,inner,-z,rear),
  box(-inner,-half,front,front+.036),box(half,inner,front,front+.036),
  box(-inner,-.858,front+.036,z),box(.858,inner,front+.036,z)];
 const upper=clipped(-inner+.026,inner-.026,rear+.032,-.302,.096);
 const lower=clipped(-inner+.028,-half-.009,-.29,front-.118,.095);
 const guard=clipped(.506,inner-.044,.15,front-.112,.061);
 const heater=clipped(.572,inner-.108,.222,front-.18,.052);
 const dimensions={w,d,h,x,z,inner,rear,front,half,leaf,track,head,walls,
  outer:box(-x,x,-z,z),benches:[upper,lower],tops:[.848,.43],guard,heater,
  seats:[[-.416,-.534],[.416,-.534]],blocks:[...walls,upper,lower,guard]};
 return leaves(s,dimensions);
}

function placed(s,[a,b]){
 return [s.x+s.u*a+s.v*b,s.z-s.v*a+s.u*b];
}
export function saunaGeometry(s,open=s.open??1){
 const q=saunaLocal(s),at=p=>placed(s,p),map=ring=>ring.map(at);
 const amount=saunaOpening(open);
 const leaves=q.slides.map(({l,r,run},i)=>(i?[l,r]:[r,l]).map(x=>at([x+amount*run,q.track])));
 const outer=map(q.outer);
 const surface=([x,y,z])=>{const [u,v]=at([x,z]);return [u,y,v]};
 return {outer,floor:outer,roof:map(q.roof??q.outer),walls:q.walls.map(map),
  panels:q.panels?.map(t=>({...t,shape:map(t.shape)})),
  ceiling:q.ceiling&&{under:q.ceiling.under,top:q.ceiling.top,shape:map(q.ceiling.shape)},
  skin:q.skin?.map(t=>({...t,p:t.p.map(surface)})),
  benches:q.benches.map(map),seats:map(q.seats),reclining:s.section?.paired?.zones.map(map)??[],
  tops:q.tops,heater:map(q.heater),guard:map(q.guard),door:map([[-q.half,q.z],[q.half,q.z]]),
  leaves,handles:q.slides.map(({handle,run})=>at([handle+amount*run,q.track+.04]))};
}

export function saunaView(s){
 const q=s.section&&saunaLocal(s),eye=placed(s,[-.052,q?q.front-.04:.753]);
 const at=placed(s,[.016,q?(q.seats[0][1]+q.seats[1][1])*.5:-.459]);
 return {eye:[eye[0],1.463,eye[1]],target:[at[0],q?q.tops[0]-.009:.839,at[1]],fov:84};
}

function circle(p,x,z,d2){
 if(pointInside(p,x,z))return true;
 for(let i=0;i<p.length;i++){
  const [a,b]=p.at(i-1),[u,v]=p[i],dx=u-a,dz=v-b;
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-t*dx)**2+(z-b-t*dz)**2<d2)return true;
 }
 return false;
}

// Use the same curved profiles as the benches and the true swept face
// of the door. Pulls project on both sides of each movable panel.
export function saunaTouch(s,x,z,r=.24,open=s.open??1){
 const a=x-s.x,b=z-s.z,u=a*s.u-b*s.v,v=a*s.v+b*s.u;
 const q=saunaLocal(s),d2=Math.max(1e-8,r-1e-6)**2;
 if(Math.abs(u)>(q.boundX??s.w/2)+r||Math.abs(v)>(q.boundZ??s.d/2)+r)return false;
 for(const p of q.blocks)if(circle(p,u,v,d2))return true;
 const amount=saunaOpening(open),d=Math.abs(v-q.track);
 for(const {l,r,run,handle} of q.slides){
  const x=u-run*amount;
  if(Math.max(0,l-x,x-r)**2+Math.max(0,d-.01)**2<d2||
     Math.max(0,Math.abs(x-handle)-.014)**2+Math.max(0,d-.046)**2<d2)return true;
 }
 return false;
}
