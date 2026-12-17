import {Group} from 'three';
import {capsule,facePlate,ink,paper,ash,reed,enamel} from './space-capsule.js';
import {props} from './site-props.js';
import {wardrobeHead} from './space-wardrobe-head.js';
import {deskSlot,writingShelf,foldDesk} from './space-wardrobe-desk.js';

const iron=0x342f2b,brass=0xb18a5c,walnut=0x68442d,oak=0xb48459;
const textiles=[0x88715b,0x6a7055,0xcbbb9e,0x484749,0x98704c,0xede0c9,0x5d6969,0x896853];
const pi=Math.PI;

function bays({box:[l,r,a,b],face:[nx]}){
 const width=nx?b-a:r-l,d=nx?r-l:b-a;
 const count=2*Math.ceil(width/2.08),pitch=(width-.042)/count;
 return {width,d,count,pitch};
}

// Widths exclude gables and dividers. Each 22 mm board is centred on
// its datum, so a custom rear extension can meet it at z = 0.
export function wardrobeShelves(section){
 const {count,pitch}=bays(section);
 return Array.from({length:count},(_,i)=>{
  const clothes=i%4===0||i%4===3;
  const ys=clothes?[.328,1.676]:[.328,.724,1.015,1.326,1.676];
  return {x:(i+.5-count/2)*pitch,w:pitch-.022,ys,clothes};
 });
}

// Coordinates in the carcass frame, with +Z towards the aisle. Keep a
// clear margin on both sides for the bypass door and the curved reveal.
export function wardrobeTray(section){
 const {width,d:depth,count,pitch}=bays(section);
 const x=(1.5-count/2)*pitch,y=.744,z=depth-.083,w=pitch-.116,h=.12,d=.404;
 if(width<.76-1e-6||w<=.2)return null;
 if(section.storageMode==='compact')return deskSlot(x,w,depth);
 const travel=.313,extent=w/2+.010; // incl. the moving guide on each side
 return {x,y,z,w,h,d,travel,clear:[x-extent,x+extent,depth,z+travel]};
}

// Each pair has a concealed bypass track. Both leaves sit flush when
// closed. First withdraw one leaf clear of its neighbour, then slide it.
export function openWardrobe(group,amount=0,tray=0,overhead=0){
 const t=Number.isFinite(amount)?Math.min(1,Math.max(-1,amount)):0;
 group.userData.amount=t;
 // Do not advance until the right leaf clears even the widest tray.
 const fraction=Number.isFinite(tray)?Math.min(1,Math.max(0,tray)):0;
 const extension=Math.min(fraction,Math.max(0,(-t-.96)/.04));
 group.userData.trayAmount=group.userData.tray?extension:0;
 const lift=overhead===true?1:Number.isFinite(overhead)?Math.min(1,Math.max(0,overhead)):0;
 group.userData.overheadAmount=group.userData.overhead?lift:0;
 group.traverse(leaf=>{
  if(leaf.userData.pullOut)leaf.position.z=leaf.userData.pullOut*extension;
  if(leaf.userData.fold)foldDesk(leaf,extension);
  if(leaf.userData.headLift)leaf.position.y=leaf.userData.headLift*lift;
  const slide=leaf.userData.slide;
  if(!slide)return;
  const {home,front,travel}=slide;
  const f=t*travel>0?Math.abs(t):0;
  leaf.position.z=front-.033*Math.min(1,f/.18);
  leaf.position.x=home+travel*Math.max(0,(f-.18)/.82);
 });
 group.updateMatrixWorld(true);
 return group;
}

function leaf(root,index,home,pitch,h,d,modern,compact){
 const {part,build}=props('Створка '+(index+1));
 const width=pitch-.004,base=.077,top=h-.034;
 const veneer=[0x78523b,0x775039,0x735039,0x78533b][index%4];
 if(compact){
  // A continuous veneer with a small routed pull, no applied handle.
  const shade=modern?ash:veneer,u=(index%2?-1:1)*(width/2-.055);
  part('stem',ink,0,(base+top)/2,-.004,width,top-base,.012);
  for(const [l,r,a,b] of [[-width/2,width/2,base,.876],[-width/2,width/2,1.008,top],
    [-width/2,u-.009,.876,1.008],[u+.009,width/2,.876,1.008]]){
   part('stem',shade,(l+r)/2,(a+b)/2,.006,r-l,b-a,.008);
  }
 }else if(modern){
  // Match the kitchen counter at 900 mm. The rail is an actual recess
  // between the lower veneer panel and the upper array of ash battens.
  const tones=[0xd4ac77,0xd7b07b,0xd6ac75,0xd2a875,0xd9b47e,0xd5ae7a];
  const lower=.88,upper=.909,rows=30,step=(top-upper)/rows;
  part('stem',0xaa7b4c,0,(base+top)/2,-.005,width,top-base,.01);
  part('stock',index%2?0xcfa474:0xd3a876,0,(base+lower)/2,.005,width-.001,lower-base,.01);
  part('stem',ink,0,(lower+upper)/2,.0007,width-.001,upper-lower,.0014);
  part('stock',reed,0,upper-.003,.006,width-.001,.006,.008);
  for(let i=0;i<rows;i++){
   const shade=tones[(i*5+Math.floor(i/4))%tones.length];
   part('stock',shade,0,upper+(i+.5)*step,.005,width-.001,step-.0015,.01);
  }
 }else{
  part('stem',walnut,0,(base+top)/2,-.002,width,top-base,.015);
  part('stem',veneer,0,(base+top)/2,.0075,width-.001,top-base-.002,.004);
 }
 // Hardware stays on the back of the door, inside the 75 mm track zone.
 for(const sign of [-1,1]){
  if(!modern)part('stem',iron,sign*(width/2-.0015),(base+top)/2,.006,.003,top-base,.001);
  for(const y of [base+.006,top-.006]){
   part('stock',iron,sign*(width/2-.066),y,-.0125,.084,.026,.006,0,0,0,'metal');
  }
 }
 const door=build();
 door.userData.slide={home,front:d-(modern?.021:.012),travel:index%2?-pitch:pitch};
 for(const mesh of door.children)mesh.userData.skipDensity=true;
 root.add(door);
}

function frame(root,width,h,d){
 // One stationary, routed surround per carcass. At the closed position
 // both leaves share a continuous grain line right across the reveal.
 const y=(h+.047)/2;
 const reveal=facePlate(root,'Откос шкафа',ink,0,y,d-.009,width-.005,h-.059,.104,.003,.026);
 const face=facePlate(root,'Рама шкафа',paper,0,y,d-.004,width-.008,h-.062,.102,.006,.019);
 // Occupancy uses bounding boxes. Counting a hollow frame as a solid
 // slab would shadow the entire interior, including an open doorway.
 face.userData.skipDensity=reveal.userData.skipDensity=true;
}

function hanging(part,w,phase,compact){
 const y=1.539,z=.294;
 part('barrel',brass,0,y,z,.014,w,.014,0,0,pi/2,'metal');
 for(const s of [-1,1])part('stock',iron,s*(w/2-.008),y,z,.016,.057,.063,0,0,0,'metal');
 const n=Math.min(compact?2:8,Math.floor(w/.085)),step=compact?.099:w/n;
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*step,shade=textiles[(i+phase)%textiles.length];
  const length=.68+.076*((i+phase)%4),thick=Math.min(.074,step*.73);
  // Curved hooks, a timber hanger and a raised collar above the shoulders.
  for(let j=0;j<9;j++){
   const arc=pi*1.52/9,a=-pi+(j+.5)*arc;
   part('stem',brass,x,y+.019*Math.cos(a),z+.019*Math.sin(a),.004,.004,.011,a,0,0,'metal');
  }
  part('stock',brass,x,y-.044,z,.005,.056,.005,0,0,0,'metal');
  for(const s of [-1,1]){
   part('stock',oak,x,1.435,z+s*.099,.018,.02,.218,.314*s);
   part('upholstery',shade,x,1.397,z+s*.092,thick,.079,.218,.29*s);
   part('upholstery',shade,x+.006,1.366-length*.366,z+s*.181,thick*.66,length*.765,.087,-s*.052);
   part('upholstery',shade,x+.006,1.374-length*.74,z+s*.196,thick*.68,.043,.09);
  }
  part('upholstery',shade,x,1.422-length/2,z,thick,length,.357);
  part('upholstery',shade,x,1.445,z,thick*.86,.047,.142);
  part('stem',0x584435,x,1.404-length/2,z+.179,.003,length-.068,.002);
 }
}

function folded(part,w,base,phase,compact){
 const n=compact?1:Math.max(1,Math.floor(w/.32)),column=w/n,width=Math.min(.38,column-.046);
 for(let j=0;j<n;j++)for(let i=0;i<(compact?2:4);i++){
  const index=i+2*j+phase,x=(j+.5-n/2)*column+.009*Math.sin(index),y=base+.032+.063*i;
  const color=textiles[index%textiles.length];
  part('upholstery',color,x,y,.363,width,.063,.334,0,(i-1)*.025);
  part('upholstery',color,x-width*.24,y+.006,.527,width*.36,.041,.039);
  part('stem',0xd3c2a8,x+width*.29,y+.007,.539,.031,.011,.002);
 }
}

function linenTray(root,kit,slot){
 const {x,y,z,w,h,d,travel}=slot;
 const {part,build}=props('Лоток для белья');
 const mid=z-d/2;
 // Telescoping side runners are attached to cheeks on the supporting
 // shelf. Only the inner member moves with the drawer.
 for(const s of [-1,1]){
  kit.part('stem',reed,x+s*(w/2+.033),y+.061,mid,.028,.14,d);
  kit.part('stock',iron,x+s*(w/2+.015),y+.04,mid,.008,.039,d-.015,0,0,0,'metal');
  part('stock',brass,x+s*(w/2+.005),y+.04,mid,.01,.024,d-.021,0,0,0,'metal');
  part('stem',ash,x+s*(w/2-.006),y+.061,mid-.001,.012,.098,d-.026);
 }
 part('stem',reed,x,y+.006,mid,w,.012,d);
 part('stem',ash,x,y+h/2,z-d+.006,w,h,.012);
 part('stock',ash,x,y+h/2,z-.007,w,h,.014);
 part('stock',ink,x,y+h-.026,z-.0009,.095,.013,.0018);
 // Two folded cotton pieces at the back and individually rolled towels
 // at the front. Both remain visible from a standing inspection angle.
 for(let j=0;j<2;j++)part('upholstery',j?0xe9dfcd:enamel,x,y+.055+j*.088,z-.292,w-.041,.086,.165);
 const n=Math.floor((w-.026)/.104),step=(w-.026)/n;
 for(let i=0;i<n;i++){
  const u=x+(i+.5-n/2)*step,v=y+.06,color=[enamel,0xddb993,paper,0xad7754][i%4];
  const roll=(r,l,offset,tone)=>part('barrel',tone,u,v,z-offset,r,l,r,pi/2);
  roll(.048,.159,.112,color);
  roll(.049,.024,.117,0xebd8b5);
  roll(.032,.009,.032,i%2?0xa58361:0x516765);
  roll(.029,.01,.031,color);
  roll(.015,.011,.03,i%2?0xa58361:0x516765);
  roll(.012,.012,.029,color);
 }
 const tray=build();
 tray.userData.pullOut=travel;
 for(const mesh of tray.children){
  mesh.userData.skipDensity=true;
  if(['Sculta · barrel','Sculta · upholstery'].includes(mesh.geometry.name))mesh.userData.finish='FABRIC';
 }
 root.userData.tray=slot;
 root.add(tray);
}

function travelCase(part,w){
 const width=Math.min(.468,w-.043);
 part('upholstery',0x804d33,0,.497,.326,width,.314,.365);
 for(const s of [-1,1]){
  const x=s*width*.32;
  part('stock',0x493229,x,.497,.506,.031,.306,.013);
  part('stock',0x493229,x,.651,.326,.032,.009,.351);
  part('stock',brass,x,.552,.516,.039,.037,.006,0,0,0,'metal');
  part('stock',iron,x,.552,.521,.02,.013,.004,0,0,0,'metal');
  part('stock',brass,s*.065,.668,.336,.017,.041,.025,0,0,0,'metal');
 }
 part('stock',0x482d21,0,.689,.336,.144,.018,.021);
}

function shoes(part,w){
 for(const s of [-1,1]){
  const x=s*Math.min(.086,Math.max(.066,w*.18));
  part('upholstery',0x47382d,x,.09,.328,.116,.037,.291);
  part('upholstery',0xaa754a,x,.139,.328,.11,.08,.28,.138);
  part('upholstery',0x895337,x,.176,.242,.11,.095,.138);
  part('upholstery',0x3c3128,x,.222,.241,.077,.009,.096);
  for(let j=0;j<5;j++)part('stock',0xd5b98d,x,.183-.003*j,.305+.019*j,.077,.006,.006,0,.12*s);
 }
}

// +Z faces the room. Keep one physical carcass depth and size the bays
// along the wall. A wider run adds more pairs instead of stretching clothes.
export function spaceWardrobe(plan,allowTray=true){
 const root=new Group(),wardrobe=plan.best.wardrobe;
 root.name='Скрытый шкаф';
 if(!wardrobe)return root;
 if(wardrobe.sections?.length){
  // Only one drawer deploys at a time even where two cabinets meet.
  for(const [index,section] of wardrobe.sections.entries()){
   const run=spaceWardrobe({settings:plan.settings,best:{wardrobe:section}},allowTray&&!root.userData.tray);
   if(run.userData.tray)root.userData.tray={section:index,...run.userData.tray};
   root.add(run);root.userData.lamp??=run.userData.lamp;
  }
  return openWardrobe(root);
 }
 const {box:[l,r,a,b],face:[nx,nz],height:h,openBack}=wardrobe;
 const {width,d,count,pitch}=bays(wardrobe),body=d-.075;
 const storageMode=plan.settings?.storageMode??wardrobe.storageMode,compact=storageMode==='compact';
 const modern=capsule(plan),tray=allowTray?wardrobeTray({...wardrobe,storageMode}):null;
 const cx=(l+r)/2,cz=(a+b)/2;
 root.position.set(cx-nx*d/2,0,cz-nz*d/2);
 root.rotation.y=Math.atan2(nx,nz);
 const kit=props(modern?'Корпус из ясеня':'Ореховый корпус'),{part,at,build}=kit;
 const walnut=modern?reed:0x68442d,oak=modern?ash:0xb48459;
 const rear=openBack?0:.012;
 if(!openBack)part('stem',walnut,0,h/2,.006,width,h,.012);
 part('stem',iron,0,.025,.293,width,.05,.493);
 part('stem',walnut,0,h-.0045,(d+rear)/2,width-.04,.009,d-rear);
 for(const y of [.061,h-.02]){
  part('stem',oak,0,y,body/2,width,.022,body);
  part('stem',iron,0,y,body+.037,width-.038,.02,.074);
  for(const t of [.012,.045])part('stem',brass,0,y,d-t,width-.042,.026,.006,0,0,0,'metal');
 }
 for(const s of [-1,1]){
  part('stem',walnut,s*(width/2-.01),h/2,d/2,.02,h,d);
  part('stem',oak,s*(width/2-.026),(h+.041)/2,(.576+rear)/2,.012,h-.103,.576-rear);
 }
 for(const [i,{x,w,ys,clothes}] of wardrobeShelves(wardrobe).entries()){
  if(i){
   part('stem',oak,x-pitch/2,(h+.041)/2,(.576+rear)/2,.022,h-.103,.576-rear);
   part('stem',iron,x-pitch/2,(h+.041)/2,.579,.022,h-.103,.006);
  }
  at(x,0,0,0,()=>{
   for(const y of ys){
    if(openBack)part('stem',oak,0,y,.282,w,.022,.564);
    else part('stock',oak,0,y,.289,w,.022,.55);
    part('stem',walnut,0,y,.565,w,.016,.004);
    if(y===1.015||y===1.676)part('stem',0xffda98,0,y-.016,.536,w-.038,.008,.012,0,0,0,'glow');
   }
   const bins=compact?Number(i===0):Math.max(1,Math.floor(w/.339)),bin=Math.min(.462,w/Math.max(1,bins)-.039);
   for(let j=0;j<bins;j++){
    const u=(j+.5-bins/2)*w/bins;
    part('upholstery',(i+j)%2?0xc0ad8e:0x8c7961,u,1.794,.303,bin,.214,.409);
    part('stock',walnut,u,1.906,.303,bin+.01,.018,.418);
    part('stock',brass,u,1.808,.509,.105,.051,.003,0,0,0,'metal');
    part('stem',0xe8d8ba,u,1.808,.511,.088,.035,.002);
    part('stock',ink,u,1.741,.509,.078,.013,.004);
   }
   if(!compact||!i)shoes(part,w);
   if(clothes)hanging(part,w,i,compact);
   else{
    travelCase(part,w);
    if(!tray||i!==1)folded(part,w,.735,i,compact);
    folded(part,w,1.026,i+2,compact);
    if(!compact)folded(part,w,1.337,i+4);
   }
  });
  leaf(root,i,x,pitch,h,d,modern,compact);
 }
 if(modern)frame(root,width,h,d);
 if(tray?.fold)writingShelf(root,kit,tray);
 else if(tray)linenTray(root,kit,tray);
 const interior=build();
 for(const mesh of interior.children){
  if(mesh.geometry.name==='Sculta · upholstery')mesh.userData.finish='FABRIC';
 }
 root.add(interior);
 const x=(.5-count/2)*pitch,z=.518-d/2;
 root.userData.lamp=[cx+nz*x+nx*z,1.63,cz-nx*x+nz*z];
 if(plan.shell)wardrobeHead(root,plan,{width,d,height:h,bays:wardrobeShelves(wardrobe)});
 return openWardrobe(root);
}
