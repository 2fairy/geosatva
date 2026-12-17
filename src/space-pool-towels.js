import {spanAt,pointInside} from './space-contours.js';
import {wcLocal} from './space-wc-lining.js';
import {byPublicWC} from './space-public-wc-plan.js';
import {saunaHook} from './space-sauna-plan.js';

// Local X is measured towards the sauna on either hand of the plan.
// The narrow slot behind its jamb stays clear. Shelves use only the
// flared mouth in front of it and do not project past the WC facade.
export function poolTowelBay(plan,{publicWC:q,sauna:s}){
 if(!q?.radial||!s?.section)return;
 const side=Math.sign(wcLocal(q,s.door)[0]);
 if(!side)return;
 const at=(x,z)=>byPublicWC(q,side*x,z);
 const face=s.shape.map(p=>{const [u,v]=wcLocal(q,p);return [side*u,v]});
 const tip=face.reduce((a,b)=>a[0]<b[0]?a:b);
 const left=q.w/2+.002,front=q.d/2-.006,back=front-.26;
 if(tip[1]+.035>back||tip[0]<left+.055)return;
 const edge=z=>spanAt(face,1,z)?.[0];
 const backX=edge(back)-.085,frontX=edge(front)-.085;
 // Fit two folded hand towels side by side as rolls, including the
 // ash sides. Reject a closed or remote bay instead of bridging a path.
 if(!(backX-left>=.089&&frontX-left>=.244&&frontX-left<=.39&&frontX>backX))return;
 const width=z=>backX-left+(frontX-backX)*(z-back)/(front-back);
 if(width(front-.136)<.172)return;
 const shape=[at(left,back),at(backX,back),at(frontX,front),at(left,front)];
 const h=Math.min(q.h-.07,1.96);
 const ring=plan.bands.profile.clear(0,h);
 if(!shape.every(p=>pointInside(ring,...p)))return;
 const approach=at(left+.115,front+plan.width/2+.105);
 return {side,shape,front,back,left,frontX,backX,h,approach};
}

// The existing linen peg projects beyond the ceramic. Include the
// hanging towel in the check for the hand-off from the dry route.
export function hangingLinen(s){
 const peg=saunaHook(s);
 if(!peg)return;
 return [[-.18,0],[.18,0],[.18,.121],[-.18,.121]].map(([u,v])=>{
  const x=peg.x+u,z=peg.z+v;
  return [s.x+s.u*x+s.v*z,s.z-s.v*x+s.u*z];
 });
}
