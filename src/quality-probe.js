import {deckGround} from "./deck.js";
import {CubeCamera,WebGLCubeRenderTarget,HalfFloatType,Group,Mesh,InstancedMesh} from 'three';

// Both the viewport and an offscreen face need the enhanced soil and trees.
// No temporary change may survive the frame in which it was applied.
export function prepareLandscape(stage,forest){
 const ground=stage.filled?stage.clearing?.ground:null,original=ground?.material;
 const soil=ground&&forest.ground(original),hidden=[];
 stage.landscape?.traverse(o=>{
  if(o.isInstancedMesh&&o.userData.nature&&o.visible){hidden.push(o);o.visible=false}
 });
 if(ground)ground.material=soil;
 return ()=>{
  if(ground)ground.material=original;
  for(const o of hidden)o.visible=true;
 };
}

export class ClearingProbe {
 constructor(stage,forest){
  this.stage=stage;this.forest=forest;this.face=0;
  const target=this.target=new WebGLCubeRenderTarget(256,{type:HalfFloatType});
  // Each cube is immutable after publication. Three r180 will prefilter it
  // on first use and release the cached PMREM on the texture's dispose event.
  target.addEventListener('dispose',disposeCubeTexture);
  const camera=this.camera=new CubeCamera(.1,160,target);
  camera.position.set(0,2.1,0);
  camera.updateMatrixWorld();
  camera.coordinateSystem=stage.r.coordinateSystem;
  camera.updateCoordinateSystem();
  // The main camera can move between faces. Freeze the same horizon and
  // fog distances for the whole cube without changing the walking view.
  const {dome,fog}=stage.clearing;
  this.offset=dome.material?.map?.offset.y;
  this.near=fog?.near;this.far=fog?.far;
 }
 // Compile the cube's unshadowed variants without synchronously linking
 // the entire landscape on face zero. Own the material handles until
 // Three has finished polling, even when a new site replaces the old one.
 prepare(){
  this.prepared=true;
  const group=new Group(),materials=this.warmMaterials=new Map();
  return this.atFace((scene,cam)=>{
   scene.traverseVisible(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    const source=o.material;
    let copy=materials.get(source);
    if(!copy){
     copy=source.clone();
     copy.onBeforeCompile=source.onBeforeCompile;
     copy.customProgramCacheKey=source.customProgramCacheKey;
     materials.set(source,copy);
    }
    const item=o.isInstancedMesh?new InstancedMesh(o.geometry,copy,0):new Mesh(o.geometry,copy);
    if(o.instanceColor)item.instanceColor=o.instanceColor;
    group.add(item);
   });
   return this.stage.r.compileAsync(group,cam,scene);
  });
 }
 releaseMaterials(){
  if(!this.warmMaterials)return;
  const entries=this.warmMaterials;
  this.warmMaterials=null;
  const release=()=>{for(const material of entries.values())material.dispose()};
  if(this.preparing)this.preparing.then(release,release);
  else release();
 }
 captureFace(){
  if(this.face>=6)return;
  this.atFace((scene,cam)=>this.stage.r.render(scene,cam));
  this.face++;
 }
 atFace(draw){
  const {stage,forest,camera,target,face}=this;
  const {scene,r,landscape,sky,sun,clearing}=stage;
  const {dome,fog}=clearing,position=dome.position.clone(),map=dome.material?.map;
  const offset=map?.offset.y,near=fog?.near,far=fog?.far;
  const hidden=scene.children.filter(o=>o.visible&&![landscape,sky,sun,forest.group].includes(o));
  const trees=forest.portraits.filter(t=>t&&!t.visible);
  const previous=r.getRenderTarget(),side=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
  const shadows=r.shadowMap.enabled,xr=r.xr.enabled,mips=target.texture.generateMipmaps;
  const restore=prepareLandscape(stage,forest);
  try{
   for(const o of hidden)o.visible=false;
   forest.placeTrees?.(true);
   for(const t of trees)t.visible=true;
   dome.position.copy(camera.position).sub(landscape.position);
   if(map)map.offset.y=this.offset;
   if(fog){fog.near=this.near;fog.far=this.far}
   // Follow CubeCamera.update's WebGL face order, mip and XR handling.
   r.shadowMap.enabled=false;r.xr.enabled=false;
   if(face<5)target.texture.generateMipmaps=false;
   try{
    r.setRenderTarget(target,face,camera.activeMipmapLevel);
    return draw(scene,camera.children[face]);
   }finally{r.setRenderTarget(previous,side,level)}
  }finally{
   target.texture.generateMipmaps=mips;
   r.shadowMap.enabled=shadows;r.xr.enabled=xr;
   dome.position.copy(position);
   if(map)map.offset.y=offset;
   if(fog){fog.near=near;fog.far=far}
   for(const o of hidden)o.visible=true;
   for(const t of trees)t.visible=false;
   restore();
   forest.placeTrees?.();
  }
 }
}
function disposeCubeTexture({target}){target.texture.dispose()}

// A finite forest belt, instead of an infinitely distant sky, gives the
// reflection parallax along large flat panels. Downward rays meet the soil.
export function localReflection(shader,chunk){
 shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
  chunk.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',`
   reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
   vec3 localPoint = cameraPosition - vViewPosition * mat3(viewMatrix) - vec3(0.,2.1,0.);
   float travel = 15.;
   if(reflectVec.y < -.001)travel=min(travel,max(0.,(${deckGround-2.1}-localPoint.y)/reflectVec.y));
   reflectVec=normalize(localPoint+reflectVec*travel);
  `).replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',`
   vec4 envMapColor=textureCubeUV(envMap,envMapRotation*reflectVec,roughness);
   // Smooth clear finish over the powder coat retains a finer reflection.
   vec4 coat=textureCubeUV(envMap,envMapRotation*reflectVec,.053);
   envMapColor=mix(envMapColor,coat,.52*(1.-smoothstep(.16,.42,roughness)));
  `));
}
