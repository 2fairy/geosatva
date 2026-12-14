import * as THREE from 'three';
import {createAsset,MATERIAL_ROLES} from './quality-assets.js';
import {treeVariantForDescriptor} from './woods-tree-variants.js';
import {musicCrown,roundedNormals} from './quality-soft-crown.js';
import {addWoodlandDetail} from './quality-woodland-material.js';
import {makeSurfaceTexture,surfaceTextureStyle} from './quality-nature-materials.js';

import {projectorCanopy} from './quality-canopy.js';
import {disposeQualityAssets} from './quality-assets.js';
export {addWoodlandDetail};
const assetMaterials=new Map(),geometries=new Set();let crownGeometries=new WeakMap();
 const surfaceMaps=new Map();
export function surfaceMap(style) {
  if(!surfaceMaps.has(style)){
   const {data,size}=makeSurfaceTexture(style);
   const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
   map.wrapS=map.wrapT=THREE.RepeatWrapping;
   map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
   map.generateMipmaps=true;
   map.anisotropy=4;
   if(style==='soil')map.repeat.set(70,70);
   map.needsUpdate=true;
   surfaceMaps.set(style,map);
  }
  return surfaceMaps.get(style);
 }
function assetMaterial(role, vertexColors, crown, night) {
  const ambientScale=night ? .46*2**(-4/3) : 1,nightNatureReturn=night ? 2.75 : 1;
  const key=(night?'night:':'day:')+role+(vertexColors?':vertex':'')+(crown?':crown':'');
  if(assetMaterials.has(key))return assetMaterials.get(key);
  const spec=MATERIAL_ROLES[role],style=surfaceTextureStyle(role);
  const mat=new THREE.MeshStandardMaterial({color:spec.color,roughness:spec.roughness??.95,vertexColors,map:style?surfaceMap(style):null,
   side:spec.side==='double'?THREE.DoubleSide:THREE.FrontSide});
  if(crown){
   mat.transparent=false;mat.depthWrite=true;
   mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>', `
     #include <fog_vertex>
     #ifdef USE_FOG
      vFogDepth *= 1.0 + 0.20 * smoothstep(24.0, 48.0, vFogDepth);
     #endif
    `);
   };
  }
  if(role==='fallenBark')mat.color.setHex(0x5c4936);
  if(role.startsWith('stone'))mat.color.setHex(0x79796a);
  if(role==='barkScar')mat.color.lerp(new THREE.Color(MATERIAL_ROLES.barkSilver.color),.24);
  if(role==='barkSilver')mat.color.multiplyScalar(.85);
  if(role.startsWith('foliage')){
   mat.emissive.set(role==='foliageUnder'?'#285962':spec.color);
   mat.emissiveIntensity=(role==='foliageUnder'?.28:.20)*ambientScale;
  }
  if(['fernLeaf','fernYoungLeaf','fernMatureLeaf'].includes(role)){
   mat.emissive.set(spec.color);
   mat.emissiveIntensity=.26*ambientScale;
  }
  {
   const kind=crown?'crown':role.startsWith('stone')?'stone':role.startsWith('bark')||role==='fallenBark'?'bark':null;
   if(kind)addWoodlandDetail(mat,kind,surfaceMap('woodland'),nightNatureReturn,null,{value:1});
  }
  if(!night && role.startsWith('foliage')){
   mat.color.multiply(new THREE.Color(1.32,1.12,.36));
   mat.emissive.copy(mat.color);
  }
  if(!night && role.startsWith('fern')){mat.color.multiply(new THREE.Color(1.7,1.1,.35));mat.emissive.copy(mat.color)}
  if(!night && role.startsWith('bark'))mat.color.multiply(new THREE.Color(1.13,.85,.58));
  assetMaterials.set(key,mat);
  return mat;
 }

// The generators bake local transforms into one geometry per material role.
// Replacing an LOD group releases only instance buffers, not the shared assets.
export function createBatches(descriptors,night=false,plans=[],sharedTrees){
 const treeMaterials=sharedTrees??new Map(),bounds=new THREE.Vector4(0,2,0,4.2);
 const footprint=new THREE.Box2().setFromPoints(plans.flatMap(p=>p.ring??[]));
 if(!footprint.isEmpty()){
  const center=footprint.getCenter(new THREE.Vector2()),size=footprint.getSize(new THREE.Vector2());
  bounds.set(center.x,2,center.y,Math.max(3,size.x*.55,size.y*.55));
 }
 const group=new THREE.Group(),batches=new Map(),dummy=new THREE.Object3D();
 for(const d of descriptors){
  const {familyId,lod=0}=d,variant=treeVariantForDescriptor(d);
  const key=familyId+':'+variant+':'+lod;
  if(!batches.has(key))batches.set(key,{familyId,lod,variant,list:[]});
  batches.get(key).list.push(d);
 }
 for(const {familyId,lod,variant,list} of batches.values()){
  const asset=createAsset(familyId,{variant,lod});
  for(const {geometry:original,materialRole:role} of asset.parts){
   const crown=familyId.startsWith('T')&&role.startsWith('foliage');
   if(crown&&!crownGeometries.has(original)){
    let rounded=musicCrown(original,familyId,role,lod);
    if(rounded&&!rounded.hasAttribute('innerLeaves')){
     rounded.setAttribute('innerLeaves',new THREE.BufferAttribute(new Float32Array(rounded.attributes.position.count),1));
    }
    if(rounded){
     rounded.setAttribute('projectorLeaf',new THREE.BufferAttribute(new Float32Array(rounded.attributes.position.count),1));
     if(lod===0){const base=rounded;rounded=projectorCanopy(base);base.dispose()}
     geometries.add(rounded);
    }
    crownGeometries.set(original,rounded);
   }
   const geometry=crown?crownGeometries.get(original):original;
   if(geometry&&familyId.startsWith('T')&&role.startsWith('bark')&&!geometry.userData.rounded){geometry.setAttribute('normal',roundedNormals(geometry,.8));geometry.userData.rounded=true}
   if(!geometry)continue;
   const material=assetMaterial(role,geometry.hasAttribute('color'),crown,night);
   const mesh=new THREE.InstancedMesh(geometry,material,list.length);
   if(familyId.startsWith('T')){
    if(!treeMaterials.has(material)){
     const local=material.clone(),compile=material.onBeforeCompile;
     local.customProgramCacheKey=()=>material.customProgramCacheKey()+'|tree-mask';
     local.onBeforeCompile=shader=>{
      compile.call(material,shader);
      shader.uniforms.houseBounds={value:bounds};
      shader.vertexShader='varying vec3 treePoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
       treePoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
      shader.fragmentShader='varying vec3 treePoint; uniform vec4 houseBounds;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
       vec3 ray=treePoint-cameraPosition;
       vec3 home=houseBounds.xyz-cameraPosition;
       float depth=dot(home,normalize(ray));
       float distanceToAxis=length(home-depth*normalize(ray));
       float fade=(1.-smoothstep(1.05,1.58,distanceToAxis/houseBounds.w))*smoothstep(0.,1.6,depth-length(ray));
       float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
       if(noise<fade)discard;`);
     };
     treeMaterials.set(material,local);
    }
    mesh.material=treeMaterials.get(material);
   }
   mesh.name=familyId+':'+variant+':'+lod+':'+role;
   mesh.renderOrder=crown?-1:0;
   mesh.castShadow=list.some(d=>d.x*d.x+d.z*d.z<26*26);
   mesh.receiveShadow=true;
   mesh.userData={nature:true,familyId,variant,role,lod,crown,ids:list.map(d=>d.id)};
   list.forEach(({x,y=0,z,rotation=0,scale=1},i)=>{
    dummy.position.set(x,y,z);
    dummy.rotation.y=rotation;
    const shape=crown?Math.sin(x*4.17+z*2.36):0;
    dummy.scale.set(1+.12*shape,1,1-.10*shape).multiplyScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    const v=.9+.12*Math.sin(x*.37+z*.19);
    mesh.setColorAt(i,new THREE.Color().setRGB(v,v*(.98+.04*Math.sin(z)),v*1.03));
   });
   mesh.computeBoundingSphere();
   mesh.boundingSphere.radius*=1.22; // shader growth bends the crown beyond its undeformed bounds
   group.add(mesh);
  }
 }
 group.dispose=()=>{
  if(!sharedTrees)for(const mat of treeMaterials.values())mat.dispose();
  group.removeFromParent();
  for(const mesh of group.children)mesh.dispose();
  group.clear();
 };
 return group;
}

export function disposeQualityForest(){
 for(const g of geometries)g.dispose();geometries.clear();crownGeometries=new WeakMap();
 for(const m of assetMaterials.values())m.dispose();assetMaterials.clear();
 for(const t of surfaceMaps.values())t.dispose();surfaceMaps.clear();disposeQualityAssets();
}
