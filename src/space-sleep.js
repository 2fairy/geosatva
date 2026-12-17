import * as T from './three-runtime.js';
import {capsule,sleepPanel,capsulePlate,paper,ash,light,ink} from './space-capsule.js';
import {props} from './site-props.js';
import {fittedSolid} from './space-model.js';
import {mid,mirror,deckTop,soffit,mattress,overlaps} from './space-zones.js';
import {spanAt} from './space-contours.js';
import {bedding} from './space-fabric.js';
import {berthPlan,berthModule} from './space-berth.js';
import {roomScreens} from './room-screens.js';

const iron=0x342d29,oak=0xb58057,walnut=0x593725;
export function fittedPart(group,plan,name,box,lo,hi,color,finish='WOOD'){
 const g=fittedSolid(plan,box,lo,hi);
 if(!g.attributes.position.count){g.dispose();return}
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.71}));
 mesh.name=name;mesh.userData.finish=finish;
 mesh.castShadow=mesh.receiveShadow=true;
 group.add(mesh);
 return mesh;
}

// All treads and both stringers fit within the reservation in the solver.
// Short risers are storage fronts, leave a shadow reveal below each nosing.
export function stairParts(plan){
 const {stair}=plan.best,modern=capsule(plan);
 const oak=modern?ash:0xb58057,walnut=modern?ink:0x593725;
 const [l,r,a,b]=stair,[x]=mid(stair),w=r-l;
 const {part,build}=props('Доступ на ярус');
 const step=(b-a)/9,rise=deckTop/9;
 for(let i=0;i<9;i++){
  const front=b-step*i,top=rise*(i+1),mid=front-step/2;
  part('stock',walnut,x,(top-.046)/2,mid-.005,w-.074,top-.046,step-.012);
  part('stock',oak,x,top-.023,mid,w-.008,.046,step-.002);
  part('stock',modern?0xedd1ae:0xc79164,x,top-.012,front-.005,w-.012,.019,.009);
  for(const s of [-1,1]){
   const u=x+s*(w/2-.022);
   part('stock',modern?ash:0x81573b,u,(top-.046)/2,mid,.037,top-.046,step);
   // Flush drawers opened from the outer side, clear of the service wall.
   if(s===plan.best.sign&&i>0){
    const panels=i>4?2:1,span=(top-.098)/panels;
    for(let j=0;j<panels;j++){
     part('stock',0x986842,u+s*.019,.046+span*(j+.5),mid,.005,span-.005,step-.005);
     part('stock',iron,u+s*.022,.006+span*(j+1),mid,.003,.012,.06,0,0,0,'metal');
    }
   }
  }
  part('stock',modern?paper:0x96623e,x,top-.054-(rise-.06)/2,front-.01,w-.08,rise-.06,.011);
  part('stock',modern?ink:0x37291f,x,top-.062,front-.005,w-.13,.014,.009);
  if(modern&&i%2===0)part('stem',light,x,top-.061,front-.001,.183,.004,.002,0,0,0,'glow');
 }
 return build();
}

// Clip guard screens to the roof at handrail height. A return must never
// run across the landing or across a window reveal.
import {deckPieces} from './space-flue.js';
import {loftFrame,ropeRail} from './space-loft-model.js';
import {hammockPanels} from './space-hammock-plan.js';
import {deckFrame,hammockModel,plywood} from './space-hammock.js';
export function loftParts(plan){
 const {deckBox:box,landing,sign:s}=plan.best,modern=capsule(plan),panels=[];
 const {part,build}=props('Антресоль и ограждение');
 const net=plan.settings?.railMode==='net'?props('Канатная сетка'):null;
 const corners=new Set();
 const rail=(x,z,yaw,length)=>{
  const w=length-(net ? .064 : .05);if(w<.09)return;
  const n=Math.max(1,Math.ceil(w/1.05)),h=.54;
  const at=(u,y,v)=>{
   const dx=Math.cos(yaw),dz=-Math.sin(yaw);
   return [x+u*dx-v*dz,deckTop+y,z+u*dz+v*dx];
  };
  if(net)return ropeRail(net.part,corners,at,yaw,w,h,n,modern);
  const beam=(color,u,y,v,a,b,d,angle=0)=>part('stem',color,...at(u,y,v),a,b,d,0,yaw,angle,'metal');
  if(modern&&w>.234){
   const pitch=w/n;
   for(let i=0;i<n;i++){
    const u=(i+.5)*pitch-w/2;
    // Open timber lattice. Each frame stays inside the same guard
    // envelope as the wire screen and terminates before the stair.
    const screen=capsulePlate('Экран яруса',paper,pitch-.006,h,.126,.037,.058);
    screen.position.set(...at(u,h/2,0));screen.rotation.y=yaw;panels.push(screen);
    const clear=pitch-.144,cols=Math.max(1,Math.floor(clear/.067));
    for(let j=0;j<=cols;j++){
     const a=clear*(j/cols-.5);
     part('stock',ash,...at(u+a,h/2,0),.014,h-.108,.02,0,yaw);
    }
    part('stock',ash,...at(u,.018,0),pitch-.002,.036,.042,0,yaw);
    part('stem',light,...at(u,h-.065,0),Math.max(.05,pitch-.23),.009,.024,0,yaw,0,'glow');
   }
   part('stock',ash,...at(0,h,0),w+.014,.013,.047,0,yaw);
   return;
  }
  for(let i=0;i<=n;i++)beam(iron,w*(i/n-.5),h/2,0,.026,h,.03);
  for(const y of [.028,h-.018])beam(iron,0,y,0,w,.034,.03);
  const cols=Math.max(2,Math.ceil(w/n/.072));
  for(let i=0;i<n;i++)for(let j=1;j<cols;j++){
   const u=w*((i+j/cols)/n-.5);
   part('stem',modern?ash:oak,...at(u,(h+.01)/2,0),.014,h-.08,.019,0,yaw);
  }
  part('stock',0x664737,...at(0,h,0),w+.014,.013,.047,0,yaw);
 };
 const contour=plan.bands.profile.clear(deckTop,deckTop+.56);
 for(const axis of [0,1])for(const side of [-1,1]){
  const i=axis*2,j=2-i;
  const edge=box[i+(side>0?1:0)];
  if(Math.abs(edge)>30)continue;
  const q=edge-side*.032,span=spanAt(contour,axis,edge);
  if(!span)continue;
  const lo=Math.max(span[0],box[j]),hi=Math.min(span[1],box[j+1]);
  if(hi-lo<.15)continue;
  const spans=axis===0&&s===side?[[lo,Math.min(hi,landing[2]-.04)],[Math.max(lo,landing[3]+.04),hi]]:[[lo,hi]];
  for(const [a,b] of spans){
   if(b-a<.14)continue;
   if(axis===0)rail(q,(a+b)/2,Math.PI/2,b-a);
   else rail((a+b)/2,q,0,b-a);
  }
 }
 const group=build();
 group.userData.railMode=net?'net':'slats';
 if(net)group.add(net.build());
 if(plan.best.loft?.posts.length)group.add(loftFrame(plan.best.loft,modern));
 for(const screen of panels)group.add(screen);
 if(net&&plan.best.loft?.beams.length){
  const {panels}=hammockPanels(plan.best);
  for(const panel of panels)fittedPart(group,plan,'Пол яруса',panel,deckTop-plywood,deckTop,0xdeb780);
  group.add(deckFrame(plan.best,panels));
  if(plan.best.hammock)group.add(hammockModel(plan.best.hammock));
  return group;
 }
 for(const panel of deckPieces(plan.best)){
  fittedPart(group,plan,'Перекрытие по панелям',panel,soffit,deckTop-.027,modern?0xd4b387:0x80563e);
  fittedPart(group,plan,'Кромка настила',panel,deckTop-.027,deckTop-.021,iron);
  fittedPart(group,plan,'Пол яруса',panel,deckTop-.021,deckTop,0xdac6ae,'FABRIC');
 }
 return group;
}

function headFrame(c){
 const [x,z]=mid(c.bed),across=c.bed[1]-c.bed[0]>1.9;
 const yaw=across?c.sign*Math.PI/2:0;
 const base=c.upper?deckTop:.12;
 const at=(u,y,v)=>[x+Math.cos(yaw)*u+Math.sin(yaw)*v,base+y,z-Math.sin(yaw)*u+Math.cos(yaw)*v];
 function rect(l,r,a,b){
  const [u,,m]=at(l,0,a),[v,,n]=at(r,0,b);
  return [Math.min(u,v),Math.max(u,v),Math.min(m,n),Math.max(m,n)];
 }
 return {x,z,base,across,yaw,at,rect,w:c.w};
}

// A berth is either the open sofa at night or an independent loft bed.
export function extraBed(bed,base,seed,guest=false){
 const [l,r,a,b]=bed,w=Math.min(r-l,b-a),d=Math.max(r-l,b-a),[x,z]=mid(bed);
 const parts=props(guest?'Диван для гостя':'Дополнительная кровать');
 const h=guest?.27:.064;
 if(!guest)parts.part('stock',0x9f7756,0,h/2,0,w-.034,h,d-.028);
 parts.part('upholstery',0xe8dbc8,0,h+.075,0,w-.009,.15,d-.014);
 const group=parts.build(),linen=bedding(w,d,seed+7,guest?0:.081);
 linen.position.y=h+.15;
 group.add(linen);group.position.set(x,base,z);
 group.rotation.y=r-l>b-a?Math.PI/2:0;
 return group;
}

export function lowerSleeper(plan){
 const q=plan.best.secondary,zone=berthPlan(plan);
 if(!zone)return;
 const bed=extraBed(q.bed,0,(plan.seed??0)+1);
 bed.rotation.y=zone.yaw;
 bed.name='Нижняя спальня';
 bed.userData.view=zone.view;
 bed.userData.lamp=zone.lamp;
 bed.getObjectByName('Шерстяная дорожка').material.color.setHex(zone.tone);
 bed.add(berthModule(plan,zone));
 // Close the wedge with a low sill cut directly against the lining.
 // The reading screen and bedding remain entirely on the flat mattress.
 const [,r,a,b]=mirror(q.side,q.bed);
 const group=new T.Group();
 group.name='Спальная ниша у окна';
 group.add(bed);
 const back=mirror(q.side,[r,50,a,b]);
 fittedPart(group,plan,'Задник спальной ниши',back,.014,.209,0x825c40);
 fittedPart(group,plan,'Подоконник ниши',back,.209,.232,capsule(plan)?ash:0xbb8c61);
 group.userData=bed.userData;
 return group;
}

export function sleepingParts(plan){
 const c=plan.best,frame=headFrame(c),{x,z,base,yaw,at,rect,across}=frame;
 const modern=capsule(plan);
 const {w,bed,upper}=c;
 const {part,build}=props('Спальня');
 const put=(shape,color,u,y,v,width,h,d,finish='matte')=>
  part(shape,color,...at(u,y,v),width,h,d,0,yaw,0,finish);
 const fit=(box,h)=>{
  if(c.landing&&overlaps(c.landing,box)||c.extraBeds?.some(b=>overlaps(b,box)))return false;
  const [l,r,a,b]=upper?c.deckBox:c.sleepBox;
  if(box[0]<l||box[1]>r||box[2]<a||box[3]>b)return false;
  return plan.shell.ceiling(box)>=base+h;
 };
 put('upholstery',0xa48d76,0,.089,0,w-.008,.178,1.99);
 put('upholstery',0xeee7db,0,.176,0,w-.012,.048,1.987);
 // Narrow piping and a padded panel behind the pillows.
 for(const side of [-1,1]){
  put('stock',0xcab5a3,side*(w/2-.005),.143,0,.006,.008,1.88);
  if(!modern)put('upholstery',0x8c6e57,side*w*.249,.378,-.963,w*.493,.437,.071);
 }
 const lamps=[];
 if(modern)for(const side of [-1,1])lamps.push(at(side*(w/2-.16),.674,-.79));
 else for(const side of [-1,1]){
  const table=fit(rect(side*(w/2+.009),side*(w/2+.361),-.99,-.48),.65);
  if(!table)continue;
  const u=side*(w/2+.183);
  put('stock',walnut,u,.107,-.739,.339,.214,.496);
  put('stock',oak,u,.223,-.739,.348,.026,.506);
  put('stock',0x926041,u,.125,-.486,.331,.158,.014);
  put('stock',iron,u,.162,-.475,.104,.01,.01,'metal');
  put('barrel',iron,u,.244,-.783,.077,.016,.077,'metal');
  put('barrel',0x6d5141,u,.368,-.783,.011,.238,.011,'metal');
  put('barrel',0xffdca2,u,.504,-.783,.099,.156,.099,'glow');
  for(const y of [.42,.59])put('barrel',0x986d4a,u,y,-.783,.108,.008,.108);
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12;
   put('stem',0xecba85,u+.1*Math.cos(angle),.505,-.783+.1*Math.sin(angle),.004,.165,.004);
  }
  lamps.push(at(u,.488,-.644));
 }
 if(!lamps.length){
  // A pair of reading lights on the upholstered return in tight alcoves.
  for(const side of [-1,1]){
   const u=side*(w/2-.067);
   put('stock',iron,u,.555,-.921,.071,.074,.024,'metal');
   put('barrel',0x49332b,u,.546,-.865,.042,.083,.042,'metal');
   put('barrel',0xffd998,u,.503,-.865,.035,.006,.035,'glow');
   lamps.push(at(u,.47,-.82));
  }
 }
 const group=build(),soft=bedding(w,2,plan.seed);
 if(modern)group.add(sleepPanel(frame,c.head-base));
 soft.position.set(x,base+mattress,z);soft.rotation.y=yaw;group.add(soft);
 if(!upper){
  fittedPart(group,plan,'Подиум ниши',c.sleepBox,0,base,0x724934);
  const [l,r,a,b]=mirror(c.sign,c.sleepBox),stop=mirror(c.sign,bed)[1];
  if(r>stop+.01){
   const box=mirror(c.sign,[stop,r,a,b]);
   fittedPart(group,plan,'Пристенный короб',box,base,.31,0x9b6b48);
   fittedPart(group,plan,'Полка по скату',box,.31,.335,0xc99666);
  }
 }
 const privacy=roomScreens(plan).sleep;
 if(privacy){
  const rail=privacy.runs.find(q=>q.role==='foot')??privacy.runs[0];
  const [u,v]=rail.origin,[a,b]=rail.axis;
  const reach=rail.length-rail.clearWidth*.63;
  // From the pillow the user sees the leaves close at the end of the bed.
  group.userData.fromBed={eye:at(0,.71,-.58),target:[u+reach*a,base+.62,v+reach*b],fov:88};
 }
 const camera=upper?at(across?-.18*c.sign:.26*c.sign,.94,.98):[...c.paths[2].at(-1)];
 if(!upper)camera.splice(1,0,1.32);
 group.userData.view={eye:camera,target:at(0,.35,-.53),fov:upper?72:79};
 group.userData.lamps=lamps;
 return group;
}
