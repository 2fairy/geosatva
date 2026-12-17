import * as T from 'three';
import {gasCase} from './space-stack.js';
import {stoveOutlet} from './space-flue.js';
import {component} from './model-details.js';
import {props} from './site-props.js';

// Visual envelopes only. The plan owns the reservations and their orientation.
// Each appliance faces local +Z, with model dimensions in metres.
function panel(root,color,x,y,z,w,h,d,bevel,finish='METAL'){
 const material=new T.MeshStandardMaterial({color,roughness:.55,metalness:finish==='METAL'?.26:0});
 const mesh=new T.Mesh(component('stock',w,h,d,bevel),material);
 mesh.position.set(x,y,z);
 mesh.userData.finish=finish;
 mesh.castShadow=mesh.receiveShadow=true;
 root.add(mesh);
 return mesh;
}
function fittings(root){
 const {part,build}=props('Детали корпуса');
 const bar=(color,x,y,z,w,h,d)=>part('stock',color,x,y,z,w,h,d,0,0,0,'metal');
 const circle=(color,x,y,z,r,d)=>part('barrel',color,x,y,z,r,d,r,Math.PI/2,0,0,'metal');
 function add(){
  const parts=build();
  for(const mesh of parts.children)mesh.userData.finish='METAL';
  root.add(parts);
 }
 return {bar,circle,add};
}

const graphite=0x323234,black=0x171719,nickel=0xaea69a;
function stove(slot,width,depth){
 const base=panel(slot,0x686460,0,.005,0,width-.016,.01,depth-.016,.003,'STONE');
 base.name='Каменная подложка';
 const body=new T.Group();
 body.name='Печь';body.position.y=.01;slot.add(body);
 const {bar,add}=fittings(body);
 // A recessed lower skirt, a rolled outer jacket and a closed top plate.
 panel(body,black,0,.027,-.012,.446,.054,.369,.014);
 panel(body,graphite,0,.542,-.0375,.486,.982,.365,.039);
 panel(body,black,0,1.035,-.01,.466,.012,.39,.005);
 panel(body,0x424143,0,stoveOutlet.height-body.position.y-.0125,-.01,.495,.025,.414,.01);
 for(const side of [-1,1]){
  bar(0x282728,side*.215,.54,.146,.039,.965,.042);
  for(let i=0;i<8;i++)bar(black,side*.243,.924+i*.009,-.058,.001,.004,.161);
 }
 // Closed ash drawer, a recessed pull, and the negative seam above it.
 panel(body,0x2a292b,0,.227,.162,.384,.33,.045,.009);
 bar(black,0,.362,.185,.161,.021,.005);
 bar(0x484645,0,.37,.192,.166,.008,.016);
 for(let i=0;i<4;i++)bar(black,0,.399+i*.007,.164,.381,.004,.038);
 // Recessed ribbed back and a tinted, unlit glazed door.
 bar(black,0,.699,.148,.394,.522,.008);
 for(let i=-9;i<=9;i++)bar(0x504b46,i*.018,.694,.157,.012,.412,.009);
 for(const side of [-1,1]){
  bar(graphite,side*.185,.699,.172,.037,.522,.043);
  bar(graphite,0,.699+side*.241,.172,.337,.04,.043);
  bar(0x64605a,side*.166,.699,.185,.002,.438,.005);
 }
 for(let i=0;i<3;i++)bar(0x454448,0,.498+.013*i,.173,.332,.008,.012);
 const pane=panel(body,0x43515a,0,.699,.185,.33,.437,.005,.001);
 Object.assign(pane.material,{transparent:true,opacity:.35,roughness:.085,metalness:.37,depthWrite:false});
 pane.castShadow=false;
 for(const y of [.548,.817])bar(0x797470,.188,y,.201,.015,.017,.024);
 bar(0x494748,.188,.6825,.211,.018,.288,.018);
 for(let i=0;i<5;i++)bar(black,0,.97+i*.01,.161,.376,.004,.037);
 add();
}

function boiler(slot,depth){
 const body=new T.Group();
 body.name='Электрокотёл';body.position.set(0,1,-depth/2);slot.add(body);
 const {bar,circle,add}=fittings(body);
 // The origin is at the lower back edge. The knob is part of the depth.
 panel(body,0xcac8c2,0,.3875,.108,.426,.775,.216,.009);
 panel(body,0x4c4945,0,.3875,.217,.42,.748,.006,.003);
 panel(body,0xedece7,0,.3875,.2315,.43,.758,.023,.007);
 for(const side of [-1,1]){
  for(let i=0;i<8;i++)bar(0x514f50,side*.213,.05+i*.009,.091,.001,.004,.11);
  circle(nickel,side*.185,.036,.244,.004,.002);
 }
 panel(body,graphite,0,.541,.246,.279,.098,.006,.003);
 panel(body,0x161e21,-.055,.542,.25,.121,.053,.003,.001);
 for(let i=0;i<2;i++){
  const y=.527+i*.029;
  circle(0x686865,.039,y,.251,.011,.004);
  bar(nickel,.039,y,.253,.009,.0015,.001);
  if(i)bar(nickel,.039,y,.253,.0015,.009,.001);
 }
 circle(nickel,.093,.541,.252,.029,.006);
 circle(0x474648,.093,.541,.2575,.025,.005);
 bar(0xe4ddca,.093,.559,.259,.002,.008,.002);
 add();
}

export function spaceHeating(plan){
 const root=new T.Group(),source=plan.settings?.boiler;
 root.name='Резервы отопления';
 for(const key of ['stove','boiler']){
  const item=plan.best[key];
  if(!item)continue;
  if(key==='stove'&&source==='wood'&&plan.best.flue?.kind!=='wood')continue;
  if(source&&(key==='stove'?source!=='wood':source!=='gas'&&source!=='electric'))continue;
  const {box:[l,r,a,b],face:[nx,nz]}=item;
  const slot=new T.Group();
  slot.name=key==='stove'?'Место для печи':'Место для котла';
  slot.position.set((l+r)/2,0,(a+b)/2);
  slot.rotation.y=Math.atan2(nx,nz);
  const depth=nx?r-l:b-a;
  if(key==='stove')stove(slot,nx?b-a:r-l,depth);
  else if(source==='electric')boiler(slot,depth);
  else if(plan.best.flue?.kind==='gas')gasCase(slot,depth);
  else if(!source)boiler(slot,depth);
  else continue;
  root.add(slot);
 }
 root.updateMatrixWorld(true);
 return root;
}
