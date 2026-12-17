import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {capsule,paper,ash,ink,light} from './space-capsule.js';
import {pillow} from './space-fabric.js';
import {sofaReturn,foldingBack,moveReturn} from './space-sofa-return.js';
export {sofaReturn} from './space-sofa-return.js';

// Project a bevelled six-sided Sculta cushion onto the six measured
// stations. Keep all original top, side and underside triangles.
export function cushionGeometry(outline){
 const geometry=component('seatPad'),a=geometry.attributes.position;
 const center=outline.reduce(([x,z],[u,v])=>[x+u/6,z+v/6],[0,0]);
 const step=Math.PI/3;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=-a.getZ(i),theta=(Math.atan2(z,x)+2*Math.PI)%(2*Math.PI);
  const j=Math.floor(theta/step)%6,t=theta-j*step;
  const length=Math.hypot(x,z)/Math.sin(step),v=length*Math.sin(t),u=length*Math.sin(step-t);
  const l=outline[j],r=outline[(j+1)%6],w=1-u-v;
  a.setXYZ(i,w*center[0]+u*l[0]+v*r[0],.35+a.getY(i)*.16,-w*center[1]-u*l[1]-v*r[1]);
 }
 geometry.deleteAttribute('uv');geometry.computeVertexNormals();
 return geometry;
}

function fabric(root,g,color){
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.92}));
 mesh.name='Диван';mesh.userData.finish='FABRIC';
 mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
 return mesh;
}
function pad(root,m,accent,color){
 const {l,r,width:w,back:[a,b],outline}=m;
 const slope=(b-a)/w;
 fabric(root,cushionGeometry(outline),color);
 // The separate, raked back is cut on the same bias as the cushion.
 const g=component('upholstery'),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=(l+r)/2+p.getX(i)*(w-.018),y=p.getY(i);
  p.setXYZ(i,x,.634+y*.404,-a-(x-l)*slope+.103+p.getZ(i)*.139-.056*y);
 }
 g.deleteAttribute('uv');g.computeVertexNormals();return fabric(root,g,accent);
}

// Three independent pieces of joinery per bay. The rear infill is scribed
// separately. The rectangular core takes conventional straight hardware.
export function sectional(group,plan){
 const {modules,width,side}=plan.best.sofa,modern=capsule(plan);
 const body=props('Корпуса дивана'),trays=props('Ящики для белья'),rest=props('Опора спального места');
 const day=new T.Group();day.name='Съёмные модули';day.userData.sofaDay=true;
 const face=modern?paper:0xb1805c,inside=modern?ash:0xab764f,trim=modern?ink:0x493227;
 const end=width/2;
 const study=sofaReturn(group,plan,{podium:false});
 const folds=i=>study?.boxes.some(q=>q.i===i);
 for(const [i,m] of modules.entries()){
  const x=(m.l+m.r)/2,w=m.width-.006,drawer=m.drawer;
  const [u,d,h]=drawer;
  const frame=(color,y,z,a,b,c)=>body.part('stem',color,x,y,-z,a,b,c);
  frame(trim,.027,.29,w-.07,.054,.428);
  frame(inside,.063,.272,w,.018,.508);
  frame(inside,.261,.271,w,.018,.518);
  frame(trim,.153,.516,w-.036,.162,.018);
  // A fixed deck with a 18 mm extension that rests on the folding feet.
  frame(trim,.226,.261,w-.036,.016,.464);
  for(const s of [-1,1]){
   const edge=x+s*(w/2-.009);
   body.part('stem',inside,edge,.162,-.272,.018,.18,.508);
   body.part('stock',trim,edge-s*.0155,.135,-.265,.013,.028,.44,0,0,0,'metal');
   trays.part('stem',inside,x+s*(u/2+.006),.15,-.267,.012,h,d);
   rest.part('stock',trim,x+s*(w/2-.054),.124,.277,.034,.248,.034,0,0,0,'metal');
   rest.part('stem',trim,x+s*(w/2-.054),.232,.139,.032,.039,.334,0,0,0,'metal');
  }
  rest.part('stock',inside,x,.261,.154,w,.018,.332);
  rest.part('stock',face,x,.236,.31,w,.032,.02);
  // A shallow linen drawer. Actual clear dimensions match the study.
  trays.part('stem',inside,x,.078,-.267,u+.024,.012,d+.024);
  for(const s of [-1,1])trays.part('stem',inside,x,.15,-.267+s*(d/2+.006),u+.024,h,.012);
  trays.part('stock',face,x,.146,-.029,w-.044,.156,.018);
  trays.part('stock',trim,x,.181,-.019,.136,.021,.005,0,0,0,'metal');
  trays.part('stock',inside,x,.19,-.015,.145,.007,.012);
  for(let j=0;j<2;j++){
   const a=x+(j-.5)*u/2;
   for(let k=0;k<3;k++){
    trays.part('upholstery',[0xe0d5bf,0xb7ada2,0x899e99,0xd5b893][(i+j+k)%4],
     a,.102+k*.037,-.238,u/2-.017,.036,.331,0,(k-1)*.025);
   }
  }
  if(modern)body.part('stem',light,x,.05,-.089,w-.08,.006,.009,0,0,0,'glow');
  const blue=plan.settings.sofaTone==='blue';
  const back=pad(day,m,blue?0x344e62:modern?0x667e79:0x65683e,
   blue?[0x50758a,0x5a8296,0x4c7188][i%3]:modern?[0x879a90,0x8d9f96,0x82968e][i%3]:0x7d7a4d);
  if(folds(i))foldingBack(group.parent??group,m,back);
 }
 for(const s of modules.length>1?[-1,1]:[side]){
  const m=s<0?modules[0]:modules.at(-1),x=s*(end-.21);
  const depth=m.back[0]+(x-m.l)/m.width*(m.back[1]-m.back[0]);
  const moving=folds(s<0?0:modules.length-1);
  if(moving&&Math.min(...m.back)<.97)continue;
  const cushion=pillow(.316,.131,.327,s===-side?(modern?0xbd613d:0xc49b70):0xece4d4,plan.seed%17+s);
  cushion.rotation.set(Math.PI/2-.32,-s*.18,s*.11,'YXZ');
  cushion.position.set(x,.586,moving?-.198:-depth+.277);
  day.add(cushion);
 }
 const chassis=body.build(),boxes=trays.build(),night=rest.build();
 chassis.name='Основание по секциям';
 boxes.userData.linenDrawer=true;
 night.userData.sofaNight=true;
 for(const mesh of boxes.children){
  mesh.userData.skipDensity=true;
  if(mesh.geometry.name==='Sculta · upholstery')mesh.userData.finish='FABRIC';
  if(modern&&mesh.geometry.name==='Sculta · stock'&&mesh.material.metalness<.4)mesh.userData.finish='LAMINATE';
 }
 for(const root of [day,night])root.traverse(o=>o.userData.skipDensity=true);
 night.visible=false;
 group.add(chassis,day,boxes,night);
 return day;
}

// The seat boxes, loose pillows and linen are separate from the fixed
// carcasses. The coffee table is outside the deployed platform.
export function setSofa(layers,state,progress=Number(!!state.drawer),open=Number(!!state.chest)){
 const night=!!(layers.guest&&state.night);
 if(layers.guest)layers.guest.visible=night;
 if(!layers.living)return;
 const raised=moveReturn(layers.living,night?0:open);
 const extension=night||raised?0:T.MathUtils.clamp(progress,0,1);
 layers.living.traverse(o=>{
  if(o.userData.sofaDay)o.visible=!night;
  if(o.userData.classicPillow)o.visible=!night&&raised<.025;
  if(o.name==='Плед')o.visible=!night&&extension<.02;
  if(o.userData.sofaNight)o.visible=night;
  if(o.userData.cellPose)o.position.fromArray(o.userData.cellPose[night?'night':'day']);
  if(o.userData.stoolAngle!==undefined)o.rotation.z=night?0:o.userData.stoolAngle;
  if(o.userData.linenDrawer)o.position.z=.295*extension;
 });
}
