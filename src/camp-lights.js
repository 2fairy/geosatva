import {InstancedMesh,Matrix4,MeshStandardMaterial} from 'three';
import {component} from './model-details.js';

export function campLights(group,setting,night){
 const points=setting.lamps;
 if(!points.length)return;
 const pose=new Matrix4();
 // Two batches for all path lights. Emissive lenses need no per-lamp shadow maps.
 for(const glass of [false,true]){
  const geometry=glass?component('stock',.115,.15,.115,.008):component('stock',.13,.77,.13,.01);
  const material=new MeshStandardMaterial(glass?
   {color:0xffdead,emissive:0xffb05a,emissiveIntensity:night?4:1.55}:
   {color:0x49352a,metalness:.26,roughness:.55});
  const mesh=new InstancedMesh(geometry,material,points.length);
  mesh.name=glass?'Свет тропы':'Столбики тропы';
  mesh.receiveShadow=!glass;mesh.castShadow=!glass;
  points.forEach(([x,z],i)=>mesh.setMatrixAt(i,pose.makeTranslation(x,setting.height(x,z)+(glass?.835:.36),z)));
  group.add(mesh);
 }
}
