import {spaceFinishes,finishRole,applyFinish} from './space-finishes.js';
import {capsule} from './space-capsule.js';
import * as T from 'three';
import {clip} from './room-envelope.js';
import {component} from './model-details.js';
import {poolOpening} from './space-pool-floor.js';

// The open model only shows inward-facing panels. Each physical polygon
// gets one veneer and perimeter joint, never lines along its fan diagonals.
export function studyShell(plan,surfaces,full=false){
 const group=new T.Group(),panels=new Map(),finish=spaceFinishes(plan);
 const cap=full?Infinity:Math.min(3.21,plan.bands.profile.peak*.73);
 for(const {p,key,virtual,fragment} of plan.shell.triangles){
  if(virtual)continue;
  const id=fragment?p:key;
  if(!panels.has(id))panels.set(id,{key,polygon:p.slice()});
  else panels.get(id).polygon.push(p[2]);
 }
 const solid=[],tone=[],glass=[];
 let index=0;
 for(const {key,polygon} of panels.values()){
  const ring=clip(polygon,1,cap,-1);
  if(ring.length<3)continue;
  const center=ring.reduce((c,p)=>c.add(new T.Vector3(...p)),new T.Vector3()).divideScalar(ring.length);
  const window=plan.glass.has(key);
  const inset=ring.map(p=>new T.Vector3(...p).lerp(center,window?.063:.007).toArray());
  const color=new T.Color(finish?.wall.color??(capsule(plan)?0xd8bc94:0xc69e77)).multiplyScalar(1+Math.sin(index++*23)*(finish?.variation??.055));
  const joint=new T.Color((window?finish?.frame?.color:finish?.joint)??(window?0x473b32:0x624935));
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length;
   solid.push(...ring[i],...ring[j],...inset[j],...ring[i],...inset[j],...inset[i]);
   for(let k=0;k<6;k++)tone.push(...joint);
   if(i<2)continue;
   (window?glass:solid).push(...inset[0],...inset[i-1],...inset[i]);
   if(!window)tone.push(...color,...color,...color);
  }
 }
 for(const points of [solid,glass]){
  if(!points.length)continue;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.computeVertexNormals();
  const opaque=points===solid;
  if(opaque)g.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  const mat=new T.MeshStandardMaterial(opaque?
   {side:T.BackSide,roughness:.72,vertexColors:true}:
   {side:T.BackSide,color:0x96c1cb,roughness:.11,transparent:true,opacity:.27,depthWrite:false});
  const mesh=new T.Mesh(g,mat);
  mesh.receiveShadow=true;mesh.castShadow=full&&opaque;
  if(opaque)surfaces.finish(mesh,finish?.wall.type??'WOOD');
  group.add(mesh);
 }
 return group;
}

// Borrow only the architecture, including the actual cut opening and
// door leaves. Own the copies. Nothing is reparented or toggled on stage.
export function roomShell(stage,plan,surfaces){
 if(!stage.interior?.children.length){
  const outer=studyShell(plan,surfaces,true);
  if(plan.annex)outer.add(annexPart(plan,studyShell(plan.annex,surfaces,true)));
  return outer;
 }
 const group=new T.Group(),{interior,entryPreview:entry}=stage;
 const [ox,oz]=plan.shell.world(0,0),[x,z]=plan.shell.world(1,0);
 const yaw=Math.atan2(oz-z,x-ox);
 stage.group.updateWorldMatrix(true,true);
 const inv=new T.Matrix4().makeRotationY(-yaw).multiply(new T.Matrix4().makeTranslation(-ox,0,-oz))
  .multiply(stage.group.matrixWorld.clone().invert());
 function add(o,door){
  if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.material?.color||!o.geometry.attributes.position?.count)return;
  if(door&&entry.userData.shellMeshes?.includes(o))return;
  const glass=o.material===stage.entryGlass||o.material===stage.fills[2]||o.material.transparent&&o.material.opacity<.65;
  const trim=o.material===stage.innerTrim||o.material===stage.trim||o.material===stage.entryProfile;
  const ply=o.material===stage.lining||o.material===stage.interiorPlywood||o.material===stage.doorWood;
  const color=glass?0xc2dddd:trim?(capsule(plan)?0x454947:0x493728):ply?(capsule(plan)?0xe0c49d:0xcda77f):o.material.color;
  // The plinth and reveal are flush overlays on the lining. Preserve
  // their depth order when replacing the exterior materials. The basic
  // plinth has no normals until we convert its copy to a lit surface.
  const {polygonOffset,polygonOffsetFactor,polygonOffsetUnits}=o.material;
  const mat=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:glass?.13:.7,
   polygonOffset,polygonOffsetFactor,polygonOffsetUnits,
   metalness:trim?.38:.01,transparent:glass,opacity:glass?.14:1,depthWrite:!glass});
  const mesh=new T.Mesh(o.geometry.clone(),mat);
  if(!mesh.geometry.attributes.normal)mesh.geometry.computeVertexNormals();
  mesh.name=o.name;
  mesh.matrix.multiplyMatrices(inv,o.matrixWorld);
  mesh.matrixAutoUpdate=false;
  mesh.receiveShadow=!glass;mesh.castShadow=!glass&&o.material!==stage.skirtFinish;
  if(!glass){
   const palette=spaceFinishes(plan),role=finishRole(stage,o);
   surfaces.finish(mesh,applyFinish(mat,palette?.[role])??(trim?'METAL':'WOOD'));
  }
  group.add(mesh);
 }
 interior.traverse(o=>add(o,false));
 for(const o of stage.panels??[])if(o.userData.finish===2)add(o,false);
 if(entry)entry.traverse(o=>add(o,true));
 if(plan.opening){
  const {width,side,tip}=plan.opening,[u,v]=plan.threshold;
  const run=Math.hypot(u-plan.entry[0],v-plan.entry[1]);
  const length=Math.max(.15,run+tip+.04),angle=plan.rotation*Math.PI/180;
  const insert=new T.Mesh(component('stock',width+side+.14,.077,length,.001),
   new T.MeshStandardMaterial({color:capsule(plan)?0xc7bdae:0xb8ab9d,roughness:.64}));
  insert.name='Добор пола до порога';
  insert.rotation.y=-angle;
  insert.position.set(u+Math.cos(angle)*side/2-Math.sin(angle)*(tip-length/2),
   -.041,v+Math.sin(angle)*side/2+Math.cos(angle)*(tip-length/2));
  insert.receiveShadow=true;surfaces.finish(insert,'STONE');group.add(insert);
 }
 return group;
}

export function annexPart(plan,node){
 const {delta,offset:[x,z]}=plan.annexTransform;
 node.rotation.y=delta;node.position.set(x,0,z);return node;
}
export function studyFloor(plan,surfaces){
 const shape=new T.Shape(plan.shell.floor.map(([x,z])=>new T.Vector2(x,-z)));
 const opening=poolOpening(plan);
 // The XZ → XY projection reverses winding. Face the reveal into the bowl.
 if(opening)shape.holes.push(new T.Path(opening.map(([x,z])=>new T.Vector2(x,-z)).reverse()));
 const g=new T.ExtrudeGeometry(shape,{depth:.085,bevelEnabled:false});
 g.rotateX(-Math.PI/2);g.translate(0,-.086,0);
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xb8ab9d,roughness:.64}));
 mesh.name='Наливной пол';mesh.receiveShadow=true;
 surfaces.finish(mesh,applyFinish(mesh.material,spaceFinishes(plan)?.floor)??'STONE');
 return mesh;
}
