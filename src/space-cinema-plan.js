import {overlaps,soffit} from './space-zones.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const slot=soffit-.068,edge=.021,depth=.019;

// Coordinates in the entrance frame. The image is smaller than the cloth,
// which in turn stays inside the usable kitchen run, including its cheeks.
export function cinemaPlan(c){
 const sofa=c?.sofa;
 if(sofa?.facing!=='kitchen'||!c.kitchen)return null;
 let [left,right,,front]=c.kitchen;
 if(![...c.kitchen,sofa.line,sofa.center,sofa.width].every(Number.isFinite)||sofa.width<.56)return null;
 if(c.wing&&!c.returning){
  if(c.sign===-1)right=Math.min(right,c.wing[0]);
  else left=Math.max(left,c.wing[1]);
 }
 const z=front+depth,eyeZ=sofa.line+.29,gap=eyeZ-z;
 const width=Math.min(right-left-.16,2.56,gap*1.04);
 if(width<1.18)return null;
 const height=width*9/16;
 const x=clamp(sofa.center,left+.08+width/2,right-.08-width/2);
 // Choose the closest available seat without putting the eye on an armrest.
 const dx=Math.max(0,sofa.width/2-.34);
 const eyeX=clamp(x,sofa.center-dx,sofa.center+dx);
 if(Math.abs(x-eyeX)>gap*.28)return null;
 const y=Math.min(1.22,slot-.077-height/2),top=y+height/2;
 const eye=[eyeX,1.15,eyeZ],center=[x,y,z];
 const distance=Math.hypot(x-eyeX,y-eye[1],gap);
 // Check the whole fan of sight lines, not just the centre ray. The
 // 493 mm coffee table sits below even the lowest image edge (500 mm).
 for(const box of c.occupied??[]){
  if(box===c.seatBox||box===c.coffeeBox)continue;
  const [l,r,a,b]=box;
  if(a>=eyeZ||b<=z)continue;
  const near=Math.max(0,(eyeZ-b)/gap),far=Math.min(1,(eyeZ-a)/gap);
  const u=x-width/2-eyeX,v=x+width/2-eyeX;
  if(l<eyeX+Math.max(v*near,v*far)&&r>eyeX+Math.min(u*near,u*far))return null;
 }
 // Optional visual envelope only. Do not infer optical throw, brightness
 // or a mounting specification from the dimensions of this illustration.
 let projector=null;
 if(c.upper&&c.deckBox){
  const [l,r,a,b]=c.deckBox,p=Math.min(b-.133,z+1.6,sofa.line-.24);
  const box=[x-.15,x+.15,p-.12,p+.12];
  if(x-.15>l&&x+.15<r&&p-.12>a&&p>z+.54&&!(c.occupied??[]).some(o=>overlaps(o,box))){
   projector=[x,soffit-.05,p];
  }
 }
 return {width,height,center,eye,distance,projector,top,drop:slot-top+height+edge};
}

export {slot,edge};
