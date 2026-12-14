import {applyFinish} from './facade-finish.js';
import * as T from 'three';
import {EffectComposer} from '../node_modules/three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from '../node_modules/three/examples/jsm/postprocessing/RenderPass.js';
import {SSAOPass} from '../node_modules/three/examples/jsm/postprocessing/SSAOPass.js';
import {OutputPass} from '../node_modules/three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from '../node_modules/three/examples/jsm/postprocessing/ShaderPass.js';
import {FXAAShader} from '../node_modules/three/examples/jsm/shaders/FXAAShader.js';
import {lighting} from './clearing.js';
import {captureClearing} from './quality-probe.js';
import {shadeJoints} from './frame-shading.js';
import {softSun,contactShadows} from './quality-shadows.js';
import {timberSurface,veneer} from './quality-textures.js';
import {QualityForest} from './quality-forest.js';

// AO must not turn transparent glazing, hidden pick surfaces or dithered
// foliage into opaque occluders. Their original visibility is restored per pass.
class HouseAO extends SSAOPass {
 _overrideVisibility(){
  super._overrideVisibility();
  this.scene.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   const materials=Array.isArray(o.material)?o.material:[o.material];
   if(o.userData.nature||o.userData.groundDetail||materials.some(m=>m.transparent||!m.colorWrite||m.isMeshBasicMaterial)){
    this._visibilityCache.push(o);o.visible=false;
   }
  });
 }
 render(renderer,...args){
  const u=this.ssaoMaterial.uniforms;
  // SSAO compares linear depths normalized by the entire camera range.
  // Keep the rejection thresholds in metres even after a camera refit.
  const range=this.camera.far-this.camera.near;
  this.minDistance=.004/range;this.maxDistance=(this.kernelRadius*1.875)/range;
  u.cameraNear.value=this.camera.near;u.cameraFar.value=this.camera.far;
  u.cameraProjectionMatrix.value.copy(this.camera.projectionMatrix);
  u.cameraInverseProjectionMatrix.value.copy(this.camera.projectionMatrixInverse);
  try{super.render(renderer,...args)}finally{this._restoreVisibility()}
 }
 dispose(){super.dispose();this.ssaoMaterial.dispose();this.noiseTexture.dispose()}
}

const fields=['onBeforeCompile','customProgramCacheKey','map','bumpMap','bumpScale','normalMap','normalScale','roughnessMap','roughness','metalness','color','envMapIntensity','envMap'];
export class MaterialOverrides {
 constructor(){this.originals=new Map()}
 set(material,values){
  if(!material)return;
  if(!this.originals.has(material))this.originals.set(material,Object.fromEntries(fields.map(k=>[k,material[k]?.clone&&!material[k].isTexture?material[k].clone():material[k]])));
  Object.assign(material,values);material.needsUpdate=true;
 }
 restore(){for(const [mat,values] of this.originals){Object.assign(mat,values);mat.needsUpdate=true}this.originals.clear()}
}
function coatingMap(){
 const size=256,data=new Uint8Array(size*size*4);let seed=5721;
 for(let i=0;i<data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=110+(seed>>>24)*.45;data[i]=data[i+1]=data[i+2]=n;data[i+3]=255}
 const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(48,48);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export class QualityMode {
 static async create(stage){
  const textures=timberSurface();
  if(stage.filled)textures.push(veneer());
  for(const texture of textures)texture.anisotropy=Math.min(8,stage.r.capabilities.getMaxAnisotropy());
  return new QualityMode(stage,textures);
 }
 constructor(stage,textures){
  this.frame=!stage.filled;this.stage=stage;this.textures=textures;this.overrides=new MaterialOverrides();this.seen=new WeakSet();
  const {r,scene,sun}=stage;
  this.saved={tone:r.toneMapping,exposure:r.toneMappingExposure,environment:scene.environment,environmentIntensity:scene.environmentIntensity,shadowSize:sun.shadow.mapSize.clone(),shadowType:r.shadowMap.type,shadowRadius:sun.shadow.radius};
  this.coat=coatingMap();
  this.forest=new QualityForest(stage);
  this.composer=new EffectComposer(r);
  this.composer.setPixelRatio(1);
  this.beauty=new RenderPass(scene,stage.cam);
  this.ao=new HouseAO(scene,stage.cam,1,1,24);
  contactShadows(this.ao);
  this.ao.kernelRadius=this.frame ? .23 : .72;
  this.ao.ssaoMaterial.fragmentShader=this.ao.ssaoMaterial.fragmentShader
   .replace('occlusion += 1.0;', 'occlusion += 1.85 * (1.0 - smoothstep(.18*maxDistance,maxDistance,delta));')
   .replace('1.0 - occlusion','1.0 - min(occlusion,.68)');
  this.output=new OutputPass();this.fxaa=new ShaderPass(FXAAShader);
  if(this.frame){
   // Apply the display transform to straight RGB, then restore premultiplied
   // alpha for compositing the translucent scale guide over the viewer.
   const output=this.output.material;
   output.fragmentShader=output.fragmentShader
    .replace('// tone mapping','gl_FragColor.rgb /= max(gl_FragColor.a, .00001);')
    .replace(/}\s*$/, 'gl_FragColor.rgb *= gl_FragColor.a; }');
  }
  this.composer.addPass(this.beauty);this.composer.addPass(this.ao);this.composer.addPass(this.output);this.composer.addPass(this.fxaa);
  const res=Math.min(r.capabilities.maxTextureSize,matchMedia('(pointer:coarse)').matches?2048:4096);
  sun.shadow.mapSize.set(res,res);sun.shadow.map?.dispose();sun.shadow.map=null;
  r.shadowMap.type=T.PCFShadowMap;sun.shadow.radius=2.4;r.shadowMap.needsUpdate=true;
  this.size=new T.Vector2();this.dimensions='';this.motion=new T.Matrix4();
 }
 materials(){
  const s=this.stage,wood=new Set([...s.wood,...s.activeWood,...s.seamWood,...s.footWood,...s.skirtDetailMaterials,s.postWood,s.interiorPlywood,...Object.values(s.deckFinishes??{}).filter(m=>m.map===s.texture)]);
  const apply=mat=>{
    if(!mat||this.seen.has(mat))return;
    this.seen.add(mat);
    if(this.frame&&!wood.has(mat)&&mat.map!==s.texture)return;
    if(!this.frame&&[s.interiorPlywood,s.lining,s.revealBack].includes(mat)){
     this.overrides.set(mat,{map:this.textures[3],normalMap:null,bumpMap:null,roughnessMap:null,
      roughness:.87,color:new T.Color(0xfffaf2),envMap:this.houseMap});
    }else if(wood.has(mat)||mat.map===s.texture){
     this.overrides.set(mat,{map:this.textures[0],normalMap:this.textures[1],normalScale:new T.Vector2(.65,.65),roughnessMap:this.textures[2],bumpMap:null,roughness:.92,color:mat.color.clone().multiplyScalar(.97),envMap:this.houseMap,envMapIntensity:.35});
    }else if(s.fills.slice(0,2).includes(mat)||s.roofFills.includes(mat)||mat===s.cassetteBack){
     this.overrides.set(mat,{bumpMap:this.coat,bumpScale:.00015,roughnessMap:this.coat,roughness:.155,metalness:.62,envMap:this.houseMap,envMapIntensity:.7});
    }else if(mat===s.profileMaterial||mat===s.entryProfile||mat===s.roofProfile){
     this.overrides.set(mat,{roughness:.093,metalness:.78,envMap:this.houseMap,envMapIntensity:.65});
    }else if(mat===s.deckFinishes?.steel||mat===s.triaPlinth?.[0]||mat===s.triaPlinth?.[1]){
     this.overrides.set(mat,{roughness:.26,metalness:.67,envMap:this.houseMap});
    }else if(mat===s.entryGlass||s.fills.slice(2).includes(mat)){
     this.overrides.set(mat,{roughness:.035,envMap:this.houseMap,envMapIntensity:.8});
    }
    if(this.overrides.originals.has(mat)&&!mat.transparent)softSun(mat,s.sun);
    if(this.frame)shadeJoints(mat);
  };
  // Selection swaps the material without rebuilding a panel. Prepare both
  // palettes, including whichever one is currently absent from the scene.
  for(const mat of [...s.fills,...s.roofFills])apply(mat);
  s.scene.traverse(o=>{
   if(Array.isArray(o.material))o.material.forEach(apply);
   else apply(o.material);
  });
  // The actual terrace boards are already separate solids, so retain their
  // geometry and wood-aligned UVs. Only change the surface maps.
  if(this.frame)return;
  const terrace=s.deckFinishes?.terrace;
  if(terrace&&!this.deckApplied?.has(terrace)){
   this.deckApplied??=new WeakSet();this.deckApplied.add(terrace);
   const shaded=this.overrides.originals.has(terrace);
   this.overrides.set(terrace,{map:this.textures[0],normalMap:this.textures[1],normalScale:new T.Vector2(.45,.45),roughnessMap:this.textures[2],roughness:.88,bumpMap:null,color:new T.Color(0xe5ddd1),envMap:this.houseMap,envMapIntensity:.3});
   if(!shaded)softSun(terrace,s.sun);
  }
 }
 updateEnvironment(){
  const s=this.stage;
  if(!s.filled||!s.clearing)return;
  if(!this.forest.complete){
   this.houseMap=s.clearing.reflection;
   return;
  }
  if(this.source===s.clearing&&this.layoutKey===this.forest.layoutKey&&this.setting===s.clearing.setting)return;
  this.setting=s.clearing.setting;
  const target=captureClearing(s,this.forest);
  this.probe?.dispose();this.probe=target;
  this.source=s.clearing;this.layoutKey=this.forest.layoutKey;
  this.houseMap=target.texture;
  this.setting?.reflect?.(this.houseMap);
  if(this.setting?.water){
   this.setting.water.envMap=this.houseMap;
   this.setting.water.needsUpdate=true;
  }
  for(const [mat] of this.overrides.originals){
   mat.envMap=this.houseMap;mat.needsUpdate=true;
  }
 }
 render(){
  const s=this.stage,{r,scene,sun}=s;
  const preset=lighting[s.activeLight]??lighting.frame;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=this.frame?1.18:s.activeLight==='night'?1.1:1.04;
  s.sky.intensity=preset.ambient*(this.frame ? .8 : .56);sun.intensity=preset.power*1.35;
  scene.environment=s.filled?s.clearing?.reflection??null:null;scene.environmentIntensity=.65;
  if(this.forest.refresh())r.shadowMap.needsUpdate=true;
  r.getSize(this.size);
  const ratio=s.snapshotActive?1:Math.min(this.frame?1.5:r.getPixelRatio(),1.5,Math.sqrt((this.frame?3000000:this.forest.budget.pixels)/(this.size.x*this.size.y)));
  const key=[this.size.x,this.size.y,ratio].join(':');
  if(key!==this.dimensions){
   this.dimensions=key;this.composer.setSize(Math.round(this.size.x*ratio),Math.round(this.size.y*ratio));

   this.fxaa.uniforms.resolution.value.set(1/(this.size.x*ratio),1/(this.size.y*ratio));
  }
  // Screen-space occlusion darkens the lining at eye height after settling.
  this.ao.enabled=!s.cutaway&&!s.walk;
  const hidden=[];
  s.landscape?.traverse(o=>{if(o.isInstancedMesh&&o.userData.nature&&o.visible){hidden.push(o);o.visible=false}});
  const ground=s.filled?s.clearing?.ground:null,original=ground?.material;
  if(ground)ground.material=this.forest.ground(original);
  try{
   this.updateEnvironment();
   if(s.filled&&this.forest.complete)this.forest.sight.grass(s.landscape);
   this.materials();
   for(const [mat] of this.overrides.originals){
    mat.envMapIntensity=mat.transparent?1.1:mat.metalness>.5?2.45:.72;
   }
   if(!this.frame)applyFinish(s);
   if(ground&&this.sunGround!==ground.material){
    this.sunGround=ground.material;softSun(ground.material,sun);
   }
   s.cam.updateMatrixWorld();
   const moving=!this.motion.equals(s.cam.matrixWorld);
   this.motion.copy(s.cam.matrixWorld);
   if(moving&&s.filled)this.forest.measureMotion();
   clearTimeout(this.settle);
   // Retain native MSAA on subpixel seams during the entire walk. Switching
   // to the single-sample postprocess buffer on rest broke the seam lines.
   if((s.walk||s.enteringWalk)&&!s.snapshotActive){
    r.render(scene,s.cam);
   }else if(moving&&!s.snapshotActive&&this.drawn){
    this.settle=setTimeout(()=>s.draw(),140);
    r.render(scene,s.cam);
   }else this.composer.render();
   this.drawn=true;
  }finally{this.forest.sight.restore();for(const o of hidden)o.visible=true;if(ground)ground.material=original}

 }
 dispose(){
  const s=this.stage,{r,scene,sun}=s;
  this.overrides.restore();
  if(s.finish)applyFinish(s);
  // Lighting can change while the quality renderer owns the shared materials.
  if(s.clearing)for(const mat of [...s.fills,s.entryGlass])mat.envMap=s.clearing.reflection;
  this.textures.forEach(t=>t.dispose());this.coat.dispose();
  if(this.setting?.water){this.setting.water.envMap=null;this.setting.water.needsUpdate=true}
  this.setting?.reflect?.(null);
  this.forest.dispose();
  clearTimeout(this.settle);this.probe?.dispose();
  for(const pass of [this.beauty,this.ao,this.output,this.fxaa])pass.dispose();this.composer.dispose();
  r.toneMapping=this.saved.tone;r.toneMappingExposure=this.saved.exposure;
  scene.environment=this.saved.environment;scene.environmentIntensity=this.saved.environmentIntensity;
  const preset=lighting[s.activeLight]??lighting.frame;s.sky.intensity=preset.ambient;sun.intensity=preset.power;
  sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.copy(this.saved.shadowSize);
  r.shadowMap.type=this.saved.shadowType;sun.shadow.radius=this.saved.shadowRadius;r.shadowMap.needsUpdate=true;
 }
}
