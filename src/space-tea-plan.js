import {clip} from './room-envelope.js';
import {chairPlan} from './space-chair-plan.js';
import {sofaBox} from './space-modules.js';
import {area,spanAt} from './space-contours.js';
import {counterTop,mirror,overlaps} from './space-zones.js';

// u increases outwards from the service hatch to the lining, z towards
// the lounge. Work only in the strip beyond the end of the kitchen.
const heights=[[.079,.103],[.364,.386],[.634,.656],[.868,counterTop]];
const unique=zs=>zs.sort((a,b)=>a-b).filter((z,i,a)=>i===0||z-a[i-1]>.00001);
function windowLimit(plan,s,u,a,b){
 for(const {key,p} of plan.shell.triangles){
  if(!plan.glass?.has(key)&&!plan.windows?.cells?.has(key)&&!plan.entryCells?.has(key))continue;
  const strip=clip(clip(clip(p,0,s*(u-.035),s),1,1.20,-1),2,a-.035,1);
  for(const [,y,z] of strip)if(y>=0)b=Math.min(z-.035,b);
 }
 return b;
}

function blocked(plan,c,box){
 if(plan.link?.blocks(box))return true;
 const obstacles=[...(c.occupied??[]),c.kitchen,c.wing,c.seatBox,c.coffeeBox,c.stove?.clear,
  c.dressing,c.foyer,c.wardrobe?.clear,c.sofaBed];
 if(c.sofa){
  const half=c.sofa.width/2;
  obstacles.push(sofaBox(c.sofa,-half,half,-.295,0));
  if(c.coffeeBox){
   for(const chair of chairPlan({...plan,best:c}))obstacles.push(...chair.sweeps,...chair.access.path);
  }
 }
 if(c.cinema){
  const {center:[x,,z],eye:[ex,,ez],width}=c.cinema;
  obstacles.push([Math.min(ex,x-width/2),Math.max(ex,x+width/2),z,ez]);
 }
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],d=plan.width/2;
  obstacles.push([Math.min(x,u)-d,Math.max(x,u)+d,Math.min(z,v)-d,Math.max(z,v)+d]);
 }
 return obstacles.some(b=>b&&overlaps(b,box));
}

// Retain every change of slope over the board thickness, plus two mitres
// on the room side. The floor and shelves can be narrower than the top.
function stations(ring,a,b){
 return [a,b,...ring.filter(([x,z])=>x>0&&z>a&&z<b).map(([,z])=>z)];
}
const wall=(ring,z)=>spanAt(ring,1,z)?.[1]??-Infinity;
function panel(ring,top,s,inner,a,b,pad){
 const start=a+pad,end=b-pad;
 const zs=unique([...stations(ring,start,end),...stations(top,start,end),a+.064,b-.132]);
 const outer=[],front=[];
 for(const z of zs){
  const l=inner+pad+Math.max(0,a+.064-z,z-b+.132);
  const r=Math.min(wall(top,z),wall(ring,z))-.005-pad/2;
  if(r-l<.068||r-inner>.7)return null;
  front.push([s*l,z]);outer.push([s*r,z]);
 }
 return front.concat(outer.reverse());
}

export function teaPlan(plan,c=plan?.best){
 const profile=plan?.bands?.profile;
 if(!c?.tech||!c.kitchen||!c.loungeBox||!profile||!plan.shell?.triangles||!c.paths||
    !Number.isFinite(plan.width)||Math.abs(c.sign)!==1)return null;
 const s=-c.sign,front=c.tech[3],inner=mirror(s,c.tech)[1]+.020;
 const a=front+.004;
 let b=windowLimit(plan,s,inner,a,Math.min(front+.92,c.loungeBox[2]-.035));
 // The outer loft pier often takes only the last handspan of this
 // bay. Cut back all four boards with a 20 mm joint before checking
 // the tray, occupied boxes and the full-width routes as usual.
 for(const {box} of c.loft?.posts??[]){
  const [l,r,near,far]=mirror(s,box);
  if(r>inner-.02&&l<inner+.72&&far>a-.02)b=Math.min(b,near-.02);
 }
 if(!(inner>0&&b-a>=.626))return null;
 const ring=(lo,hi)=>profile.clear(lo,hi).map(([x,z])=>[s*x,z]);
 const top=ring(.868,counterTop),body=ring(0,1.16);
 const boards=[];
 for(const [lo,hi] of heights){
  const high=hi===counterTop;
  const shape=panel(high?top:ring(lo,hi),top,s,inner,a,b,high?0:.020);
  if(!shape)return null;
  boards.push({shape,lo,hi});
 }
 const shape=boards.at(-1).shape;
 const box=mirror(s,[inner,Math.max(...shape.map(([x])=>s*x)),a,b]);
 if(blocked(plan,c,box))return null;
 // A shared rectangle through every band supports the cheeks, the
 // serving tray and its entire contents, even over a crease in the wall.
 const mid=(a+b)/2,depth=Math.min(.35,Math.min(...stations(body,a+.09,Math.max(b-.148,mid+.20))
  .map(z=>wall(body,z)))-inner-.023);
 if(depth<.232)return null;
 return {shape,area:area(shape),box,height:counterTop,boards,s,inner,a,b,mid,depth};
}

export {unique as boardStations};
