import {rect,inside,strip,intersects} from './space-footprint.js';
import {reserved} from './space-recess-plan.js';
import {fitWCWall,publicWCHeight,wcIntersects} from './space-wc-lining.js';

// Local +Z faces the entrance aisle. X runs along it. Everything from
// the door pocket to the pan centre uses this one orthogonal frame.
export const byPublicWC=(q,x,z)=>[q.x+x*q.u+z*q.v,q.z-x*q.v+z*q.u];

// Do not hide a low window behind the narrow end of the cabin. The
// neighbouring entrance and the roof above remain available for light.
export function publicWCShade(q,floor){
 if(q.radial){
  const back=Math.max(...floor.map(([x,z])=>(q.x-x)*q.v+(q.z-z)*q.u));
  const extra=Math.max(0,back-q.d/2);
  return rect(...byPublicWC(q,0,-extra/2),q.w,q.d+extra,q.yaw);
 }
 const side=Math.sign(q.x*q.u-q.z*q.v);
 const end=Math.max(...floor.map(([x,z])=>side*((x-q.x)*q.u-(z-q.z)*q.v)));
 const extra=Math.max(0,end-q.w/2);
 return rect(...byPublicWC(q,side*extra/2,0),q.w+extra,q.d,q.yaw);
}

export function cabin(q,aisle,plan){
 const {w,d}=q,L=-w/2,R=w/2,A=-d/2,B=d/2;
 const t=.065,rear=A+t,front=B-.105,face=L+t;
 const width=.85,height=2.06,base=.012,start=-.03,end=start+width,track=(front+B)/2;
 const leaf=[start-.014,end+.014,track-.018,track+.018];
 const at=(x,z)=>byPublicWC(q,x,z);
 const polygon=([l,r,a,b])=>[at(l,a),at(r,a),at(r,b),at(l,b)];
 const walls=[[L,R,A,rear],[L,face,rear,front],[R-t,R,rear,front],
  [L,start,front,B],[end,R,front,B]];
 const pan=[face,face+.566,-.141,.201],basin=[.293,.767,rear,rear+.307];
 const u=(start+end)/2;
 const blocks=[...walls,pan,basin,[face,face+.13,-.241,.301],[face,face+.153,-.501,-.318]];
 const local={walls,pan,basin,blocks,base,head:base+height,leaf,travel:start-leaf[1]};
 const door={a:at(start,B),b:at(end,B),center:at(u,B),width,height};
 const approach=at(u,B+aisle/2+.06),stance=at(u,.085);
 return {...q,...fitWCWall(plan,q),local,door,approach,stance,walls:walls.map(polygon),
  wcCenter:at(face+.317,.03),wcShape:polygon(pan),wcApproach:at(.036,.03),
  basinCenter:at(.53,(basin[2]+basin[3])/2),basinShape:polygon(basin),basinApproach:at(.53,.085)};
}

// The end of an approach need not be at the exact centre of a wide
// armchair. Slide the whole landing along the front, still within its
// width. Never trade away any of the route, including the square ends.
function readingApproach(plan,q,chair,unit,others){
 if(chair.kind!=='station'||chair.purpose!=='library'||chair.via||!chair.approach)return;
 const width=chair.route.w,limit=(chair.w-width)/2;
 for(let i=1;i<=Math.ceil(limit/.01);i++)for(const sign of [-1,1]){
  const x=sign*Math.min(limit,i*.01);
  const approach=[chair.approach[0]+chair.u*x,chair.approach[1]-chair.v*x];
  const route=strip([0,0],approach,width);
  if(intersects(unit,route,.023)||wcIntersects(q,route,.03)||others.some(o=>intersects(o,route,.023)))continue;
  if(inside(plan.bands.standing,route))return {approach,route};
 }
}

// Use the exposed WC end as the back of a two-bay bookcase. A fitted
// 340 mm case needs no furniture offsets behind or in front of it.
export function readingEndCase(plan,q,shelf,others,aisle,flush=true){
 const {side}=q,yaw=q.yaw-side*Math.PI/2,h=q.h-.059,ring=plan.bands.profile.clear(0,h);
 const widths=flush?[q.d]:[1.12,1.04,.98,.92,.86,.80];
 const depths=shelf.d>.34?[shelf.d,.34]:[.34];
 for(const w of widths)for(const d of depths){
  const [x,z]=byPublicWC(q,-side*(q.w/2+d/2),(q.d-w)/2);
  const unit=rect(x,z,w,d,yaw);
  if(intersects(aisle,unit,.025)||!inside(ring,unit))continue;
  const offset=d/2+.33;
  const approach=[x+unit.v*offset,z+unit.u*offset],route=strip([0,0],approach,.54);
  if(wcIntersects(q,route)||!inside(plan.bands.standing,route))continue;
  if(others.some(i=>intersects(i,unit,.075)||intersects(i,route,.023)||
   i.turn&&intersects(i.turn,unit,.023)))continue;
  const blocked=others.filter(i=>i.route&&intersects(i.route,unit,.023));
  if(blocked.length>1)continue;
  if(blocked.length){
   const next=readingApproach(plan,q,blocked[0],unit,others);
   if(!next)continue;
   Object.assign(blocked[0],next);
  }
  return {...shelf,...unit,h,height:h,wcReturn:true,angle:Math.atan2(x,z),approach,route,turn:undefined,via:undefined};
 }
}

export function readingCabinPlan(plan,items,aisle){
 const a=Math.atan2(...plan.entry),u=Math.cos(a),v=Math.sin(a);
 const w=1.90,h=publicWCHeight,ring=plan.bands.profile.clear(0,h);
 const edge=Math.max(...ring.map(([x,z])=>x*v+z*u));
 for(const side of [-1,1])for(const flush of [true,false])for(const d of [1.25,1.19]){
  const x=side*((plan.width+d)/2+.06);
  for(let z=edge-w/2;z>2.65;z-=.02){
   const q=rect(u*x+v*z,u*z-v*x,w,d,a-side*Math.PI/2);
   if(!inside(ring,rect(q.x,q.z,w+.058,d+.058,q.yaw)))continue;
   const wc=cabin({...q,h},plan.width,plan);
   if(wcIntersects(wc,aisle,.025))continue;
   const hit=items.filter(i=>wcIntersects(wc,i,.04)||i.route&&wcIntersects(wc,i.route,.03)||
    i.turn&&wcIntersects(wc,i.turn,.03));
   const [shelf]=hit;
   if(hit.length>1||shelf&&(shelf.kind!=='wall'||shelf.role))continue;
   if(reserved(plan,q.box,0,h))continue;
   if(plan.glass.size&&reserved({...plan,entryCells:null},publicWCShade(q,plan.shell.floor).box,0,h))continue;
   if(shelf){
    const unit=readingEndCase(plan,wc,shelf,items.filter(i=>i!==shelf),aisle,flush);
    if(!unit)continue;
    items[items.indexOf(shelf)]=unit;
   }
   return wc;
  }
 }
}
