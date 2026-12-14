import * as T from 'three';
import {addGrass} from './meadow-grass.js';
import {addGarden} from './meadow-garden.js';

// Use the same triangle diagonal as the rotated PlaneGeometry, including at
// the breaks in the coarser WR-01 height field.
export function surfaceHeight(geometry){
 const {width,height,widthSegments:n,heightSegments:m}=geometry.parameters;
 const p=geometry.attributes.position;
 return (x,z)=>{
  const u=(x/width+.5)*n,v=(z/height+.5)*m;
  const i=Math.floor(u),j=Math.floor(v),a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
  const s=u-i,t=v-j;
  return s+t<=1?p.getY(a)*(1-s-t)+p.getY(b)*s+p.getY(c)*t:
   p.getY(d)*(s+t-1)+p.getY(b)*(1-t)+p.getY(c)*(1-s);
 };
}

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
