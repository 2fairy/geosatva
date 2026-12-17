import * as T from './three-runtime.js';
import {plant} from './kasane-plants.js';

// A batch belongs to one configuration. Transfer indexed surfaces directly,
// avoiding a JSON expansion of up to hundreds of thousands of vertices.
const key=o=>[o.species,o.seed,o.season,o.age,o.detail,o.density,o.reach].join('/');
export function bakePlants(seeds){
 const result=new Map(),transfer=[];
 for(const o of seeds){
  const id=key(o);
  if(result.has(id)){result.get(id).uses++;continue}
  const group=new T.Group();
  const {box}=plant(o,group);
  const parts=group.children.map(({geometry:g,material:m,name,castShadow,receiveShadow})=>{
   g.computeBoundingSphere();
   const arrays=[g.attributes.position.array,g.attributes.normal.array,g.attributes.color.array,g.index.array];
   transfer.push(...arrays.map(a=>a.buffer));
   return {name,arrays,castShadow,receiveShadow,roughness:m.roughness,side:m.side,
    bounds:[g.boundingBox.min.toArray(),g.boundingBox.max.toArray(),g.boundingSphere.center.toArray(),g.boundingSphere.radius],
    emissive:m.emissive.toArray(),intensity:m.emissiveIntensity};
  });
  result.set(id,{uses:1,parts,min:box.min.toArray(),max:box.max.toArray()});
 }
 return {result,transfer};
}

export function plantFromBatch(input,group,batch){
 const id=key(input),row=batch.get(id);
 if(!row)return plant(input,group);
 if(!--row.uses)batch.delete(id);
 for(const part of row.parts){
  const geometry=new T.BufferGeometry();
  for(const [i,name] of ['position','normal','color'].entries())
   geometry.setAttribute(name,new T.BufferAttribute(part.arrays[i],3));
  geometry.setIndex(new T.BufferAttribute(part.arrays[3],1));
  const [min,max,center,radius]=part.bounds;
  geometry.boundingBox=new T.Box3(new T.Vector3(...min),new T.Vector3(...max));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(...center),radius);
  const material=new T.MeshStandardMaterial({name:part.name,vertexColors:true,
   roughness:part.roughness,side:part.side,emissiveIntensity:part.intensity});
  material.emissive.fromArray(part.emissive);
  const mesh=new T.Mesh(geometry,material);
  mesh.name=part.name;mesh.castShadow=part.castShadow;mesh.receiveShadow=part.receiveShadow;
  group.add(mesh);
 }
 return {box:new T.Box3(new T.Vector3(...row.min),new T.Vector3(...row.max))};
}
