import * as T from 'three';
import {addGrass} from './meadow-grass.js';
import {addGarden} from './meadow-garden.js';
import {surfaceHeight} from './terrain.js';
export {surfaceHeight};

const growers=new WeakMap();

// Call after clearing.refresh, also when the terrain was replaced. A true
// result requests another frame until all of this quality tier has been sown.
export function setMeadowProgress(landscape,progress,quality=1){
 const grass=landscape?.getObjectByName('Kasane grass');
 return growers.get(grass)?.(T.MathUtils.clamp(progress,0,1),T.MathUtils.clamp(quality,0,1))??false;
}

export function meadow(terrain,free,descriptors,compact,grassFree=free){
 const group=new T.Group(),height=surfaceHeight(terrain),dummy=new T.Object3D(),color=new T.Color();
 const batch=(name,g,options,count,parent=group)=>{
  const mat=new T.MeshStandardMaterial({roughness:.95,...options});
  const mesh=new T.InstancedMesh(g,mat,count);
  mesh.name='Kasane '+name;mesh.receiveShadow=true;mesh.count=0;
  mesh.userData.groundDetail=true;
  parent.add(mesh);return mesh;
 };
 const place=(mesh,x,z,offset)=>{
  dummy.position.set(x,height(x,z)+offset,z);
  dummy.updateMatrix();mesh.setMatrixAt(mesh.count,dummy.matrix);
  mesh.setColorAt(mesh.count++,color);
 };
 const grow=addGrass(batch,place,grassFree,compact,dummy,color);
 growers.set(group.getObjectByName('Kasane grass'),grow);
 addGarden(batch,place,free,descriptors,dummy,color);
 return group;
}
