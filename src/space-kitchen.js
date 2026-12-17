import * as T from 'three';
import {props} from './site-props.js';
import {capsule,galleyReveal} from './space-capsule.js';
import {component} from './model-details.js';
import {fittedSolid} from './space-model.js';
import {counterTop,mirror} from './space-zones.js';
import {counterRun,cheek,bottomFridge} from './space-counter-run.js';

const walnut=[0x72472e,0x68422b,0x754c32,0x70472e,0x67412a,0x704833];
const dark=0x39251c,oak=0xd0a47c,stone=0x2a2929,iron=0x242528,nickel=0xbcb2a2,brass=0xb79262,cream=0xe6d4ba;
const halfTurn=Math.PI/2;

// Dimensions are in metres. Work in a right-handed frame facing the aisle.
// Mirror centres and angles, never the Sculta solids or their normals.
function joinery(root,sign){
 const wood=props('Орех и берёзовая фанера'),hard=props('Камень и керамика');
 function part(batch,shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,finish){
  batch.part(shape,color,sign*x,y,z,w,h,d,rx,sign*ry,sign*rz,finish);
 }
 const board=(...a)=>part(wood,'stem',...a);
 const edge=(...a)=>part(wood,'stock',...a);
 const slab=(...a)=>part(hard,'stem',...a);
 const steel=(color,x,y,z,w,h,d,rx,ry,rz)=>edge(color,x,y,z,w,h,d,rx,ry,rz,'metal');
 const tube=(color,x,y,z,r,h,rx=0,rz=0)=>part(wood,'barrel',color,x,y,z,r,h,r,rx,0,rz,'metal');
 const pot=(color,x,y,z,r,h)=>part(hard,'barrel',color,x,y,z,r,h,r);
 const at=(x,z,yaw,build)=>wood.at(sign*x,0,z,sign*yaw,()=>hard.at(sign*x,0,z,sign*yaw,build));
 function finish(){
  const pottery=hard.build();
  for(const mesh of pottery.children)mesh.userData.finish='STONE';
  root.add(wood.build(),pottery);
 }
 return {board,edge,slab,steel,tube,pot,at,finish};
}

function panels(l,r,start=l){
 const doors=[];
 if(start>l)doors.push({x:(l+start)/2,w:start-l,color:walnut[1]});
 const n=Math.max(1,Math.round((r-start)/.45)),w=(r-start)/n;
 for(let i=0;i<n;i++)doors.push({x:start+w*(i+.5),w,color:walnut[i%walnut.length]});
 return doors;
}

// Keep the grain breaks aligned on all three bands of the closed wall.
// The appliance has its own 600 mm door, no duplicate decorative panel.
function frontages(l,r,start,cold){
 if(!cold)return panels(l,r,start);
 const left=panels(l,cold[0],start);
 const right=panels(cold[1],r);
 return [...left,{x:(cold[0]+cold[1])/2,w:.6,cold:true},...right]
  .map((p,i)=>({...p,color:walnut[i%walnut.length]}));
}

// The lower carcass is open under the bowl. Push fronts hide the nose of
// the stone and keep a continuous face when the tambour is down.
function base({board},l,r,depth,doors){
 const cold=doors?.find(p=>p.cold);
 if(cold){
  base({board},l,cold.x-.3,depth,doors.filter(p=>p.x<cold.x));
  base({board},cold.x+.3,r,depth,doors.filter(p=>p.x>cold.x));
  return;
 }
 const w=r-l,x=(l+r)/2;
 board(0x59483c,x,.044,depth/2,w-.023,.088,depth-.105);
 board(dark,x,.397,depth/2-.022,w,.636,depth-.044);
 for(const side of [l+.009,r-.009])board(walnut[0],side,.472,depth/2-.02,.018,.79,depth-.04);
 board(dark,x,.79,.016,w-.036,.154,.032);
 board(dark,x,.79,depth-.057,w-.036,.154,.024);
 const top=doors ? .897 : .865;
 board(dark,x,.471,depth-.034,w,.788,.023);
 for(const p of doors??panels(l,r))board(p.color,p.x,(top+.082)/2,depth-.012,p.w-.0035,top-.082,.02);
}

const fridgeDoors=new WeakMap();
function coldModule(root,slot,s,color){
 const [l,r,z]=slot.box;
 const {part,build}=props('Холодильник под столешницей');
 const panel=(...args)=>part('stem',...args);
 const enamel=0xe7e5df,aluminium=0x9ca6a3;
 panel(iron,0,.041,.294,.588,.082,.515);
 for(let i=0;i<15;i++)panel(0x5d5b54,(i-7)*.036,.042,.555,.008,.057,.006);
 for(const side of [-1,1])panel(enamel,side*.271,.471,.285,.05,.79,.52);
 panel(enamel,0,.471,.055,.492,.79,.058);
 for(const h of [.099,.843])panel(enamel,0,h,.315,.492,.046,.462);
 for(const h of [.303,.494,.664]){
  panel(0xc3cfcc,0,h,.25,.486,.009,.328);
  panel(aluminium,0,h,.414,.487,.014,.006);
  for(const side of [-1,1])panel(aluminium,side*.239,h-.012,.258,.014,.014,.314);
 }
 panel(0xb6c4bd,0,.205,.251,.467,.151,.323);
 panel(0x778481,0,.264,.415,.356,.013,.008);
 panel(0xfff1cd,0,.813,.317,.302,.008,.039,0,0,0,'glow');
 for(let i=0;i<4;i++){
  const u=(i-1.5)*.11,h=i%2?.129:.148;
  part('barrel',i%2?0xa57e4e:0x728566,u,.308+h/2,.32,.045,h,.045);
  part('barrel',0xc7bd9e,u,.315+h,.32,.046,.014,.046);
  panel(enamel,u,.38,.365,.042,.034,.002);
 }
 for(let i=0;i<2;i++){
  part('stock',i?0xe1cfad:0xc2b599,.102,.533+i*.067,.269,.216,.063,.197);
  panel(0x808672,.102,.563+i*.067,.269,.219,.009,.204);
 }
 const casework=build();
 casework.position.set((l+r)/2,0,z);
 for(const mesh of casework.children)mesh.userData.finish='METAL';
 const drawer=props('Холодильник · фасад на петле');
 const board=(c,x,y,d,w,h,D)=>drawer.part('stem',c,s*x,y,d,w,h,D);
 board(color,.29825,.4895,-.01,.5965,.815,.02);
 board(iron,.29825,.474,-.023,.565,.776,.006);
 board(enamel,.29825,.474,-.036,.546,.758,.02);
 for(const y of [.172,.557]){
  board(aluminium,.29825,y,-.085,.443,.01,.078);
  board(0xcdd4d0,.29825,y+.033,-.124,.443,.063,.008);
  for(const i of [-1,1])board(enamel,.29825+i*.218,y+.033,-.085,.008,.063,.078);
 }
 const hinge=drawer.build();
 hinge.position.set((l+r)/2-s*.29825,0,z+.598);
 root.add(casework,hinge);
 fridgeDoors.set(root,{hinge,s});
 root.userData.fridgeOpen=0;
}

export function openFridge(group,amount=0){
 const door=fridgeDoors.get(group);
 if(!door)return;
 const t=T.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1);
 group.userData.fridgeOpen=t;
 door.hinge.rotation.y=-door.s*halfTurn*t;
}

// The four adjoining stone pieces leave a through opening. A stainless
// basin, sloped-neck tap and strainer sit in this opening at full scale.
function worktop({slab,steel,tube},l,r,sink,bowl){
 const a=sink-bowl/2,b=sink+bowl/2;
 const piece=(u,v,p,q)=>slab(stone,(u+v)/2,counterTop-.016,(p+q)/2,v-u,.032,q-p);
 piece(l,a,0,.578);piece(b,r,0,.578);piece(a,b,0,.148);piece(a,b,.508,.578);
 for(const x of [a+.005,b-.005])steel(0x877e71,x,.818,.328,.01,.164,.36);
 for(const z of [.153,.503])steel(0x827d72,sink,.818,z,bowl-.02,.164,.01);
 slab(0x72685a,sink,.736,.328,bowl,.012,.36);
 tube(iron,sink,.744,.328,.039,.004);
 tube(nickel,sink,.747,.328,.031,.003);
 for(let i=0;i<8;i++){
  const t=i*Math.PI/4;
  tube(iron,sink+.02*Math.cos(t),.749,.328+.02*Math.sin(t),.003,.002);
 }
 const arc=.121;
 tube(nickel,sink,.911,.086,.036,.022);
 tube(nickel,sink,1.076,.086,.014,.311);
 for(let i=0;i<16;i++){
  const t=Math.PI*(i+.5)/16;
  tube(nickel,sink,1.231+arc*Math.sin(t),.207-arc*Math.cos(t),.013,.028,t);
 }
 tube(nickel,sink,1.212,.328,.017,.041);
 tube(iron,sink,1.191,.328,.013,.003);
 tube(nickel,sink+.034,.962,.086,.018,.068,0,halfTurn);
 tube(nickel,sink+.067,.998,.086,.007,.096,-.18);
}

function cooker({steel,tube,board},x,width){
 steel(0x181b1e,x,.906,.323,width,.012,.469);
 for(const dx of width<.5?[0]:[-.139,.139]){
  for(const [z,r] of [[.217,dx>0?.098:.084],[.417,dx>0?.076:.098]]){
   tube(0x92908b,x+dx,.913,z,r,.003);
   tube(0x1e2022,x+dx,.915,z,r-.002,.002);
  }
 }
 for(let i=-2;i<=2;i++)steel(i===2?0xa64c33:nickel,x+.033*i,.913,.534,.016,.002,.004);
 // Flush extractor and washable filter tucked into the upper cabinet.
 steel(0x655e54,x,1.654,.194,width,.022,.28);
 for(let i=0;i<12;i++)board(iron,x,1.642,.094+i*.017,width-.077,.003,.008);
 for(const dx of [-1,1])tube(nickel,x+dx*(width/2-.028),1.641,.30,.011,.005);
}

function uppers({board,steel},l,r){
 const w=r-l,x=(l+r)/2;
 board(oak,x,1.282,.011,w,.764,.022);
 board(dark,x,1.771,.147,w,.214,.294);
 board(0x96663f,x,1.669,.158,w,.018,.316);
 const n=Math.max(2,Math.round(w/.47)),pitch=w/n;
 for(let i=0;i<n;i++){
  const u=l+pitch*(i+.5);
  board(walnut[(n-i)%walnut.length],u,1.771,.305,pitch-.003,.208,.022);
  steel(0x533822,u,1.663,.302,.109,.009,.014);
 }
 board(0xffdaac,x,1.653,.04,w-.046,.012,.014,0,0,0,'glow');
}

function shelf({board,steel,edge,pot},l,r){
 const w=r-l,x=(l+r)/2;
 board(0xb8845e,x,1.401,.115,w,.022,.186);
 for(const u of [l+.06,r-.06])steel(brass,u,1.37,.056,.018,.044,.068);
 for(let i=0;i<3;i++){
  const u=r-.067-i*.108,h=.109+.019*(i%2);
  pot([0xbb8b59,0xc79962,0xa1714b][i],u,1.412+h/2,.112,.041,h);
  pot(0x63422d,u,1.419+h,.112,.043,.014);
  const tagY=1.462+(i===1?.01:0),tilt=[-.056,.032,.087][i];
  board(cream,u,tagY,.153,.048,.025,.003,0,0,tilt);
  board([0x815e41,0x697453,0x963c1c][i],u-.012,tagY,.1549,.008,.015,.0007,0,0,tilt);
  for(const a of [-1,1])board(dark,u+.006,tagY+.003*a,.1549,a<0?.012:.018,.0014,.0007,0,0,tilt);
 }
 const count=Math.min(4,Math.floor((w-.33)/.185));
 for(let i=0;i<count;i++){
  const u=l+(i+.5)*(w-.33)/count;
  if(i===1){
   for(let j=0;j<4;j++)pot(j%2?0xbfaf96:cream,u,1.42+j*.014,.117,.078,.016);
  }else if(i>2){
   for(let j=0;j<3;j++){
    const h=.132+.019*((i+j)%3);
    board([0x6a705b,0x984f2b,0xe1bf8d][j],u+(j-1)*.044,1.412+h/2,.115,.041,h,.136);
    board(cream,u+(j-1)*.044,1.46,.184,.023,.009,.002);
   }
  }else{
   const color=i?0x718078:cream;
   pot(color,u,1.465,.116,.052,.106);
   pot(0x584739,u,1.518,.116,.044,.003);
   for(const y of [1.441,1.498])edge(color,u+.066,y,.116,.04,.01,.011);
   edge(color,u+.084,1.47,.116,.011,.063,.011);
  }
 }
}

// Rail-mounted boards and utensil crock leave the whole preparation run
// free at counter height. Neither can foul the sliding front.
function utensils({edge,pot,tube,steel},left,right){
 const available=right-left;
 if(available<.18)return;
 steel(brass,(left+right)/2,1.32,.04,available,.014,.026);
 for(let i=0;i<(available>.37?2:1);i++){
  const x=left+.09+i*.106,z=.062+i*.036,h=.212+i*.042;
  edge(i?0xd4a472:0xb07c4d,x,1.263-h/2,z,.17,h,.029);
  edge(i?0xd4a472:0xb07c4d,x,1.299,z,.045,.093,.027);
  tube(brass,x,1.32,(z+.046)/2,.007,z+.002,halfTurn);
 }
 if(available<.34)return;
 const x=right-.073;
 steel(brass,x,1.153,.063,.034,.035,.082);
 pot(cream,x,1.126,.123,.068,.155);
 pot(0x5c4733,x,1.204,.123,.061,.003);
 for(let i=-1;i<=1;i++){
  edge(0xa67246,x+i*.031,1.246,.123+i*.015,.014,.168,.014,0,0,-i*.25);
  edge(i===1?0x925935:0xce975f,x+i*.056,1.343,.123+i*.015,.045,.072,.014,0,0,-i*.25);
 }
}

// The curtain rises, turns through a quarter circle and doubles back at
// the rear of the overhead cassette. No leaf sweeps into the passage.
const curtains=new WeakMap();
const bend=.057,top=1.878,front=.596,back=.086,rows=46;
const rise=top-counterTop,pitch=(rise+bend)/rows;
function track(d){
 if(d<rise)return [counterTop+d,front,0];
 d-=rise;
 if(d<halfTurn*bend){
  const a=d/bend;
  return [top+bend*Math.sin(a),front-bend*(1-Math.cos(a)),-a];
 }
 d-=halfTurn*bend;
 const length=front-bend-back;
 if(d<length)return [top+bend,front-bend-d,-halfTurn];
 d-=length;
 if(d<Math.PI*bend){
  const a=d/bend;
  return [top+2*bend-bend*Math.cos(a),back-bend*Math.sin(a),a-halfTurn];
 }
 return [top+3*bend,back+d-Math.PI*bend,halfTurn];
}

function frame({board},l,r,doors){
 const x=(l+r)/2,w=r-l;
 // Full-depth cheeks block views from the sofa and the adjoining doorway.
 for(const [side,s] of [[l,1],[r,-1]]){
  board(walnut[1],side+s*cheek/2,1.086,.299,cheek,2.018,.598);
  board(dark,side+s*(cheek+.004),1.389,.581,.008,.978,.015);
 }
 board(dark,x,1.888,.267,w-2*cheek,.021,.534);
 board(dark,x,1.897,.553,w-2*cheek,.039,.037);
 board(dark,x,1.986,.01,w-2*cheek,.212,.02);
 board(dark,x,2.086,.3,w-2*cheek,.018,.56);
 board(dark,x,2.006,.584,w-2*cheek,.178,.006);
 for(const p of doors)board(p.color,p.x,2.006,.593,p.w-.0035,.176,.01);
}

function tambour(root,doors,l,r,s,z,offset){
 const slats=new T.InstancedMesh(component('stock',1,pitch-.00065,.004,.00032),
  new T.MeshStandardMaterial({roughness:.63}),rows*doors.length);
 slats.name='Шпон · подъёмные ламели';
 slats.instanceMatrix.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<slats.count;i++)slats.setColorAt(i,new T.Color(doors[i%doors.length].color));
 const x=s*(l+r)/2;
 slats.boundingBox=new T.Box3(new T.Vector3(x-(r-l)/2,.894,z),new T.Vector3(x+(r-l)/2,2.075,z+.60));
 slats.boundingSphere=slats.boundingBox.getBoundingSphere(new T.Sphere());
 // Flexible opaque backing closes the hairline joints. Only the free
 // vertical run is exposed below the cassette.
 const backing=new T.Mesh(component('stem',r-l-2*cheek,1,.002),new T.MeshStandardMaterial({color:offset?0x9c704a:dark}));
 backing.name='Полотно за шпоном';
 backing.position.set(x,0,z+.590-offset);
 for(const mesh of [slats,backing]){
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 curtains.set(root,{doors,slats,backing,s,z,offset});
 openKitchen(root,0);
}

export function openKitchen(group,amount=0){
 const curtain=curtains.get(group);
 if(!curtain)return;
 const {doors,slats,backing,s,z,offset}=curtain;
 const u=group.userData.open=T.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1);
 const travel=(rise+.095)*u;
 const matrix=new T.Matrix4();
 for(let i=0;i<rows;i++){
  const [y,d,a]=track(travel+(i+.5)*pitch);
  for(let j=0;j<doors.length;j++){
   const p=doors[j];
   matrix.makeRotationX(a).scale({x:p.w-.0035,y:1,z:1}).setPosition(s*p.x,y,z+d-offset*Math.min(1,Math.max(0,(d-.36)/.2)));
   slats.setMatrixAt(i*doors.length+j,matrix);
  }
 }
 slats.instanceMatrix.needsUpdate=true;
 backing.scale.y=Math.max(.001,rise+.003-travel);
 backing.position.y=top-backing.scale.y/2;
}

export function spaceKitchen(plan){
 const c=plan.best,{sign:s,z}=c;
 const root=new T.Group(),kit=joinery(root,s);
 root.name='Кухня · орех и камень';
 const {l,r,start,bowl,plate,sink,hob,prep}=counterRun(c);
 const wing=c.wing&&mirror(s,c.wing);
 const fridge=root.userData.fridge=bottomFridge(c);
 const doors=frontages(l+cheek,r-cheek,start+cheek,fridge&&mirror(s,fridge.box));
 const modern=capsule(plan);
 if(modern)for(const [i,p] of doors.entries())p.color=[0xdedacc,0xe3decf,0xe8e4d7][i%3];
 if(fridge)coldModule(root,fridge,s,doors.find(p=>p.cold).color);
 const hobEnd=hob+plate/2;
 kit.at(0,z,0,()=>{
  frame(kit,l,r,doors);
  base(kit,l+cheek,r-cheek,.6,doors);
  worktop(kit,l+cheek,r-cheek,sink,bowl);
  uppers(kit,l+cheek,r-cheek);
  cooker(kit,hob,plate);
  // Keep the shelf grouped with the sink even on a four-metre run.
  // The portion above the cooktop is reserved for the extractor.
  const shelfLeft=Math.max(hobEnd+.035,sink-1.6);
  shelf(kit,shelfLeft,Math.min(r-.05,Math.max(shelfLeft+.78,sink-.16)));
  utensils(kit,Math.max(hobEnd+.018,sink-.92),sink-bowl/2-.017);
 });
 // An inside corner turns towards the cook. A peninsula continues round
 // the back of the wet room, with the fronts facing the second aisle.
 if(wing){
  const [u,v,a,b]=wing;
  kit.at(c.returning?v:u,c.returning?a:b,c.returning?-halfTurn:halfTurn,()=>{
   base(kit,0,b-a,v-u);
   kit.slab(stone,(b-a)/2,.884,(v-u)/2,b-a,.032,v-u);
  });
 }
 // Only the scribed end panels and stone reach beyond the guaranteed
 // rectangular run. They follow all changes in slope down to the floor.
 for(const [box,startX] of [[c.kitchenBox,l],[c.wingBox,wing?.[0]]]){
  if(!box)continue;
  const [end,,a,b]=mirror(s,box);
  if(end>=startX-1e-6)continue;
  for(const [lo,hi,color,finish] of [[0,.868,walnut[1],'WOOD'],[.868,counterTop,stone,'STONE']]){
   const g=fittedSolid(plan,mirror(s,[end,startX,a,b]),lo,hi);
   if(!g.attributes.position.count){g.dispose();continue}
   const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.65,side:T.DoubleSide}));
   mesh.castShadow=mesh.receiveShadow=true;
   mesh.name='Примыкание к обшивке';mesh.userData.finish=finish;
   root.add(mesh);
  }
 }
 kit.finish();
 const slats=modern?doors.map((p,i)=>({...p,color:[0xd6ac75,0xd4a775,0xdfb57b][i%3]})):doors;
 tambour(root,slats,l,r,s,z,modern?.024:0);
 if(modern)galleyReveal(root,l,r,s,z);
 root.userData.prep=prep;
 root.userData.lamp=[s*(l+r)/2,1.597,z+.24];
 root.userData.hob=[s*hob,.916,z+.323];
 root.userData.sink=[s*sink,.749,z+.328];
 return root;
}
