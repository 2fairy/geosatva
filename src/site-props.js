import {Color,Euler,Group,InstancedMesh,Matrix4,MeshStandardMaterial} from './three-runtime.js';
import {component} from './model-details.js';

// Sculta stock, upholstered pads and turned parts. Each finish/profile pair
// shares one draw call. All coordinates are in metres, relative to the terrain.
export function props(name){
 const group=new Group(),batches=new Map();
 group.name=name;
 const transform=(x,y,z,rx=0,ry=0,rz=0)=>new Matrix4().makeRotationFromEuler(new Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
 let frame=new Matrix4();
 function at(x,y,z,yaw,build){
  const previous=frame;
  frame=frame.clone().multiply(transform(x,y,z,0,yaw));
  try{build()}finally{frame=previous}
 }
 function part(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,finish='matte'){
  const key=shape+'-'+finish;
  if(!batches.has(key))batches.set(key,{shape,finish,items:[]});
  const m=transform(x,y,z,rx,ry,rz).scale({x:w,y:h,z:d}).premultiply(frame);
  batches.get(key).items.push([m,new Color(color)]);
 }
 function build(){
  for(const {shape,finish,items} of batches.values()){
   const material=new MeshStandardMaterial(({matte:{roughness:.83},metal:{metalness:.65,roughness:.31},
    glow:{emissive:0xff9a41,emissiveIntensity:2.5}})[finish]);
   const mesh=new InstancedMesh(component(shape),material,items.length);
   mesh.castShadow=finish!=='glow';mesh.receiveShadow=true;
   items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
   group.add(mesh);
  }
  return group;
 }
 return {part,at,build};
}
