import {Group,PointLight} from './three-runtime.js';
import {builtWashroom,washroomFinish} from './space-public-wc-built.js';
import {poolTowels} from './space-pool-towels-model.js';
import {props} from './site-props.js';
import {facePlate,ash,ink,paper,light} from './space-capsule.js';

const bronze=0xb48c5e,oak=0xab7b51,green=0x456964,cream=0xf2eee3;
const pi=Math.PI;

function basin(root,[l,r,a,b]){
 const x=(l+r)/2,z=(a+b)/2,w=r-l,d=b-a;
 const kit=props('Раковина · тумба и смеситель');
 const box=(...args)=>kit.part('stock',...args);
 box(green,x,.539,z-.014,w-.028,.37,d-.028);
 box(ash,x,.537,b-.02,w-.054,.319,.025);
 box(ink,x,.663,b-.005,.24,.011,.01,0,0,0,'metal');
 // Leave the bowl open above a recessed floor and a visible drain.
 const horizontal=(name,color,y,depth,rim=0)=>{
  const sheet=facePlate(root,name,color,x,y,z,w,d,.065,depth,rim);
  sheet.rotation.x=-pi/2;
 };
 horizontal('Дно раковины',paper,.739,.03);
 horizontal('Раковина',cream,.795,.082,.025);
 kit.part('barrel',ink,x,.756,z,.018,.004,.018,0,0,0,'metal');
 box(bronze,x,.965,a+.076,.025,.024,.153,0,0,0,'metal');
 box(bronze,x,.944,a+.141,.024,.037,.024,0,0,0,'metal');
 box(bronze,x+.145,.957,a+.026,.025,.023,.052,0,0,0,'metal');
 facePlate(root,'Окантовка зеркала',bronze,x,1.421,a+.012,w-.046,.65,.16,.024);
 const mirror=facePlate(root,'Зеркало у раковины',0xa3bcba,x,1.421,a+.026,w-.078,.618,.14,.006);
 mirror.material.metalness=.53;mirror.material.roughness=.24;
 box(ink,x,1.819,a+.056,w,.032,.112);
 box(light,x,1.798,a+.065,w-.053,.01,.071,0,0,0,'glow');
 const flow=props('Струя смесителя');
 flow.part('barrel',0xc0e9f4,x,.839,a+.141,.0047,.171,.0047);
 const stream=flow.build();
 stream.visible=false;
 for(const mesh of stream.children){
  mesh.material.transparent=true;mesh.material.opacity=.78;mesh.material.roughness=.14;
  mesh.castShadow=false;mesh.userData.finish='WASH';
 }
 root.add(kit.build(),stream);
}

function marker(kit,x,z){
 kit.part('stock',ink,x,1.52,z-.005,.265,.174,.01);
 const stroke=(a,b,c,d)=>kit.part('stem',paper,x+(a+c)/2,1.52+(b+d)/2,z+.0005,
  .012,Math.hypot(c-a,d-b)+.006,.002,0,0,-Math.atan2(c-a,d-b));
 const path=points=>points.slice(1).forEach((p,i)=>stroke(...points[i],...p));
 path([[-.097,.043],[-.077,-.043],[-.05,.014],[-.023,-.043],[-.003,.043]]);
 path([[.093,.043],[.043,.043],[.024,.024],[.024,-.024],[.043,-.043],[.093,-.043]]);
}

// Flush with the backing, including the floor edge under the sliding leaf.
// Both grids meet at the back wall. One draw call for floor and splashback.
function lining(root,walls,floor,base){
 const stone=props('Керамика · пол и стена');
 const [L,R,A,B]=floor,back=walls[0][3];
 const width=(R-L)/6,depth=(B-A)/4;
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
  const x=L+(i+.5)*width;
  stone.part('stem',(i+j)%3?0xb7b9b3:0xb3b4af,x,base-.002,A+(j+.5)*depth,width-.003,.004,depth-.003);
  const a=walls[1][1],w=(walls[2][0]-a)/6;
  stone.part('stem',(i*2+j)%5?0xe2dacc:0xd9d3c7,a+(i+.5)*w,base+(j+.5)*.3,back-.0025,w-.003,.297,.005);
 }
 const tiled=stone.build();
 for(const mesh of tiled.children)mesh.userData.finish='STONE';
 root.add(tiled);
}

// The zoned Sculta assembly and the detailed room share a pocket wall,
// header and leaf. Only the detailed version needs ceramic and hardware.
export function publicWCModel(q,wallWC,room){
 const root=new Group(),{walls,base,head,leaf,travel,pan}=q.local;
 root.name='Гостевой санузел';
 root.position.set(q.x,0,q.z);root.rotation.y=q.yaw;
 root.userData={purpose:'wc',kind:'public-wc',open:0,travel};
 const kit=props('Санузел · перегородки'),roof=props('Свет над умывальником'),door=props('Дверь санузла');
 const sheet=(target,[l,r,a,b],lo,hi,color)=>target.part('stem',color,(l+r)/2,(lo+hi)/2,
  (a+b)/2,r-l,hi-lo,b-a);
 const ceiling=q.h-.059,L=-q.w/2,R=-L,B=q.d/2;
 const [,start,front]=walls[3],[end]=walls[4],[left,right,inner,outer]=leaf;
 const floor=[L,R,-B,B];
 const cap=new Group();cap.name='Потолок санузла';
 const built=builtWashroom(room,q,root,cap,!!wallWC);
 const finish=built?.wood??washroomFinish(room);
 sheet(kit,floor,0,wallWC?base-.004:base,0x939590);
 if(!built)sheet(roof,floor,ceiling,q.h,oak);
 const panel=(i,box,lo,hi,tint)=>{
  if(built?.trim!==i){sheet(kit,box,lo,hi,tint);return}
  const {start,end,left,right}=built;
  // Cut the actual cupboard opening out of the wall on both sides.
  if(lo<start)sheet(kit,box,lo,Math.min(start,hi),tint);
  if(hi>end)sheet(kit,box,Math.max(end,lo),hi,tint);
  if(hi<=start||lo>=end)return;
  const [l,r,a,b]=box;
  for(const piece of i===0?[[l,left,a,b],[right,r,a,b]]:[[l,r,a,left],[l,r,right,b]])
   sheet(kit,piece,Math.max(lo,start),Math.min(hi,end),tint);
 };
 const [l,r,back,face]=walls[0];
 if(wallWC){
  panel(0,[l,r,back,face-.005],base,ceiling,q.side?finish.wood:0xb6ab99);
  panel(0,[l,r,face-.005,face],base+1.2,ceiling,0xdac6a7);
  for(const [a,b] of walls.slice(1,3))sheet(kit,[a,b,face-.005,face],base,base+1.2,0xdac6a7);
  lining(root,walls,floor,base);
 }else panel(0,walls[0],base,ceiling,finish.wood);
 for(const i of [1,2]){
  const [a,b,c,d]=walls[i],sign=i===1?-1:1;
  if(!wallWC||built?.trim===i){panel(i,walls[i],base,ceiling,finish.wood);continue}
  // Vertical grain and a small set-back plinth continue around the ends.
  const inside=sign<0?[a+.012,b,c,d]:[a,b-.012,c,d];
  sheet(kit,inside,base,ceiling,finish.wood);
  const x=sign<0?a:b-.012,n=Math.ceil((d-c)/.089),step=(d-c)/n;
  sheet(kit,[x,x+.012,c,d],base,.082,finish.trim);
  for(let j=0;j<n;j++)sheet(kit,[x,x+.012,c+j*step+.001,c+(j+1)*step-.001],.082,ceiling,
   j%5===1?finish.grain:finish.wood);
 }
 sheet(kit,[L,R,front,B],head,ceiling,finish.trim);
 // Two skins and closed ends around the sliding panel, with no slab
 // buried in its travel and no hinge swing in the aisle.
 for(const [l,r] of walls.slice(3)){
  sheet(kit,[l,r,front,inner-.006],base,head,paper);
  sheet(kit,[l,r,outer+.006,B-.012],base,head,finish.trim);
  const n=Math.ceil((r-l)/.077),step=(r-l)/n;
  for(let i=0;i<n;i++)sheet(kit,[l+i*step+.001,l+(i+1)*step-.001,B-.012,B-.002],base,head,i%5===1?finish.grain:finish.wood);
 }
 for(const [l,r] of [[L,L+.024],[end+.024,R]])sheet(kit,[l,r,inner-.006,outer+.006],base,head,ink);
 // A flush pocket leaf reads as part of the continuous timber front.
 sheet(door,[left,right,inner,outer-.006],base+.008,head-.008,finish.door);
 const pitch=(right-left)/11;
 for(let k=0;k<11;k++)sheet(door,[left+k*pitch+.001,left+(k+1)*pitch-.001,outer-.006,outer],
  base+.008,head-.008,k%4===2?finish.wood:finish.door);
 for(const [a,b] of [[inner-.003,inner],[outer,outer+.003]]){
  sheet(door,[right-.131,right-.076,a,b],.923,1.131,bronze);
  sheet(door,[right-.119,right-.088,a-.001,b+.001],.949,1.105,ink);
 }
 marker(kit,(L+start)/2,B-.0015);
 if(wallWC){
  wallWC(root,1,pan[0],(pan[2]+pan[3])/2,true,!built);
  basin(root,q.local.basin);
  // Keep the light parallel to the scribed underside instead of leaving
  // a fitting floating below a sloping ceiling.
  const y=built?built.hood.at(0,0)-.034:ceiling;
  const [a,,c]=built?.hood.plane??[0,1,0];
  const rx=Math.atan(c),rz=-Math.atan(a);
  roof.part('barrel',light,0,y-.014,0,.104,.018,.104,rx,0,rz,'glow');
  const lamp=new PointLight(0xffe6c6,1.26,2.1,1.6);
  lamp.position.set(0,y-.128,0);roof.part('barrel',bronze,0,y-.006,0,.115,.01,.115,rx,0,rz);
  root.add(lamp);
 }else{
  sheet(kit,pan,.185,.452,cream);
  sheet(kit,q.local.basin,.353,.836,cream);
 }
 cap.add(roof.build());
 root.add(kit.build(),door.build(),cap);
 if(q.towels)root.add(poolTowels(q));
 return root;
}

export function setPublicWC(group,open,cut=false){
 group.getObjectByName('Потолок санузла').visible=!cut;
 group.getObjectByName('Дверь санузла').position.x=open*group.userData.travel;
 group.userData.open=open;
}
