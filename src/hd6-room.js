import {dressRoom} from './hd6-surfaces.js';
import {fittings} from './room-fittings.js';
import * as T from 'three';
import {props} from './site-props.js';
import {kitchen} from './hd6-kitchen.js';
import {bath} from './hd6-bath.js';
import {lounge} from './hd6-lounge.js';
import {joinery} from './hd6-joinery.js';
import {roomPlan} from './hd6-layout.js';
import {component} from './model-details.js';

function loft({ladder:z}){
 const {part,build,at}=props('Антресоль');
 const oak=0xae7951,iron=0x43372e,linen=0xead8b8;
 const box=(...a)=>part('stock',...a),pad=(...a)=>part('upholstery',...a);
 pad(linen,0,2.285,z-1.08,1.71,.222,2.04);
 for(const s of [-1,1]){
  pad(0xffefd7,s*.409,2.485,z-1.79,.746,.184,.415,.14,s*.043);
  box(oak,s*.84,2.37,z-1.89,.054,.4,.32);
 }
 pad(0xb78a60,0,2.449,z-.826,1.76,.154,1.43);
 pad(0xcfaa82,0,2.53,z-1.46,1.77,.092,.225);
 for(let i=0;i<15;i++)pad(i%2?0x667463:0x788572,0,2.546,z-.3-i*.026,1.79,.045,.033);
 // Linen piping and a reading lamp anchored to the side of the loft.
 for(let i=0;i<38;i++)box(0xc9ae87,(i-18.5)*.045,2.52,z-.274,.009,.014,.078,.2);
 // A compact stove surround, separate from the interactive hob.
 at(-2.2,0,z+.31,.0,()=>{
  box(iron,0,.62,0,.78,1.22,.52);
  box(0x231e1a,0,.53,.27,.68,.69,.038);
  for(let i=0;i<5;i++){
   const x=(i-2)*.103;
   box(0x5d3522,x,.244,.319,.092,.101,.122,0,0,.2*Math.sin(i));
   pad(0xf49336,x,.316,.305,.064,.05+.08*Math.abs(Math.sin(i)),.035,0,0,.18*Math.cos(i),'glow');
  }
  for(const x of [-.35,.35])box(iron,x,.53,.311,.035,.76,.06);
  for(const y of [.17,.9])box(iron,0,y,.311,.73,.038,.06);
  box(iron,0,1.26,0,.83,.09,.57);
  part('barrel',iron,0,1.675,-.124,.087,.746,.087);
  for(let i=0;i<6;i++)pad(0xff9825,(i-2.5)*.084,.426,.31,.069,.17+.15*Math.sin(i*.61),.043,0,0,.22*Math.sin(i),'glow');
 });
 return build();
}

export function furnishedRoom(model,yaw){
 const plan=roomPlan(model,yaw),{right,rear,ladder,sofaX,back,bathX,ladderX}=plan;
 const root=new T.Group();root.name='Интерьер HD6';root.rotation.y=yaw;
 const add=(g,x,z,a=0)=>{g.position.set(x,0,z);g.rotation.y=a;root.add(g);return g};
 add(kitchen(),right,0,-Math.PI/2);
 add(lounge(),sofaX,back+.45);
 add(bath(),bathX,rear,Math.PI/2);
 root.add(loft(plan),joinery(plan),fittings(plan));
 const surfaces=dressRoom(root);
 // A static key from the window. Render its depth only once for this layout.
 const key=new T.SpotLight(0xffe6c6,13,6,1.04,.78,1.65);
 key.position.set(-1.35,2.79,1.65);key.target.position.set(.32,.68,-.46);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);
 Object.assign(key.shadow,{bias:-.00032,normalBias:.012,radius:3.4,autoUpdate:false,needsUpdate:true});
 key.shadow.camera.near=.35;
 root.add(key,key.target);
 for(const [x,y,z,power] of [[bathX+.46,1.63,rear,1.45],[-1.11,2.68,ladder-1.82,.54],[1.11,2.68,ladder-1.82,.54],[sofaX,1.58,-.26,.33],[-1.35,1.13,.81,.74],[right-.37,1.54,.22,.62]]){
  const light=new T.PointLight(0xffcf95,power,4,1.65);light.position.set(x,y,z);root.add(light);
 }
 const targets=[];
 function target(id,x,y,z,w,h,d){
  const centre=new T.Vector3(x,y,z);
  const object=new T.Group();object.name=id;root.add(object);
  targets.push({id,centre,box:new T.Box3().setFromCenterAndSize(centre,new T.Vector3(w,h,d)),object});
  return object;
 }
 const hob=target('stove',right,.93,-.75,.73,.31,.69);
 const heat=new T.MeshBasicMaterial({color:0xff491b});
 for(const [u,v,r] of [[-.895,.076,.105],[-.895,-.133,.082],[-.59,-.112,.102],[-.59,.09,.074]]){
  const ring=new T.Mesh(component('barrel',r,.005,r),heat);
  ring.position.set(right-v,.926,u);hob.add(ring);
  const centre=new T.Mesh(component('barrel',r*.82,.006,r*.82),new T.MeshStandardMaterial({color:0x491704,emissive:0x962801}));
  centre.position.set(right-v,.928,u);hob.add(centre);
 }
 const glow=new T.PointLight(0xff5d1e,.22,1);glow.position.set(right,1.04,-.74);hob.add(glow);
 function flow(id,x,z,top,bottom,count){
  const shower=count>1;
  const g=target(id,x,(top+bottom)/2,z,shower?.94:.6,shower?1.98:.67,shower?.82:.61);
  const water=new T.MeshStandardMaterial({color:0xafefff,emissive:0x426876,roughness:.12,transparent:true,opacity:.76,depthWrite:false});
  const jets=new T.InstancedMesh(component('floret'),water,count);
  const pose=new T.Matrix4(),vector=new T.Vector3();
  for(let i=0;i<count;i++){
   const a=i*2.4,r=Math.sqrt(i/count)*.121,t=shower?.005:.014;
   jets.setMatrixAt(i,pose.makeScale(t,top-bottom,t).setPosition(x+r*Math.sin(a),(top+bottom)/2,z+r*Math.cos(a)));
  }
  g.add(jets);
  const drops=new T.InstancedMesh(component('floret'),new T.MeshBasicMaterial({color:0xd9faff}),count*6);
  drops.frustumCulled=false;g.add(drops);
  g.userData.tick=time=>{
   for(let i=0;i<drops.count;i++){
    const j=i%count,a=j*2.4,r=Math.sqrt(j/count)*.121,f=(time*.0017+i*.618)%1;
    const t=shower?.007:.016;
    vector.set(x+r*Math.sin(a),top-(top-bottom)*f*f,z+r*Math.cos(a));
    drops.setMatrixAt(i,pose.makeScale(t,.009+.04*f,t).setPosition(vector));
   }
   drops.instanceMatrix.needsUpdate=true;
  };
 }
 flow('sink',right-.02,.73,1.196,.745,1);
 flow('basin',bathX-.17,rear+.61,1.075,.777,1);
 flow('shower',bathX-.06,rear-.61,1.89,.048,19);
 target('bed',ladderX,1.15,ladder+.13,.75,2.3,.44);
 for(const t of targets)t.object.visible=false;
 root.updateMatrixWorld(true);
 return {root,plan,targets,attachFloor:surfaces.attachFloor,dispose(){
  surfaces.dispose();key.dispose();
  root.removeFromParent();
  const materials=new Set();
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();if(o.material)materials.add(o.material)});
  for(const mat of materials)mat.dispose();
 }};
}
