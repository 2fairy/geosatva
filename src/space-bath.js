import * as T from 'three';
import {capsule,bathPanel,facePlate,paper,ash,enamel,vermillion,light} from './space-capsule.js';
import {props} from './site-props.js';
import {fittedSolid} from './space-model.js';
import {mirror,soffit} from './space-zones.js';
import {wetRoom,bathRecesses,mirrorAccess} from './space-recess.js';
import {showerRecesses} from './space-recess-plan.js';
import {roomFixtures} from './space-utility-fixtures.js';

const ply=0xc9a17c,ink=0x282522,bronze=0xad8861,stone=0x666058,cream=0xe7d9c2;
const pi=Math.PI;

// The same Sculta rim is used vertically on the walls and horizontally
// for ceramic bowls and trays. Open rims stay hollow in the mesh.
function horizontal(root,name,color,x,y,z,w,d,r,thickness,rim=0){
 const panel=facePlate(root,name,color,x,y,z,w,d,r,thickness,rim);
 panel.rotation.x=-pi/2;
 return panel;
}
function sidePlate(root,name,color,sign,x,y,z,w,h,r,d,rim=0,glow=false){
 const panel=facePlate(root,name,color,sign*x,y,z,w,h,r,d,rim,glow);
 panel.rotation.y=sign*pi/2;
 return panel;
}

// Dimensions are in metres. Reflect positions and rotations, never the
// winding of an instance. A mirrored core keeps its handles on the latch side.
function batch(root,s,name,finish){
 const {part,build}=props(name);
 const shape=id=>(color,x,y,z,w,h,d,rx=0,ry=0,rz=0,material)=>
  part(id,color,s*x,y,z,w,h,d,rx,s*ry,s*rz,material);
 const box=shape('stem'),trim=shape('stock'),pad=shape('upholstery');
 const disc=(color,x,y,z,r,h,rx=0,material='metal',depth=r)=>
  part('barrel',color,s*x,y,z,r,h,depth,rx,0,0,material);
 function pipe(a,b,d,color=ink){
  const [x,y,z]=a,u=b[0]-x,v=b[1]-y,w=b[2]-z;
  trim(color,x+u/2,y+v/2,z+w/2,d,d,Math.hypot(u,v,w)+d*.22,
   -Math.atan2(v,Math.hypot(u,w)),Math.atan2(u,w),0,'metal');
 }
 function curve(n,at,d,color){
  for(let i=0;i<n;i++)pipe(at(i/n),at((i+1)/n),d,color);
 }
 function add(){
  const group=build();
  for(const mesh of group.children){
   mesh.userData.finish=mesh.material.metalness>.4?'METAL':
    mesh.geometry.name==='Sculta · upholstery'?'FABRIC':finish;
  }
  root.add(group);return group;
 }
 return {box,trim,pad,disc,pipe,curve,add};
}

// Partition and tile use the same opening, including when a tile straddles
// a jamb. The reveal stays solid around all four edges.
function around(a,b,lo,hi,hole,emit){
 if(Array.isArray(hole)){
  if(!hole.length){emit(a,b,lo,hi);return}
  const [first,...rest]=hole;
  around(a,b,lo,hi,first,(u,v,p,q)=>around(u,v,p,q,rest,emit));
  return;
 }
 if(!hole||hole.end<=a||hole.start>=b||hole.low>=hi||hole.top<=lo){
  emit(a,b,lo,hi);return;
 }
 const start=Math.max(hole.start,a),end=Math.min(hole.end,b);
 if(start>a+.0001)emit(a,start,lo,hi);
 if(end<b-.0001)emit(end,b,lo,hi);
 if(lo<hole.low-.0001)emit(start,end,lo,hole.low);
 if(hi>hole.top+.0001)emit(start,end,hole.top,hi);
}

function shell(root,plan,L,R,A,B,holes){
 const {sign:s,bathBox,jamb,familyBath}=plan.best;
 const rear=bathBox[2],wall=new T.MeshStandardMaterial({color:ply,roughness:.72});
 function cut(name,box,lo,hi){
  const geometry=fittedSolid(plan,mirror(s,box),lo,hi);
  if(!geometry.attributes.position.count){geometry.dispose();return}
  const mesh=new T.Mesh(geometry,wall);
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.finish='WOOD';root.add(mesh);
 }
 // The actual facets terminate the service chase. The fixtures mount
 // against a straight partition wholly inside the guaranteed wet footprint.
 cut('Основание санузла',[L,R,rear,B],0,.017);
 for(const [x,side] of [[L,-1],[R-.055,1]])around(rear,B-.065,.017,soffit-.035,holes[side],
  (a,b,lo,hi)=>cut('Боковина санузла',[x,x+.055,a,b],lo,hi));
 if(rear<A&&rear> -50)cut('Сервисная ниша',[L+.055,R-.055,rear,rear+.035],.017,soffit-.035);
 cut('Перекрытие санузла',[L,R,rear,B],soffit-.035,soffit);
 const {box,add}=batch(root,s,'Перегородки','WOOD');
 around(L+.055,R-.055,.017,soffit-.035,holes.back,
  (l,r,lo,hi)=>box(ply,(l+r)/2,(lo+hi)/2,A+.0275,r-l,hi-lo,.055));
 if(familyBath){
  // Keep the entire front door aperture as a permanently open washroom.
  const end=jamb+plan.best.door;
  for(const [u,v] of [[L,jamb],[end,R]])box(ply,(u+v)/2,1.041,B-.0325,v-u,2.048,.065);
  box(ply,(jamb+end)/2,2.045,B-.0325,end-jamb,.04,.065);
  box(stone,(L+R)/2,.021,B-.0325,R-L,.008,.065);
  add();return;
 }
 // Two thin wall skins form the pocket. The header starts at exactly 2 m.
 for(const z of [B-.006,B-.059])box(ply,(L+jamb)/2,1.041,z,jamb-L,2.048,.012);
 box(ply,L+.006,1.041,B-.0325,.012,2.048,.041);
 box(ply,R-.05,1.041,B-.0325,.1,2.048,.065);
 box(ply,(R-.1+jamb)/2,2.0335,B-.0325,R-.1-jamb,.063,.065);
 box(ink,(R-.1+jamb)/2,2.001,B-.0325,R-.1-jamb,.002,.065);
 box(ink,(L+R)/2,.021,B-.0325,R-L,.008,.065);
 add();
 // Where a full-width leaf cannot disappear into the wall, telescope
 // two leaves in separate tracks. Both clear the nominal entrance.
 const width=R-.1-jamb,n=jamb-L-.015>=width?1:2;
 for(let i=0;i<n;i++){
  const leaf=batch(root,s,'Полотно санузла','WOOD');
  const w=width/n,z=B-.0325+(i-.5*(n-1))*.019,h=n===1?.027:.014;
  const x=jamb+(i+.5)*w;
  // An overlap at the meeting stile closes the view through both tracks.
  const overlap=i?.006:0;
  leaf.box(0xd0a780,x-overlap/2,1.012,z,w+overlap,1.965,h);
  for(const u of [x-w/2+.0015,x+w/2-.0015])
   leaf.box(0x513e2e,u,1.012,z,.003,1.965,h+.001);
  if(i===n-1)for(const side of [-1,1]){
   const u=x+w/2-.063;
   leaf.trim(ink,u,.977,z+side*(h/2+.001),.039,.137,.002,0,0,0,'metal');
   leaf.trim(0x51483d,u,.977,z+side*(h/2+.002),.027,.121,.001,0,0,0,'metal');
  }
  const group=leaf.add();
  if(capsule(plan))bathPanel(group,s*x,z,w,h);
  group.userData.slideX=-s*w*(i+1);
 }
}

function lining(root,s,l,r,a,b,holes,modern,flush=false){
 const {box,trim,add}=batch(root,s,'Керамогранит',modern?'LAMINATE':'STONE');
 const w=r-l,d=b-a,n=Math.round(w/.62),m=Math.round(d/.62);
 const shades=modern?[0xe4ddcd,0xdedacc,0xe3dece,0xe6dfd0]:[0x797168,0x72695f,0x756d62,0x716a62];
 const center=(r+l)/2;
 const lap=flush?0:.02;
 box(0x373432,center,.019,(a+b)/2,w+lap,.004,d+lap);
 for(let i=0;i<n;i++){
  const x=l+w*(i+.5)/n;
  for(let j=0;j<m;j++)box(modern?(j%2?0xa9aea3:0xacae9e):(j%2?stone:0x696159),x,.023,a+d*(j+.5)/m,w/n-.002,.004,d/m-.002);
  for(let j=0;j<3;j++)around(x-w/n/2+.001,x+w/n/2-.001,.026+.68*j,.704+.68*j,holes.back,
   (u,v,lo,hi)=>box(shades[(3*i+j)%4],(u+v)/2,(lo+hi)/2,a-.005,v-u,hi-lo,.01));
 }
 for(const [x,side] of [[l-.005,-1],[r+.005,1]])for(let i=0;i<m;i++)for(let j=0;j<3;j++)
  around(a+d*i/m+.001,a+d*(i+1)/m-.001,.026+.68*j,.704+.68*j,holes[side],
   (u,v,lo,hi)=>box(shades[(i+2*j)%4],x,(lo+hi)/2,(u+v)/2,.01,hi-lo,v-u));
 // Concealed light trough recessed into the ceiling return.
 trim(ink,center,2.048,a+.049,w,.032,.098);
 box(0xffe6b2,center,2.027,a+.046,w-.042,.01,.024,0,0,0,'glow');
 add();
}

// Continue the floor and its finish through the cut. The relocation of
// the WC includes its supporting wall, the recess and the service return.
// The rear stays open to the fitted laundry or clothes racks.
function extension(root,q,niche,modern){
 const {side,inner:u,wall:v,front:B,opening:{start:gate,end:b}}=q,a=q.floor[2];
 const {box,trim,add}=batch(root,side,q.name==='utility'?'Новая мокрая стена':'Сухая гардеробная','WOOD');
 const tile=modern?0xe4ddcd:0x797168;
 box(ply,(u+v+.065)/2,.0085,(a+B)/2,v+.065-u,.017,B-a);
 box(ply,(u+v+.065)/2,soffit-.0175,(a+B)/2,v+.065-u,.035,B-a);
 const start=u,n=Math.max(1,Math.round((v-start)/.55)),m=Math.max(1,Math.round((b-a)/.55));
 box(tile,u-.0325,.021,(gate+b)/2,.065,.008,b-gate);
 const w=(v-start)/n,d=(b-a)/m;
 box(ink,(start+v)/2,.019,(a+b)/2,v-start,.004,b-a);
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)
  box(modern?((i+j)%2?0xa9aea3:0xacae9e):stone,start+w*(i+.5),.023,a+d*(j+.5),w-.002,.004,d-.002);
 around(a,B,.017,soffit-.035,niche,(l,r,lo,hi)=>
  box(ply,v+.0375,(lo+hi)/2,(l+r)/2,.055,hi-lo,r-l));
 for(let i=0;i<m;i++)for(let j=0;j<3;j++)
  around(a+d*i+.001,a+d*(i+1)-.001,.026+j*.68,.704+j*.68,niche,(l,r,lo,hi)=>
   box(tile,v+.005,(lo+hi)/2,(l+r)/2,.01,hi-lo,r-l));
 box(ply,(u+v)/2,1.041,b+.0375,v-u,2.048,.055);
 box(tile,(u+v)/2,1.04,b+.005,v-u,2.03,.01);
 trim(ink,(u+v)/2,2.042,b-.019,v-u,.034,.038);
 box(light,(u+v)/2,2.021,b-.018,v-u-.028,.008,.012,0,0,0,'glow');
 for(const z of [gate+.009,b-.009])trim(modern?ash:bronze,u-.033,1.031,z,.067,2.008,.018);
 add();
}

function bottle(f,x,y,z,h){
 const r=.031;
 f.disc(0x693516,x,y+h/2,z,r,h,0,'matte');
 f.disc(cream,x,y+h*.54,z,r+.001,.053,0,'matte');
 f.disc(ink,x,y+h+.014,z,r*.47,.029);
 f.trim(ink,x+.014,y+h+.032,z,.055,.009,.011,0,0,0,'metal');
}

const pivots=new WeakMap();
export function mirrorMount(room){return pivots.get(room)?.carrier??room}
export function setMirror(room,amount=0){
 const assembly=pivots.get(room);
 if(!assembly)return room;
 const {pivot,sign}=assembly;
 const t=Number.isFinite(amount)?T.MathUtils.clamp(amount,0,1):0;
 pivot.rotation.y=-sign*t*pi/2;
 room.userData.mirror.open=t;
 room.updateMatrixWorld(true);
 return room;
}

function mirrorBacking(room,q,s){
 if(!q)return room;
 const {x,y,w,h,back,hinge}=q;
 const frame=batch(room,s,'Откос ревизии','LAMINATE');
 for(const side of [-1,1]){
  frame.box(enamel,s*x+side*(w/2+.006),y,back+.0325,.012,h+.024,.065);
  frame.box(enamel,s*x,y+side*(h/2+.006),back+.0325,w,.012,.065);
 }
 for(const v of [-.072,.072]){
  frame.trim(ink,s*hinge[0]-.008,y+v,back+.076,.033,.052,.022,0,0,0,'metal');
  frame.disc(bronze,s*hinge[0],y+v,hinge[2],.009,.063);
 }
 frame.add();
 const pivot=new T.Group(),carrier=new T.Group();
 pivot.name='Петля зеркала';carrier.name='Зеркальная створка';
 pivot.position.set(...hinge);carrier.position.copy(pivot.position).multiplyScalar(-1);
 room.add(pivot);pivot.add(carrier);pivots.set(room,{pivot,carrier,sign:s});
 return carrier;
}

function vanity(root,s,l,split,a,b,modern,wcFace=l){
 const fixtures=batch(root,s,'Умывальник и сантехника',modern?'LAMINATE':'STONE');
 const {disc,pipe,curve,trim}=fixtures;
 const x=(l+split)/2,z=a+.266;
 // Open, graphite pedestal basin. The drain stays visible below the rim.
 disc(modern?enamel:0x302d28,x,.367,z,.161,.684,0,'matte');
 disc(modern?paper:ink,x,.711,z,.183,.026,0,'matte');
 disc(0x8b7b68,x,.726,z,.028,.006);
 disc(0x4a4037,x,.73,z,.02,.004);
 if(modern){
  disc(ink,x,.048,z,.164,.042);
  disc(bronze,x,.689,z,.164,.014);
  for(let i=0;i<40;i++){
   const t=i*pi/20;
   trim(0x879793,x+.161*Math.sin(t),.379,z+.161*Math.cos(t),.009,.586,.005,0,t);
  }
  horizontal(root,'Керамическая чаша',paper,s*x,.791,z,.367,.364,.182,.14,.014);
  horizontal(root,'Венчик чаши',0xf3eddf,s*x,.857,z,.37,.367,.183,.009,.017);
 }else for(let i=0;i<48;i++){
  const t=i*pi/24;
  trim(ink,x+.178*Math.sin(t),.787,z+.178*Math.cos(t),.024,.149,.012,0,t);
 }
 disc(bronze,x,.879,a+.01,.029,.02,pi/2);
 pipe([x,.88,a+.017],[x,1.052,a+.017],.022,bronze);
 curve(22,t=>[x,1.052+.123*Math.sin(pi*t),a+.14-.123*Math.cos(pi*t)],.022,bronze);
 pipe([x,.926,a+.017],[x+.067,.958,a+.045],.012,bronze);
 // Backlit rim, thin reflector, metal stand-off.
 const y=1.548,radius=Math.min(.348,(split-l)/2-.048);
 const mount=mirrorBacking(root,root.userData.mirrorAccess,s);
 const casing=batch(mount,s,'Корпус зеркала','METAL');
 casing.disc(modern?enamel:ink,x,y,a+.024,radius,.045,pi/2);
 casing.disc(0xffe6b2,x,y,a+.052,radius-.006,.012,pi/2,'glow');
 for(const mesh of casing.add().children)mesh.userData.skipDensity=true;
 const lamp=batch(mount,s,'Зеркало с подсветкой','METAL');
 lamp.disc(0xc9d1c9,x,y,a+.066,radius-.016,.015,pi/2);
 root.userData.mirror={at:[s*x,y,a+.074],radius:radius-.018,open:0};
 Object.assign(lamp.add().children[0].material,{metalness:.93,roughness:.095,envMapIntensity:1.04});
 trim(ink,l+.071,.877,a+.24,.142,.017,.24,0,0,0,'metal');
 bottle(fixtures,l+.075,.886,a+.24,.153);
 fixtures.add();
 if(wcFace!=null)wallWC(root,s,wcFace,b-.318,modern);
}

export function wallWC(root,s,l,wc,modern,linen=true){
 const fixtures=batch(root,s,'Подвесной унитаз',modern?'LAMINATE':'STONE');
 const {disc,pipe,trim,pad}=fixtures;
 if(modern){
  sidePlate(root,'Инсталляция',enamel,s,l+.038,.517,wc,.53,.984,.084,.076);
  sidePlate(root,'Панель смыва',ink,s,l+.079,.869,wc,.215,.106,.052,.006);
  for(const k of [-1,1]){
   const d=k===1?.069:.049;
   sidePlate(root,'Клавиша смыва',k===1?paper:ash,s,l+.085,.869,wc+.046*k,d,d,d/2,.006);
  }
  trim(paper,l+.175,.303,wc,.197,.193,.279);
  horizontal(root,'Чаша инсталляции',paper,s*(l+.314),.291,wc,.492,.327,.16,.212);
  horizontal(root,'Углубление чаши',0x82948c,s*(l+.333),.399,wc,.402,.264,.132,.006);
  horizontal(root,'Контур сиденья',enamel,s*(l+.317),.411,wc,.49,.332,.165,.018,.046);
  horizontal(root,'Сиденье инсталляции',0xf7f1e4,s*(l+.317),.437,wc,.492,.334,.166,.034,.044);
  horizontal(root,'Полка инсталляции',ash,s*(l+.065),1.019,wc,.13,.542,.054,.021);
 }else{
  trim(0x474039,l+.038,.517,wc,.076,.984,.53);
  trim(ink,l+.08,.871,wc,.008,.135,.211,0,0,0,'metal');
  for(const k of [-1,1])trim(bronze,l+.086,.871,wc+.047*k,.005,k>0?.062:.04,.067,0,0,0,'metal');
  trim(0xe4ddcd,l+.19,.313,wc,.244,.21,.328);
  disc(0xe4ddcd,l+.356,.3,wc,.205,.226,0,'matte',.17);
  disc(0x524c44,l+.313,.417,wc,.25,.012,0,'matte',.168);
  disc(0xf5ebda,l+.317,.439,wc,.246,.035,0,'matte',.17);
  trim(0x292724,l+.065,1.019,wc,.13,.021,.542);
 }
 if(linen)for(let i=0;i<3;i++)pad(i===1?0xb3a38e:cream,l+.078,1.049+i*.038,wc+.079,.151,.039,.249,0,i*.025);
 pipe([l,.591,wc-.364],[l+.092,.591,wc-.364],.016,bronze);
 disc(cream,l+.092,.591,wc-.448,.056,.112,pi/2,'matte');
 pipe([l+.092,.591,wc-.364],[l+.092,.591,wc-.521],.018,bronze);
 fixtures.add();
}

function showerScreen(root,s,split,a,length){
 const z=a+length/2,y=1.002,h=1.954,corner=.113;
 sidePlate(root,'Окантовка душа',enamel,s,split,y,z,length,h,corner,.023,.022);
 sidePlate(root,'Кромка ограждения',paper,s,split-.012,y,z,length-.008,h-.008,corner-.004,.002,.012);
 const panel=sidePlate(root,'Душевое стекло',0xb7d2ca,s,split,y,z,length-.044,h-.044,corner-.022,.008);
 const flutes=batch(root,s,'Рифление стекла','LAMINATE');
 const n=Math.floor((length-.066)/.022);
 for(let i=0;i<n;i++){
  const u=(i-(n-1)/2)*.022;
  const dx=Math.max(0,Math.abs(u)+.004-length/2+corner);
  const drop=corner-Math.sqrt(Math.max(0,(corner-.024)**2-dx**2));
  flutes.trim(0xe4ebe2,split-.005,y,z+u,.002,h-drop*2,.005);
 }
 for(const mesh of [panel,...flutes.add().children]){
  Object.assign(mesh.material,{transparent:true,opacity:mesh===panel?.23:.36,roughness:.29,
   metalness:.04,depthWrite:false,envMapIntensity:.56});
  mesh.castShadow=false;mesh.renderOrder=mesh===panel?1:2;
 }
 const seal=batch(root,s,'Опоры душевого стекла','METAL');
 for(const v of [.173,1.825])seal.trim(bronze,split,v,a+.021,.032,.066,.042,0,0,0,'metal');
 for(const u of [.142,length-.142])seal.trim(bronze,split,.042,a+u,.032,.034,.059,0,0,0,'metal');
 seal.add();
}

function showerShelves(root,s,slots,modern){
 if(!slots.length)return;
 const kit=batch(root,s,'Вертикальные ниши душа',modern?'LAMINATE':'STONE');
 const {box,trim,disc}=kit;
 for(const [i,q] of slots.entries()){
  const {w,board:t,depth:d,low,top,shelves,box:[,,rear,a]}=q;
  const x=s*q.x,h=top-low,y=(low+top)/2,inner=w-t*2;
  box(modern?enamel:stone,x,y,rear+t/2,w,h,t);
  for(const side of [-1,1])box(modern?paper:cream,x+side*(w-t)/2,y,a-(d-t)/2,t,h,d-t);
  for(const level of [...shelves,top])box(modern?paper:cream,x,level-t/2,a-(d-t)/2,inner,t,d-t);
  facePlate(root,'Откос душевой ниши',modern?enamel:ink,q.x,y,a+.002,w+.014,h+.014,.032,.004,.014);
  for(const [j,base] of shelves.entries()){
   const z=a-Math.min(.087,(d-t)/2);
   const span=shelves[1]-shelves[0];
   trim(bronze,x,base+.009,a-.01,inner,.016,.009,0,0,0,'metal');
   box(light,x,base+span-t-.002,a-.029,inner-.009,.004,.012,0,0,0,'glow');
   if((i+j)%3===1){
    for(let k=0;k<2;k++){
     disc(k?enamel:0xa87c59,x,base+.033+.071*k,z,.043,.066,0,'matte');
     disc(k?bronze:ink,x,base+.069+.071*k,z,.044,.008);
    }
   }else if(inner>.147){
    for(const dir of [-1,1])bottle(kit,x+dir*.038,base,z,dir===1?.172:.137);
   }else bottle(kit,x,base,z,.173);
  }
 }
 kit.add();
}

function shower(root,s,split,r,a,b,tub,modern,length,slots,privateRoom=false){
 const fixtures=batch(root,s,'Душ и трап',modern?'LAMINATE':'STONE');
 const {disc,pipe,trim,box,curve}=fixtures;
 const rail=(split+r)/2;
 const reach=privateRoom?.505:Math.min(.395,b-a-.55);
 const end=a+length;
 if(modern&&tub){
  const width=Math.min(.79,r-split-.055),z=a+.847;
  horizontal(root,'Цоколь ванны',enamel,s*rail,.094,z,width-.036,1.608,.196,.137);
  horizontal(root,'Ванна с радиусным торцом',paper,s*rail,.349,z,width,1.65,.206,.373,.068);
  horizontal(root,'Борт ванны',0xf3efe4,s*rail,.548,z,width+.005,1.655,.208,.025,.079);
  disc(ink,rail,.164,a+.253,.034,.003);
  pipe([rail,.69,a+.009],[rail,.69,a+.254],.031,bronze);
 }else if(tub){
  // The tub replaces the shower tray. Retain the shower, mixer and
  // splash panel at the same end. A full-width landing stays at the door.
  const width=Math.min(.79,r-split-.055),h=.548,porcelain=0xe6dfd3;
  trim(porcelain,rail,.102,a+.847,width,.146,1.65);
  for(const sign of [-1,1]){
   const x=rail+sign*(width/2-.034);
   trim(porcelain,x,.34,a+.847,.067,.417,1.65);
   trim(porcelain,x,h,a+.847,.08,.029,1.65);
   trim(porcelain,rail,.357,a+.847+sign*.764,width-.133,.417,.088,sign*.107);
  }
  disc(0x5b5550,rail,.177,a+.253,.034,.006);
  pipe([rail,.69,a+.035],[rail,.69,a+.254],.031,bronze);
 }else if(modern){
  horizontal(root,'Поддон душа',0x909e91,s*rail,.027,a+length/2,r-split-.062,length-.018,.104,.004);
  horizontal(root,'Кант поддона',enamel,s*rail,.0295,a+length/2,r-split-.071,length-.027,.1,.001,.012);
  horizontal(root,'Слив душа',ink,s*rail,.03,a+.091,.548,.045,.022,.002);
  for(let i=-5;i<=5;i++)box(ash,rail+i*.045,.032,a+.091,.038,.002,.032,0,0,0,'metal');
 }else{
  box(0x393631,rail,.026,a+.091,.55,.002,.048);
  for(let i=-5;i<=5;i++)box(0xa6a39a,rail+i*.049,.027,a+.091,.045,.002,.042,0,0,0,'metal');
 }
 if(modern){
  if(!privateRoom)showerScreen(root,s,split,a,length);
  facePlate(root,'Панель стойки душа',enamel,s*rail,1.203,a+.004,.455,1.45,.19,.008);
  facePlate(root,'Свет в обкладке душа',light,s*rail,1.203,a+.009,.422,1.416,.175,.002,.006,true);
  facePlate(root,'Обкладка душа',ash,s*rail,1.203,a+.009,.449,1.444,.188,.002,.012);
  facePlate(root,'Термостат душа',paper,s*rail,.892,a+.107,.369,.084,.042,.053);
  for(const u of [-.118,.118]){
   disc(ink,rail+u,.892,a+.145,.033,.023,pi/2);
   disc(u<0?enamel:vermillion,rail+u,.892,a+.157,.023,.003,pi/2);
   trim(paper,rail+u,.904,a+.159,.003,.018,.002);
  }
 }else if(!privateRoom){
  for(const z of [a+.014,end-.014])trim(ink,split,1.002,z,.029,1.954,.028,0,0,0,'metal');
  for(const h of [.037,1.967])trim(ink,split,h,a+length/2,.029,.024,length,0,0,0,'metal');
  const glass=batch(root,s,'Душевое стекло','STONE');
  glass.box(0xc9d7d0,split,1.002,a+length/2,.009,1.906,length-.056);
  const panel=glass.add().children[0];
  Object.assign(panel.material,{transparent:true,opacity:.115,roughness:.085,metalness:.21,depthWrite:false});
  panel.castShadow=false;
 }
 // Exposed riser, returned hose and a rain head above the 2 m clear band.
 const line=modern?bronze:ink,top=privateRoom?2.050:2.035,lift=privateRoom?.032:0;
 pipe([rail,.896,a+.118],[rail,top,a+.118],.025,line);
 for(const h of [.967,1.797])pipe([rail,h,a+(modern?.014:0)],[rail,h,a+.118],.049);
 pipe([rail,top,a+.118],[rail,top,a+reach],.024,line);
 disc(modern?enamel:ink,rail,2.015+lift,a+reach,.148,.019);
 if(modern)disc(bronze,rail,2.007+lift,a+reach,.139,.004);
 for(const n of [6,12,18,24])for(let i=0;i<n;i++){
  const t=i*2*pi/n;
  box(0xb2a58d,rail+n*.0052*Math.sin(t),2.004+lift,a+reach+n*.0052*Math.cos(t),.005,.004,.005,0,0,0,'metal');
 }
 if(!modern)pipe([rail-.146,.892,a+.107],[rail+.146,.892,a+.107],.053);
 for(const u of [-.118,.118])pipe([rail+u,.892,a+(modern?.014:0)],[rail+u,.892,a+.107],.039);
 curve(32,t=>[rail-.113-.081*Math.sin(t*pi)+.059*t,.875+.423*t-2.27*t*(1-t),a+.11+.077*Math.sin(pi*t)],.012);
 pipe([rail-.054,1.298,a+.11],[rail-.054,1.498,a+.196],.023);
 pipe([rail,1.357,a+.118],[rail-.054,1.357,a+.134],.034);
 disc(modern?paper:ink,rail-.054,1.505,a+.196,.058,.031,2.17);
 if(slots.length)showerShelves(root,s,slots,modern);
 else{
  if(modern)horizontal(root,'Полка душа',ash,s*(r-.071),1.101,a+.303,.142,.287,.053,.019);
  else trim(ink,r-.071,1.101,a+.303,.142,.019,.287,0,0,0,'metal');
  for(const [d,h] of [[.24,.146],[.352,.183]])bottle(fixtures,r-.064,1.111,a+d,h);
 }
 fixtures.add();
}

// The return is a real two-track pocket. The leaves travel along the
// partition, so neither the basin nor an occupied cabin needs a swing arc.
function cabinDoor(root,q,modern){
 const {side,inner,door:{key,box:[,,start,end],pocket,top}}=q;
 const center=inner-.0325,step=(end-start)/2;
 const frame=batch(root,side,'Пенал · '+key,'WOOD');
 for(const x of [center-.027,center+.027])
  frame.box(modern?enamel:ply,x,(top+.017)/2,(start+pocket)/2,.011,top-.017,start-pocket);
 frame.box(ink,center,top+.001,(pocket+end)/2,.065,.002,end-pocket);
 frame.box(stone,center,.021,(start+end)/2,.065,.008,end-start);
 frame.add();
 for(let i=0;i<2;i++){
  const track=new T.Group();
  track.position.x=side*(center+(i?-.01:.01));
  track.rotation.y=-side*pi/2;
  root.add(track);
  const leaf=batch(track,side,'Полотно · '+key,'WOOD');
  const z=start+(i+.5)*step,overlap=i?.006:0;
  leaf.box(modern?ash:ply,z-overlap/2,1.025,0,step+overlap,1.992,.014);
  for(const u of [z-step/2+.002,z+step/2-.002])leaf.trim(ink,u,1.025,0,.004,1.992,.015);
  if(i)for(const d of [-1,1])leaf.trim(ink,end-.054,.976,d*.0085,.027,.161,.003,0,0,0,'metal');
  const group=leaf.add();
  if(modern)bathPanel(group,side*z,0,step,.014);
  Object.assign(group.userData,{bathDoor:key,slideX:-side*(step*(i+1)+.003)});
 }
}

function familyRooms(root,plan,f,modern){
 const [wc,spray]=f.wings;
 const tile=modern?enamel:stone;
 const finishes=new Map();
 // Open shelves and the shower seat run all the way to the lining.
 // Their varying depths do not count as extra standing floor or litres.
 function cut(name,q,l,r,a,b,lo,hi,color=tile){
  const g=fittedSolid(plan,mirror(q.side,[l,r,a,b]),lo,hi);
  if(!g.attributes.position.count){g.dispose();return}
  if(!finishes.has(color))finishes.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
  const mesh=new T.Mesh(g,finishes.get(color));
  mesh.name=name;mesh.userData.finish=color===ply?'WOOD':'STONE';
  mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 }
 for(const q of f.wings){
  cabinDoor(root,q,modern);
  const {inner:u,front,end,b}=q,v=q===wc?end:50;
  const rear=q===wc?q.a-.015:-50;
  cut('Основание кабины',q,u,v,rear,front,0,.017,ply);
  cut('Пол кабины',q,u,v,rear,b,.017,.025,modern?0xacae9e:stone);
  cut('Потолок кабины',q,u,v,-50,front,soffit-.035,soffit,ply);
  cut('Торец кабины',q,u,v,b,front,.017,soffit-.035);
  const rail=batch(root,q.side,'Свет в кабине','METAL');
  rail.trim(ink,(u+end)/2,2.053,b-.037,end-u-.073,.024,.069);
  rail.box(light,(u+end)/2,2.037,b-.037,end-u-.098,.008,.022,0,0,0,'glow');
  rail.add();
 }
 // The kitchen duct stays outside the cistern wall. The washer is set
 // into the rear rack and faces the clear floor beside the WC.
 const slot={start:f.wcCenter[1]-.31,end:f.wcCenter[1]+.186,low:1.209,top:1.697};
 around(-50,wc.front,.017,soffit,slot,(a,b,lo,hi)=>
  cut('Стена инсталляции',wc,wc.end,wc.end+.065,a,b,lo,hi));
 for(const y of [slot.low,(slot.low+slot.top)/2,slot.top-.018])
  cut('Ниша над инсталляцией',wc,wc.end,50,slot.start,slot.end,y,y+.018,ply);
 wallWC(root,-wc.side,-wc.end,f.wcCenter[1],modern);
 const rack=wc.a-.015;
 if(f.machine||f.filters)roomFixtures(root,plan,{name:'utility',side:wc.side,machine:f.machine,filters:f.filters,rows:[],
  inner:wc.inner,wall:wc.inner+(f.machine?.w??0)+.033,access:'bath'});
 const edge=wc.inner+(f.machine?f.machine.w+.033:0);
 let low=0;
 for(const y of [.924,1.263,1.602,1.941]){
  cut('Боковина постирочной',wc,edge,edge+.018,-50,rack,low,y,ply);
  cut('Открытая полка постирочной',wc,wc.inner,wc.end,-50,rack,y,y+.022,ply);
  low=y+.022;
 }
 for(const y of [.18,.52])cut('Полка под скатом',wc,edge+.018,wc.end,-50,rack,y,y+.025,ply);
 // A narrow service panel supports the shower. The flanking niches
 // reach the tapered rear facet rather than sealing off a second void.
 const {inner:u,end:v,a,b}=spray,rail=(u+v)/2;
 cut('Стена душевой стойки',spray,rail-.24,rail+.24,a-.04,a,.025,soffit-.035);
 for(const [left,right] of [[u,rail-.24],[rail+.24,v]]){
  for(const y of [.31,.675,1.04,1.405,1.77])cut('Угловая полка душа',spray,left,right,-50,a,y,y+.019);
 }
 cut('Полка под сиденьем',spray,v,50,a+.024,b-.024,.173,.194);
 for(const z of [a,b-.024])cut('Опора сиденья',spray,v,50,z,z+.024,.025,.423);
 cut('Верх сиденья',spray,v,50,-50,b,.423,.451,modern?ash:ply);
 shower(root,spray.side,u,v,a,b,false,modern,b-a,[],true);
 Object.assign(root.userData,{view:f.view,wcView:f.wcView,showerView:f.showerView});
}

// Keep the doorway, cabinet edges and the wall chase on the exact datums
// of the calculated core. Only the space behind the service partition
// changes with a clipped, non-rectangular rear wall.
export function spaceBath(plan){
 const root=new T.Group();
 root.name='Санузел';
 const {s,L,R,A,B,l,r,a,b,split}=wetRoom(plan),modern=capsule(plan);
 const family=plan.best.familyBath;
 const slots=root.userData.recesses=bathRecesses(plan);
 const holes=Object.fromEntries(slots.map(q=>[q.wall,q]));
 if(family)for(const q of family.doors)holes[q.side*s]={start:q.pocket,end:q.box[3],low:.017,top:q.top+.002};
 const wings=plan.best.services?.rooms?.filter(q=>q.access==='bath')??[];
 for(const wing of wings){
  const side=wing.side*s;
  extension(root,wing,holes[side],modern);
  holes[side]=wing.opening;
 }
 const q=root.userData.mirrorAccess=mirrorAccess(plan);
 const showerSlots=root.userData.showerNiches=family?[]:plan.best.services?.showerNiches??showerRecesses(plan);
 holes.back=[...showerSlots];
 if(q)holes.back.push({start:s*q.x-q.w/2-.012,end:s*q.x+q.w/2+.012,
  low:q.y-q.h/2-.012,top:q.y+q.h/2+.012});
 shell(root,plan,L,R,A,B,holes);
 lining(root,s,l,r,a,b,holes,modern,!!family);
 const wet=wings.find(q=>q.name==='utility');
 vanity(root,s,l,split,a,b,modern,family?null:wet?-wet.wall:l);
 if(family){
  familyRooms(root,plan,family,modern);
  root.userData.lamp=[s*(l+r)/2,1.908,a+.245];
  root.updateMatrixWorld(true);
  return root;
 }
 const length=plan.best.showerLength??Math.min(.82,b-a-.59);
 shower(root,s,split,r,a,b,plan.best.tub,modern,length,showerSlots);
 const center=(l+r)/2;
 root.userData.view={eye:[s*(split-.118),1.395,b-.081],target:[s*center,1.154,a+.025],fov:83};
 root.userData.showerView=plan.best.services?.showerView??
  {eye:[s*((split+r)/2),1.43,b-.277],target:[s*((split+r)/2),1.24,a+.023],fov:77};
 root.userData.lamp=[s*center,1.908,a+.245];
 root.updateMatrixWorld(true);
 return root;
}
