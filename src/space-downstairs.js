import {area,cutBox,spanAt} from './space-contours.js';
import {mirror,overlaps,mid} from './space-zones.js';

// A low bed perpendicular to the wall on the stair side. Keep the whole
// long side accessible at the user's clear width, including at night.
// Above it the landing and the primary bed are the only sleeping level.
const fits=(shape,box)=>area(cutBox(shape,box))>=(box[1]-box[0])*(box[3]-box[2])-1e-6;
function chord(ring,a,b){
 const ends=[a,b].map(z=>spanAt(ring,1,z)?.[1]);
 if(!ends.every(Number.isFinite))return;
 let limit=Math.min(...ends);
 for(const [x,z] of ring)if(x>0&&z>a&&z<b)limit=Math.min(limit,x);
 return limit;
}
export function downstairsBed(plan,c,requested){
 if(requested<1||!c.upper||!c.studio||!c.stair)return;
 const s=c.sign,w=plan.width,[x,entry]=plan.entry,r=w/2;
 const ring=s===1?plan.bands.seated:plan.bands.seated.map(([x,z])=>[-x,z]);
 const obstacles=[...c.occupied,c.dressing,c.foyer,c.sofaBed,c.stove?.clear].filter(Boolean);
 const free=q=>!obstacles.some(b=>overlaps(q,b))&&!plan.link?.blocks(q);
 const rect=(...args)=>mirror(s,args);
 const rear=Math.max(c.stair[3]+w+.043,(c.stove?.clear?.[3]??-50)+.04);
 for(const width of requested>1?[1.4,.9]:[.9])for(const offset of [0,.16,.32,.49]){
  const a=rear+offset,b=a+width,edge=chord(ring,a-.018,b+.018);
  if(!edge||b>entry+.02)continue;
  const u=edge-2-.035,v=edge-.035;
  if(u<s*x+r+.10)continue;
  const bed=rect(u,v,a,b),box=rect(u-.022,50,a-.018,b+.018);
  if(!free(box)||!fits(plan.bands.seated,bed)||plan.shell.ceiling(bed)<1.50)continue;
  const aisle=a-.02-r,approach=Math.min(u+1,edge-.28-r);
  const clear=rect(s*x-r,approach+r,aisle-r,aisle+r);
  if(!free(clear)||!fits(plan.bands.standing,clear)||plan.shell.ceiling(clear)<2)continue;
  const h=plan.shell.ceiling(bed),route=[[x,entry],[x,aisle],[s*approach,aisle]];
  const shape=cutBox(plan.bands.counter,box),[cx,cz]=mid(bed);
  return {bed,box,shape,places:width>=1.4?2:1,side:s,width,h,route,clear,
   view:{eye:[s*(u-.48),1.32,aisle],target:[cx,.48,cz],fov:77}};
 }
}
