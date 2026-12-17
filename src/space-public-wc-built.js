import {Group} from './three-runtime.js';
import {clip} from './room-envelope.js';
import {area,cutBox} from './space-contours.js';
import {wcLocal,wcBevelLimit} from './space-wc-lining.js';
import {rotatedStock,fittedSolid} from './space-cut-stock.js';
import {mill} from './space-sauna-mill.js';
import {props} from './site-props.js';

// Coordinates are the same as those of the pocket door. The side facing
// the house is either the back (0) or an end (-1/+1) beside the entrance.
const paper=0xe5d5ba,bronze=0xad8256,shadow=0x453526;
const normal=(plane,offset=0)=>plane.map((v,i)=>i===3?v+offset:v);
const invert=(plane,offset=0)=>normal(plane,offset).map(v=>-v);
function bounds(q,reach){
 const w=q.w/2,d=q.d/2,s=q.side;
 return [s<0?-reach:-w,s>0?reach:w,s?-d:-reach,d];
}
function cornerCut(q){
 if(!q.bevel)return null;
 const h=wcBevelLimit(q.bevel,0);
 return [h-wcBevelLimit(q.bevel,1),0,1,h];
}
function cover(plan,q,extent,bevel){
 const [l,r,a,b]=extent,s=q.side;
 // Pitch up towards the wall. Keep the high end under real glazing
 // rather than extending a cupboard up over the clerestory.
 const above=[];
 for(const tri of plan.shell.triangles){
  if(!tri.virtual&&!plan.glass?.has(tri.key)&&![plan.settings?.supply,plan.settings?.heat].includes(tri.key))continue;
  const local=tri.p.map(([x,y,z])=>{const [u,v]=wcLocal(q,[x,z]);return [u,y,v]});
  let ring=clip(clip(clip(clip(local,0,l,1),0,r,-1),2,a,1),2,b,-1);
  if(bevel)ring=clip(ring.map(([x,y,z])=>[x,y,z,wcBevelLimit(q.bevel,x)-z]),3,0,1);
  if(ring.length>=3)above.push(...ring);
 }
 const run=(x,z)=>s?s*x+q.w/2:b-z;
 const clear=Math.min(...above.map(([,y])=>y));
 const low=Math.max(q.h-.012,Math.min(q.h+.103,clear-.145));
 const slope=Math.max(0,Math.min(s?.36:.52,...above.map(([x,y,z])=>(y-low-.058)/Math.max(.01,run(x,z)))));
 const plane=s?[-s*slope,1,0,low+slope*q.w/2]:[0,1,slope,low+slope*b];
 const at=(x,z)=>plane[3]-plane[0]*x-plane[2]*z;
 const top=Math.max(at(l,a),at(r,a))+.02;
 return {plane,low,top,at};
}

export function washroomFinish(room){
 return room?.best?.pool?
  {wood:0x9d5e40,pale:0xac6c47,grain:0x975638,trim:0x583524,door:0x8e5337}:
  {wood:0xc79563,pale:0xd5a774,grain:0xb88452,trim:0x613f29,door:0xb68457};
}

// The opening is inside the washroom, above the splashback or WC carrier.
// The rear edge of each shelf is cut independently at its own elevation.
function recess(q){
 const s=q.side,A=-q.d/2,L=-q.w/2,R=-L;
 const [l,r]=s?[-.286,.239]:[-.733,.164];
 const face=s?s*R:A;
 const box=(left,right,lo,hi)=>s>0?[lo,hi,left,right]:s<0?[-hi,-lo,left,right]:[left,right,-hi,-lo];
 const point=(u,depth)=>s?[face+s*depth,u]:[u,face-depth];
 return {l,r,start:1.229,end:1.858,box,point,offset:s?R:-A};
}

function contents(kit,q,room,slot){
 const {point,l,r}=slot;
 const position=(u,d)=>point(u,d-.064);
 const width=r-l;
 // Test the whole object and its shelf against the envelope, including
 // the angled front by the jamb. A narrow taper may only hold a bottle.
 const fits=(u,d,w,y,h)=>{
  const ring=room.bands.profile.clear(y,y+h).map(p=>wcLocal(q,p));
  const box=slot.box(u-w/2,u+w/2,slot.offset-.055,slot.offset+d-.064);
  return area(cutBox(ring,box))>w*(d-.009)-1e-6&&
   [u-w/2,u+w/2].every(v=>{
    const [x,z]=position(v,d);
    return z<wcBevelLimit(q.bevel,x)-.018;
   });
 };
 const center=(l+r)/2;
 for(const u of [center,center-width*.18,center+width*.18]){
  if(!fits(u,.211,.292,1.23,.206))continue;
  for(let i=0;i<3;i++){
   const [x,z]=position(u,.113+i*.003);
   kit.part('stock',i!==1?0xd4cab0:0x818e81,x,1.274+i*.061,z,.277-i*.006,.06,.182,0,q.side?Math.PI/2:0,0);
  }
  break;
 }
 for(let i=0;i<4;i++){
  const u=l+.083+i*.091,h=[.149,.199,.118,.15][i];
  if(!fits(u,.114,.071,1.552,h+.03))continue;
  const [x,z]=position(u,.068);
  kit.part('barrel',[0x956335,0x405754,0xd3c6ac,0x6f744e][i],x,1.555+h/2,z,.03,h,.03);
  kit.part('barrel',bronze,x,1.563+h,z,.019,.016,.019,0,0,0,'metal');
 }
}

// Cut fitted parts in the cabinet axes about the dome origin, then bring
// them back into the door frame. Each piece stays a separate Sculta blank.
export function builtWashroom(room,q,root,lid,detailed){
 if(!room?.shell?.triangles?.length||!q.serviceShape?.length)return;
 const side=q.side,W=q.w/2,D=q.d/2,H=q.h-.059;
 const wood=washroomFinish(room),bevel=cornerCut(q);
 const reach=2+Math.max(...room.shell.floor.map(p=>Math.hypot(...wcLocal(q,p))));
 const extent=bounds(q,reach),[l,r,a,b]=extent;
 const axis=rotatedStock(room,q.yaw);
 const x0=q.x*q.u-q.z*q.v,z0=q.x*q.v+q.z*q.u;
 const hood=cover(room,q,extent,bevel),planes=bevel?[bevel]:[];
 const top=normal(hood.plane,-.034);
 const sideMill=mill('WC · боковины по обшивке','WOOD'),upper=mill('WC · скат и фриз','WOOD');
 const body=mill('WC · полки и короб','WOOD');
 const casing=new Group();casing.name='Санузел · пристенный шкаф';
 root.add(casing);
 const hardware=props('Ниша · бельё и флаконы');
 const cut=(kit,[u,v,i,j],lo,hi,color,cuts=[])=>{
  const g=fittedSolid(axis,[x0+u,x0+v,z0+i,z0+j],lo,hi,{x:x0,z:z0,planes:[...planes,...cuts]});
  if(g.attributes.position.count)kit.fitted(g,color);
  g.dispose();
 };
 const recessBox=recess(q),{l:left,r:right,start,end,box,offset}=recessBox;
 const trim=side?side<0?1:2:0;
 const beyond=box(side?-D:-W,side?D:W,offset,reach);
 // Keep the side surface intact up to the lining even when the footprint
 // changes between courses. The sides meet the pitched lid with a mitre.
 const far=side?D:W,wall=.036;
 for(const sign of [-1,1]){
  const near=sign<0?-far:far-wall;
  const edge=box(near,near+wall,offset,reach);
  const angled=bevel&&sign===1;
  if(angled){
   const thickness=wall*Math.hypot(bevel[0],1);
   const inner=invert(bevel,-thickness);
   cut(sideMill,beyond,.007,H,wood.wood,[inner]);
   cut(upper,beyond,H,hood.top,wood.wood,[inner,top]);
  }else{
   cut(sideMill,edge,.007,H,wood.wood);
   cut(upper,edge,H,hood.top,wood.wood,[top]);
  }
 }
 // The entire upper volume is hollow. The underside is the ceiling in
 // first person. Removing the roof in plan also reveals the shelving.
 cut(upper,extent,H,hood.top,wood.pale,[hood.plane,invert(top)]);
 const topFaces=[
  [-W,W,D-wall,D],
  ...side?[[-W,W,-D,-D+wall]]:[],
  ...side===-1?[]:[[W-wall,W,side?-D+wall:-D,D-wall]],
  ...side===1?[]:[[-W,-W+wall,side?-D+wall:-D,D-wall]]
 ];
 for(const boundary of topFaces)cut(upper,boundary,H,hood.top,wood.wood,[top]);
 // Avoid overlap with the angled end of a cheek where the entry frame
 // takes a bite out of the cabinet. No full square back is used.
 const clipped=bevel?[normal(bevel,-wall*Math.hypot(bevel[0],1))]:[];
 const inside=box(-far+wall,far-wall,offset,reach);
 for(const [low,high,tint] of [[.014,.042,wood.trim],[start,start+.019,wood.pale],
  [1.525,1.552,wood.pale],[end-.022,end,wood.pale],[H-.021,H,wood.wood]]){
  cut(body,inside,low,high,tint,clipped);
 }
 for(const u of [left-.016,right])cut(body,box(u,u+.016,offset,reach),start+.019,1.525,wood.wood,clipped);
 for(const u of [left-.016,right])cut(body,box(u,u+.016,offset,reach),1.552,end-.022,wood.wood,clipped);
 // Return the shelf noses to the inside face of the room.
 for(const h of [start,1.525,end-.022])cut(body,box(left,right,offset-.065,offset),h,
  h+(h===start?.019:h===1.525?.027:.022),wood.pale);
 // Access is from the room through the lower flush service panel.
 const backDepth=offset-.065;
 const plate=box(left+.025,right-.025,backDepth-.009,backDepth);
 cut(body,plate,1.085,1.209,wood.trim);
 cut(body,box(left+.029,right-.029,backDepth-.012,backDepth-.009),1.089,1.205,wood.pale);
 const centre=(left+right)/2;
 cut(body,box(centre-.067,centre+.067,backDepth-.016,backDepth-.012),1.171,1.182,shadow);
 if(detailed)contents(hardware,q,room,recessBox);
 sideMill.build(casing);body.build(casing);upper.build(lid);
 if(detailed)casing.add(hardware.build());
 return {trim,left,right,start,end,hood,wood};
}
