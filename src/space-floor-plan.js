import {BASE,TABLE,basePanels} from './space-podium-layout.js';
import {sofaBox} from './space-modules.js';
import {podiumSupport} from './space-sofa-storage.js';
import {reserved} from './space-recess-plan.js';
import {area,cutBox} from './space-contours.js';
import {overlaps} from './space-zones.js';

// A table, two seated postures and a guest bed share one footprint.
// This is an alternative to the sofa, side table and their pulled-out chairs.
// The front edge of the pad is walkable. Keep it clear of swept routes.
export function floorRoom(plan,c){
 const u=c.sofa,{width,line,center,side}=u;
 if(width<1.83||!podiumSupport({...plan,best:c}))return null;
 const box=sofaBox(u,-width/2,width/2,-.36,.534);
 if(plan.link?.blocks(box)||c.occupied.some(b=>b!==c.seatBox&&b!==c.coffeeBox&&overlaps(b,box)))return null;
 if(area(cutBox(plan.bands.counter,box))<(box[1]-box[0])*(box[3]-box[2])-1e-5)return null;
 const mount=sofaBox(u,-.402,.402,.53,.622),sweep=sofaBox(u,-.38,.38,-.332,.622);
 if(plan.shell.ceiling(sweep)<TABLE.mountTop+.035)return null;
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[a,b]=path[i],r=plan.width/2;
  if(overlaps(box,[Math.min(x,a)-r,Math.max(x,a)+r,Math.min(z,b)-r,Math.max(z,b)+r]))return null;
 }
 const world=(x,y,z)=>u.facing==='kitchen'?[center-x,y,line-z]:[side*(line-z),y,center+x*side];
 for(const light of [side,-side]){
  const lamp=light<0?[-.742,-.364]:[.364,.742];
  const hook=sofaBox(u,...lamp,.213,.591);
  if(plan.shell.ceiling(hook)<1.36||reserved(plan,hook,.84,1.35))continue;
  const eye=world(-light*.421,1.228,1.416);
  const target=world(0,TABLE.top-.093,-.158);
  return {top:BASE.top,mountTop:TABLE.mountTop,box,sweep,mount,light,hook,table:[TABLE.width,2*TABLE.leaf,TABLE.top],
   surface:TABLE.width*2*TABLE.leaf,area:basePanels(width).reduce((sum,b)=>sum+b.area,0),
   view:{eye,target,fov:72}};
 }
 return null;
}
