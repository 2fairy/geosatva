import {Color,Group,InstancedMesh,Matrix4,Sphere,Vector3} from './three-runtime.js';
import {props} from './site-props.js';
import {capsule,paper,ash,reed,ink,enamel,vermillion} from './space-capsule.js';
import {chairPlan,chairTable,chairBounds,depth,flat,floor,pitch} from './space-chair-plan.js';
export {chairPlan};

const pi=Math.PI,arm=.19,foot=.013,brass=0xb88b52;
function parts(batch,moving=true){
 const result=batch.build();
 for(const mesh of result.children){
  mesh.name=result.name;mesh.userData.skipDensity=moving;
  if(mesh.geometry.name==='Sculta · upholstery')mesh.userData.finish='FABRIC';
 }
 return result;
}

// Two independent channels are fixed between the steel sleds. Each
// chair rests on its own runners, with room for the backrest to pass.
function cradle(c,n,tone){
 const {x,z,yaw,rail,d}=chairTable(c),tray=props('Направляющие под столом');
 for(let i=0;i<n;i++)for(const s of [-1,1]){
  const y=floor+i*pitch;
  tray.part('stock',tone,s*(rail+.111)/2,y-.006,0,rail-.111,.012,.431);
  tray.part('stem',ink,s*.155,y-.0005,0,.074,.001,.418);
  for(const sign of [-1,1]){
   const z=sign*(d-.012)*.26;
   tray.part('stock',ink,s*(rail-.004),y+.008,z,.008,.047,.024,0,0,0,'metal');
   tray.part('stock',ink,s*(rail-.03),y-.016,z,.06,.008,.024,0,0,0,'metal');
  }
 }
 const node=parts(tray,false);
 node.position.set(x,0,z);node.rotation.y=yaw;
 return node;
}

function frame(dir,wood){
 const batch=props(dir>0?'Внешняя рама':'Внутренняя рама'),{part}=batch;
 // The two X frames are in separate tracks with a 7 mm lateral gap.
 const dx=dir>0?.168:.142;
 for(const s of [-1,1]){
  part('stock',wood,s*dx,0,0,.019,.02,arm*2);
  part('stock',reed,s*(dx+.0096),0,0,.001,.009,arm*1.72);
  part('barrel',ink,s*dx,0,dir*arm,foot,.04,foot,0,0,pi/2);
 }
 part('floret',ink,0,0,dir*arm,.008,2*dx,.008,0,0,pi/2,'metal');
 part('floret',brass,0,0,-dir*arm,.007,.395,.007,0,0,pi/2,'metal');
 return parts(batch);
}

function pivot(){
 const batch=props('Ось ножек'),{part}=batch;
 for(const s of [-1,1]){
  part('floret',ink,s*.155,0,0,.006,.056,.006,0,0,pi/2,'metal');
  part('floret',brass,s*.18,0,0,.012,.005,.012,0,0,pi/2,'metal');
  part('stock',ink,s*.183,0,0,.001,.002,.009,.52,0,0,'metal');
 }
 return parts(batch);
}

function seat(wood,cloth,welt){
 const batch=props('Сиденье с ползунами'),{part}=batch;
 part('stock',wood,0,.024,0,.37,.017,.358);
 part('upholstery',cloth,0,.052,0,.364,.04,.344);
 for(const s of [-1,1]){
  // Both top pins slide in slots as the frames flatten. The walnut
  // cheeks outside the slots carry the independent backrest hinge.
  const x=s*.185;
  part('stock',wood,x,.022,0,.018,.024,.386);
  for(const end of [-1,1]){
   for(const y of [-.0115,.0115])part('stock',ink,x,y,end*.178,.012,.008,.059,0,0,0,'metal');
   for(const z of [.151,.205])part('stock',ink,x,0,end*z,.012,.02,.005,0,0,0,'metal');
  }
  part('stock',reed,s*.188,.064,-.163,.015,.099,.034);
  part('barrel',brass,s*.181,.106,-.163,.012,.041,.012,0,0,pi/2,'metal');
  part('floret',ink,s*.202,.106,-.163,.007,.003,.007,0,0,pi/2,'metal');
  part('stem',welt,0,.052,s*.172,.255,.0025,.001);
  for(let i=0;i<19;i++)part('stem',paper,(i-9)*.013,.044,s*.172,.006,.001,.0008);
 }
 // Woven pull tab, accessible from the edge of the coffee table.
 for(const s of [-1,1])part('stock',welt,s*.036,.024,-.188,.013,.008,.029);
 part('stock',welt,0,.024,-.201,.083,.01,.012);
 return parts(batch);
}

function back(wood,cloth,welt){
 const batch=props('Откидная спинка'),{part}=batch;
 for(const s of [-1,1]){
  part('stock',wood,s*.168,.136,0,.021,.291,.022);
  part('stock',brass,s*.168,.034,0,.023,.009,.024,0,0,0,'metal');
 }
 part('stock',wood,0,.275,0,.353,.021,.027);
 part('stock',wood,0,.119,0,.331,.016,.018);
 part('upholstery',cloth,0,.195,.008,.323,.144,.03);
 // A handhold, woven rear and a two-tone stitched fabric roll.
 for(let i=0;i<15;i++){
  const x=(i-7)*.02;
  part('stem',i===2||i===3?welt:cloth,x,.195,-.009,.014,.143,.003);
 }
 for(const y of [.15,.241])part('stem',welt,0,y,.023,.212,.002,.001);
 for(let i=0;i<18;i++)part('stem',paper,(i-8.5)*.012,.233,.023,.005,.001,.0008);
 return parts(batch);
}

// One draw per Sculta profile/finish, independent of how many joints
// move it. Keep the local transforms out of exported scene metadata.
const controls=new WeakMap();
function batchJoints(root){
 const joints=root.children.slice(),batches=new Map(),tmp=new Matrix4();
 for(const joint of joints)for(const mesh of joint.children){
  const key=mesh.geometry.name+'-'+mesh.material.metalness;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(mesh);
 }
 const links=[];
 for(const group of batches.values()){
  const first=group[0],count=group.reduce((n,m)=>n+m.count,0);
  const target=new InstancedMesh(first.geometry,first.material,count);
  target.name=root.name;target.userData={...first.userData};
  target.castShadow=target.receiveShadow=true;
  // Encloses every position of the moving legs and back, in seat space.
  target.boundingSphere=new Sphere(new Vector3(0,.30,0),.47);
  const records=[],color=new Color();
  for(const src of group){
   for(let i=0;i<src.count;i++){
    const home=new Matrix4();
    src.getMatrixAt(i,home);src.getColorAt(i,color);
    target.setColorAt(records.length,color);
    records.push({matrix:src.parent.matrix,home});
   }
   src.removeFromParent();src.dispose();
   if(src!==first){src.geometry.dispose();src.material.dispose()}
  }
  root.add(target);links.push({target,records});
 }
 controls.set(root,()=>{
  for(const joint of joints)joint.updateMatrix();
  for(const {target,records} of links){
   records.forEach(({matrix,home},i)=>target.setMatrixAt(i,tmp.multiplyMatrices(matrix,home)));
   target.instanceMatrix.needsUpdate=true;target.boundingBox=null;
  }
 });
}

function chair(index,modern){
 const root=new Group(),wood=modern?ash:0xbb8951;
 const cloth=(modern?[enamel,0xb56140]:[0x70744c,0xa9754c])[index];
 const welt=modern?index?ink:vermillion:0x624732;
 root.name='Складной стул '+(index+1);root.userData.chairIndex=index;
 root.add(frame(1,wood),frame(-1,wood),pivot(),seat(wood,cloth,welt),back(wood,cloth,welt));
 batchJoints(root);
 return root;
}

function ease(t,a,b){
 const v=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return v*v*(3-2*v);
}
function deploy(root,q,t){
 const {folded,pull,corner,open,end}=q;
 const out=ease(t,0,end?.21:.35),slide=ease(t,.21,.4),inward=ease(t,.4,.56);
 const axis=k=>folded[k]+(pull[k]-folded[k])*out+(corner[k]-pull[k])*slide+(open[k]-corner[k])*inward;
 const x=axis('x'),z=axis('z'),yaw=folded.yaw+(open.yaw-folded.yaw)*ease(t,.56,.67);
 const y=folded.y*(1-ease(t,end?.56:.35,.82));
 root.position.set(x,y,z);root.rotation.y=yaw;
 const angle=.08+.44*ease(t,end?.61:.38,.86);
 const [outer,inner,axle,base,rest]=root.children;
 const tilt=pi/2-(pi/2+.15)*ease(t,.79,1);
 if(outer.rotation.x===angle&&rest.rotation.x===tilt)return chairBounds({x,z,yaw},t>.79?depth:flat);
 const rise=arm*Math.sin(angle);
 outer.position.y=inner.position.y=axle.position.y=foot+rise;
 outer.rotation.x=angle;inner.rotation.x=-angle;
 base.position.y=foot+2*rise;
 rest.position.set(0,base.position.y+.106,-.163);
 rest.rotation.x=tilt;controls.get(root)();
 return chairBounds({x,z,yaw},t>.79?depth:flat);
}

export function setChairs(group,amount=0){
 const data=group.userData,chairs=data.chairs;
 const next=Number.isFinite(amount)?Math.min(1,Math.max(0,amount)):0;
 if(next===data.amount)return group;
 data.amount=next;
 data.boxes=chairs.map((q,i)=>{
  const t=Math.max(0,Math.min(1,data.amount*chairs.length+i+1-chairs.length));
  return deploy(group.children[i],q,t);
 });
 group.updateMatrixWorld(true);
 return group;
}

export function spaceChairs(plan,chairs=chairPlan(plan)){
 const group=new Group(),modern=capsule(plan);
 group.name='Складные стулья';group.userData.chairs=chairs;
 if(chairs.length){
  chairs.forEach((q,i)=>group.add(chair(i,modern)));
  group.add(cradle(plan.best,chairs.length,modern?ash:0xbb8951));
 }
 return setChairs(group);
}
