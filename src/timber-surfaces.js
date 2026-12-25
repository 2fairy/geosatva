import * as T from 'three';
import {dressRoom} from './hd6-surfaces.js';

// A batch may span two wings. Treating its bounds as a single piece of
// furniture would darken the entire void between them. Feed the HD6 density
// field individual blank bounds, in metres above the finished floor instead.
export function timberSurfaces(model,built,details,cabinet){
 const root=new T.Group(),[[left,right],[,top],[back,front]]=model.bounds;
 const floor=model.levels.floor;
 root.position.set((left+right)/2,floor,(front+back)/2);
 root.userData.fieldSize=[right-left+.4,top-floor+.2,front-back+.4];
 const objects=new T.Group();
 objects.position.copy(root.position).negate();
 root.add(objects);
 const material=new T.MeshBasicMaterial();
 const v=new T.Vector3();
 for(const mesh of built.group.children){
  if(!['furniture','fabric','linen'].includes(mesh.name))continue;
  const {attributes:{position},userData:{scultaCuts}}=mesh.geometry;
  let start=0;
  for(const end of scultaCuts){
   const geometry=new T.BufferGeometry(),box=geometry.boundingBox=new T.Box3();
   for(;start<end;start++)box.expandByPoint(v.fromBufferAttribute(position,start));
   if(box.isEmpty())continue;
   objects.add(new T.Mesh(geometry,material));
  }
 }
 const surfaces=dressRoom(root);
 // The proxy geometry never goes to the GPU. Release the tree before
 // returning, since dressRoom retains its root for moving scenes.
 for(const mesh of objects.children)mesh.geometry.dispose();
 objects.clear();material.dispose();
 details?.traverse(o=>{
  if(o.userData.finish)surfaces.finish(o,o.userData.finish);
 });
 cabinet?.traverse(surfaces.dress);
 // The floor is shared by the Form and Interior tabs. A bare structure
 // must not retain shadows cast by furniture once the room is hidden.
 const slab=built.layers.floor,original=slab?.material,finished=original?.clone();
 if(slab)slab.material=finished;
 for(const mesh of built.group.children){
  const type=mesh.userData.finish;
  if(!type)continue;
  mesh.material.map=null;
  surfaces.finish(mesh,type);
  if((mesh.name==='floor'||mesh.name==='interior_floor')&&type==='WOOD')boardJoints(mesh.material);
 }
 return {
  show(on){if(slab)slab.material=on?finished:original},
  dispose(){
   if(slab)slab.material=original;
   finished?.dispose();surfaces.dispose();
  }
 };
}

// Staggered oak boards in room coordinates. The fine joints fade with
// distance. No duplicate floor, change in walk height or new cut stock.
function boardJoints(material){
 const finish=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+':boards';
 material.onBeforeCompile=shader=>{
  finish(shader);
  shader.fragmentShader=shader.fragmentShader.replace('vec4 detail=texture2D',`
   vec2 boards=rp.xz/vec2(1.86,.159);
   float row=floor(boards.y);
   boards.x+=fract(row*.38);
   vec2 distanceToJoint=abs(fract(boards+.5)-.5)*vec2(1.86,.159);
   vec2 footprint=max(fwidth(rp.xz),vec2(.0003));
   vec2 line=(1.-smoothstep(vec2(0.),footprint+.0016,distanceToJoint))*min(vec2(1.),.0024/footprint);
   diffuseColor.rgb*=(1.-.49*max(line.x,line.y))*(1.+.046*sin(row*12.5+floor(boards.x)*7.));
   p+=vec2(row*.43,floor(boards.x)*.71);
   vec4 detail=texture2D`);
 };
}
