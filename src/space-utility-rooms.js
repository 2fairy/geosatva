// The two returns are measured from the centre out, regardless of which
// side the kitchen occupies. Published boxes and views use plan coordinates.
import {area,cutBox,spanAt} from './space-contours.js';
import {mirror,overlaps} from './space-zones.js';
import {wetRoom,reserved,recessStudy} from './space-recess-plan.js';

const fits=(ring,[l,r,a,b])=>area(cutBox(ring,[l,r,a,b]))>=(r-l)*(b-a)-1e-6;
const pad=([l,r,a,b],d)=>[l-d,r+d,a-d,b+d];
const size=([l,r,a,b])=>(r-l)*(b-a);
const inward=(q,s)=>mirror(s,q);
const point=(s,u,z)=>[s*u,z];
const ring=(p,s)=>p.map(([x,z])=>[s*x,z]);

// Check the complete swept width, including any fold between the corners.
function depthAt(p,l,r){
 const a=spanAt(p,0,l),b=spanAt(p,0,r);
 if(!a||!b)return Infinity;
 let rear=Math.max(a[0],b[0]);
 for(const [x,z] of p)if(x>l&&x<r&&z<0)rear=Math.max(rear,z);
 return rear;
}

function shelf(plan,side,l,r,front,lo,hi,limit,kind){
 const contour=hi<=.9?plan.bands.counter:hi<=1.55?plan.bands.seated:plan.bands.standing;
 const rear=depthAt(ring(contour,side),l-.012,r+.012);
 const depth=Math.min(limit,front-rear-.052);
 if(depth<.18||kind==='rail'&&depth<.44)return;
 const box=mirror(side,[l,r,front-depth,front]);
 if(!fits(contour,pad(box,.01))||reserved(plan,box,lo,hi))return;
 // Inside dimensions after boards, front grip, cable space and headroom.
 // As in the other cupboards only 55% of this volume is usable.
 const litres=Math.floor(1000*.55*(r-l-.05)*(depth-.054)*(hi-lo-.065));
 return {kind,box,lo,hi,litres};
}

function column(plan,side,l,r,front,coat=false,wash=false){
 const rows=[];
 const add=(...args)=>{
  const q=shelf(plan,side,l,r,front,...args);
  if(q)rows.push(q);
 };
 if(!wash){
  add(.058,.414,.59,'basket');
  if(coat)add(.414,1.55,.55,'rail');
  if(rows.at(-1)?.kind!=='rail'){
   add(.414,.856,.55,'linen');add(.856,1.204,.50,'basket');add(1.204,1.55,.46,'linen');
  }
 }else{
  add(.922,1.234,.50,'supplies');add(1.234,1.55,.46,'linen');
 }
 add(1.55,1.944,.412,'linen');
 return rows;
}

function room(plan,bay,side,access,view){
 return {name:bay.name,box:bay.box,access,side,view,blocks:[],rows:[],route:[],clearArea:0};
}

// This extension is inside the existing bathroom door. The wash basin,
// mirror access, shower and door pocket remain on their original datums.
// The old partition is cut all the way through at the dry end.
function fromBath(plan,bay,wet){
 const {best:c,bands}=plan,{s,L,R,l,r,a,b,dry,B}=wetRoom(plan);
 const side=wet?-s:s,u=wet?-L:R,inside=wet?-l:r;
 const rect=(...args)=>mirror(side,args);
 const front=Math.min(b,bay.box[3]-.06);
 const start=wet?Math.max(a+.375,front-1.6):dry+.029;
 if(front-start<(wet?1.03:.56)||B-bay.box[3]>.001)return;
 // The flue is an existing geometric reservation, never a clearance
 // claim about combustion equipment. Leave the entire offset untouched.
 let outside=u+(wet?1.66:1.26);
 if(wet&&c.tech)outside=Math.min(outside,inward(c.tech,side)[0]-.115);
 if(wet&&c.flue){
  const [,,p,q]=c.flue.points;
  outside=Math.min(outside,Math.min(side*p[0],side*q[0])-.218);
 }
 const top=ring(bands.wet,side);
 let fallback;
 for(let end=outside;end>=u+(wet?.645:.72);end-=.055){
  // Follow the rear crease of the dome. Keep a second clear turn
  // between the bowl and the last storage column, even in compact HD6.
  const rear=Math.max(start,depthAt(top,u,end+.075)+.026);
  if(front-rear<(wet?1.03:.56))continue;
  const envelope=rect(u,end+.075,rear-.025,B);
  if(!fits(bands.wet,envelope)||reserved(plan,envelope,.01,2.1))continue;
  const z=wet?front-.351:(rear+front)/2;
  const x=end-(wet?.884:.68),stop=wet?end-.57:end;
  const space=rect(inside-.035,stop,rear,front);
  if(!fits(bands.standing,space))continue;
  const view={eye:[side*Math.max(inside-.24,x-.26),1.42,z],target:[side*(u+.405),.89,rear-.08],fov:83};
  const q=room(plan,bay,side,'bath',view);
  q.opening={start:rear,end:front,low:.017,top:2.035};
  q.wall=end;q.inner=u;q.front=B;q.floor=rect(inside,end,rear,front);
  q.clear=rect(x-.24,x+.24,z-.24,z+.24);
  q.route=[point(side,inside-.265,z),point(side,x,z)];
  if(wet){
   // Keep in the original doorway until the front of the WC is clear.
   const stop=Math.min(end-.275,u+.34),turn=(rear+front-.506)/2;
   q.route.push(point(side,x,turn),point(side,stop,turn));
  }
  // Real walls and appliances only. The new floor does not include
  // the existing door reveal or the former bathroom a second time.
  q.blocks.push(rect(inside,50,-50,rear),rect(end,50,rear,B),rect(inside,end,front,B));
  q.clearArea=size(rect(u,end,rear,front));
  if(wet){
   const toilet=rect(end-.567,end,front-.506,front);
   q.blocks.push(toilet);q.clearArea-=size(toilet);
  }
  // The machine opens towards the free floor. The reserved rear strip
  // is for hoses, not included in the appliance or in stored litres.
  const face=rear-.02;
  let left=u+.024;
  if(wet)for(const [w,d] of [[.606,.617],[.548,.478]]){
   const box=rect(left,left+w,face-d-.06,face);
   if(!fits(bands.counter,pad(box,.017))||reserved(plan,box,0,.92))continue;
   q.machine={box,w,d};
   q.rows.push(...column(plan,side,left,left+w,face,false,true));
   left+=w+.016;break;
  }
  // At a tight crease the outermost full-width shelf can be too
  // deep even at floor level. Shorten it rather than losing a bay.
  let right=end-(wet?.174:.03);
  while(right-left>.32&&depthAt(ring(bands.counter,side),left,right+.012)>face-.234)right-=.035;
  const width=right-left;
  const count=width>=.295?Math.ceil(width/.642):0;
  for(let i=0;i<count;i++){
   const x0=left+width*i/count,x1=left+width*(i+1)/count-.008;
   q.rows.push(...column(plan,side,x0,x1,face,!wet&&i===0));
  }
  if(!q.machine&&!q.rows.length)continue;
  if(!q.machine)view.target=[(q.rows[0].box[0]+q.rows[0].box[1])/2,1.08,face];
  // On compact plans a few centimetres of floor can otherwise cost
  // the entire side recess. Keep the larger room as a fallback.
  if(!wet&&recessStudy({...plan,best:{...c,services:{rooms:[q]}}},bay).reason){
   fallback??=q;
   if(end>outside-.17)continue;
   return fallback;
  }
  return q;
 }
 return fallback;
}

// A secondary aisle around the outside of the stove. A body can first
// pass the stove, then turn behind the last tread. Each rail has its own
// landing and follows the depth of the wall at its actual elevation.
function fromAisle(plan,bay){
 const {best:c,bands}=plan,side=c.sign;
 if(!c.stair)return;
 const rect=(...args)=>mirror(side,args),standing=ring(bands.standing,side);
 const [u,,,front]=inward(bay.box,side);
 const apronEnd=Math.max(c.stair[3],c.stove?.box[3]??0)+.38;
 const out=Math.max(u+1.24,...[c.stair,c.stove?.box,c.stove?.clear].filter(Boolean).map(b=>inward(b,side)[1]))+.016;
 const portal=rect(out,out+.58,front,apronEnd);
 const elbow=rect(u+.426,out+.58,front-.574,front);
 if(!fits(bands.standing,portal)||!fits(bands.standing,elbow))return;
 if(c.occupied.some(b=>b!==bay.box&&overlaps(portal,b)))return;
 if(c.items?.some(o=>overlaps(o.box,portal)))return;
 const turn=out+.29,z=front-.287;
 const q=room(plan,bay,side,'aisle',{eye:[side*turn,1.48,z],target:[side*(u+.8),1.06,front-1.16],fov:81});
 q.route=[point(side,turn,apronEnd-.26),point(side,turn,z),point(side,u+.722,z)];
 q.clear=portal;
 // Leave the raised bathroom recess undisturbed. Below it a shallow
 // open shoe rack faces the dressing aisle.
 const left=u+.426,right=out+.048,span=right-left;
 if(span<.74)return;
 const count=Math.ceil(span/.62),pitch=span/count;
 q.blocks.push(rect(u,left,-50,front));
 q.clearArea=size(elbow);
 let stop=front-.574;
 for(let i=0;i<count;i++){
  const l=left+i*pitch,r=l+pitch;
  const back=depthAt(standing,l,r),face=Math.max(front-1.98,back+.49);
  if(face>front-.628)break;
  const rows=column(plan,side,l+.008,r-.008,face,i===0);
  if(!rows.length)break;
  q.rows.push(...rows);q.blocks.push(rect(l,r,-50,face));
  q.clearArea+=pitch*(front-.574-face);
  stop=face;
 }
 if(!q.rows.length)return;
 // The outer end of the elbow is open to the side aisle. Never
 // put a cabinet on its swept exit path.
 const last=inward(q.blocks.at(-1),side)[1];
 const end=Math.min(turn+.268,last+.61);
 if(end-last>.30){
  const face=front-.651;
  const rows=column(plan,side,last+.008,end-.008,face);
  if(rows.length){q.rows.push(...rows);stop=face}
 }
 q.blocks.push(rect(last,50,-50,Math.min(stop,front-.574)));
 // Continue under the bathroom cabinet up to the adjoining rail, but
 // only where a person can stand alongside the entire shoe bench.
 for(const a of [q.rows[0].box[3]+.012,front-1.04]){
  const shoes=rect(u+.016,left-.014,a,front-.016);
  const landing=rect(left,left+.512,a,front-.016);
  if(a>front-.57||!fits(bands.counter,shoes)||reserved(plan,shoes,.04,.855)||
     !fits(bands.standing,landing)||q.rows.some(row=>overlaps(row.box,landing)))continue;
  q.shoes=shoes;
  const length=shoes[3]-shoes[2],bays=q.shoeBays=Math.ceil(length/.94);
  q.shoeLitres=Math.floor((shoes[1]-shoes[0]-.05)*(length-.05-.018*(bays-1))*.64*.55*1000);
  q.coatWall=fits(bands.standing,shoes)&&!reserved(plan,shoes,.855,1.944);
  break;
 }
 return q;
}

export function utilityRooms(plan,bays){
 const c=plan.best,rooms=[];
 if(!c.studio||!c.bath||!c.bathBox||!c.upper)return rooms;
 for(const bay of bays){
  const wet=bay.name==='utility';
  if(wet&&(c.tank||!c.tech))continue;
  const q=wet?fromBath(plan,bay,true):fromAisle(plan,bay)??fromBath(plan,bay,false);
  if(!q)continue;
  q.storageLitres=q.rows.reduce((total,row)=>total+row.litres,q.shoeLitres??0);
  rooms.push(q);
 }
 return rooms;
}
