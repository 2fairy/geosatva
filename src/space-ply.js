import {ash,reed,ink} from './space-capsule.js';

// Sculta's floret and seatPad start as six-sided blanks. Sizes here are
// measured across their finished bounds, including the bevel on the pad.
const span=Math.sqrt(3);
export function hex(k,tint,x,y,z,w,h,d,soft=false){
 k.part(soft?'seatPad':'floret',tint,x,y,z,w/(soft?1.88:2),h,d/span);
}
export function hexFace(k,tint,x,y,z,w,h,d,tilt=0,soft=false){
 k.part(soft?'seatPad':'floret',tint,x,y,z,w/(soft?1.88:2),d,h/span,Math.PI/2+tilt);
}

// Five flat cheeks, then a framed opening in the sixth. The door closes
// into the reveal. No solid volume or spare panel sits behind the hatch.
export function plyBase(k,x,z,w,d,top,face,tab){
 const t=.018,Y=top/2,side=top-2*t;
 const corners=[[-.25,.5],[-.5,0],[-.25,-.5],[.25,-.5],[.5,0],[.25,.5]];
 for(const [y,h,tint] of [[.009,t,reed],[top-.016,.004,reed],[top-.007,.014,ash]])
  hex(k,tint,x,y,z,w,h,d);
 for(let i=1;i<corners.length;i++){
  const [a,b]=corners[i-1],[u,v]=corners[i];
  const dx=(u-a)*w,dz=(v-b)*d,len=Math.hypot(dx,dz);
  k.part('stem',ash,x+(a+u)*w/2-t*dz/(2*len),Y,z+(b+v)*d/2+t*dx/(2*len),
   len-.012,side,t,0,-Math.atan2(dz,dx));
 }
 const front=z+d/2,opening=w/2-2*t,doorW=opening-.006,doorH=side-2*t-.006;
 for(const s of [-1,1]){
  k.part('stem',ash,x+s*(w/4-t/2),Y,front-t/2,t,side,t);
  k.part('stem',ash,x,Y+s*(side-t)/2,front-t/2,opening,t,t);
 }
 k.part('stock',face,x,Y,front-.011,doorW,doorH,t);
 // A folded webbing pull, pinned through the top of the panel.
 const eye=Y+doorH/2-.022;
 k.part('upholstery',tab,x,eye-.019,front+.002,.034,.063,.008);
 k.part('rivet',ink,x,eye,front+.008,.005,.004,.005,Math.PI/2);
 return {x,y:Y,z:front-.011,w:doorW,h:doorH,d:t};
}

export function plyFinish(group){
 for(const mesh of group.children){
  if(mesh.userData.finish||mesh.material.emissiveIntensity>1)continue;
  const shape=mesh.geometry.name.split(' · ').at(-1);
  mesh.userData.finish=mesh.material.metalness>.3?'METAL':
   ['upholstery','seatPad'].includes(shape)?'FABRIC':
   ['stock','floret','stem'].includes(shape)?'WOOD':'LAMINATE';
 }
 return group;
}
