import {applyFinish} from './facade-finish.js';
import * as T from 'three';
import {EffectComposer} from '../node_modules/three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from '../node_modules/three/examples/jsm/postprocessing/RenderPass.js';
import {SSAOPass} from '../node_modules/three/examples/jsm/postprocessing/SSAOPass.js';
import {OutputPass} from '../node_modules/three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from '../node_modules/three/examples/jsm/postprocessing/ShaderPass.js';
import {FXAAShader} from '../node_modules/three/examples/jsm/shaders/FXAAShader.js';
import {lighting} from './clearing.js';
import {ClearingProbe,prepareLandscape} from './quality-probe.js';
import {shadeJoints} from './frame-shading.js';
import {softSun,contactShadows} from './quality-shadows.js';
import {timberSurface,veneer} from './quality-textures.js';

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
function sameProbe(key,stage,forest){
 return key&&key.source===stage.clearing&&key.setting===stage.clearing?.setting&&
  key.layoutKey===forest.layoutKey&&key.probeLight===stage.activeLight&&key.probeSite===stage.settingKind;
}
function setReflection(material,map){
 if(material.envMap===map)return;
 // Three detects a different environment texture when binding a material.
 if(!!map!==!!material.envMap)material.needsUpdate=true;
 material.envMap=map;
}
function reflectSetting(setting,map){
 setting?.reflect?.(map);
 if(setting?.water)setReflection(setting.water,map);
}
export class QualityMode {
 static async create(stage){
  const filled=!!stage.filled;
  const Forest=filled?(await import('./quality-forest.js')).QualityForest:null;
  if(stage.qualityDisabled||stage.qualityMode||filled!==!!stage.filled)return null;
  const textures=timberSurface();
  if(stage.filled)textures.push(veneer());
  for(const texture of textures)texture.anisotropy=Math.min(8,stage.r.capabilities.getMaxAnisotropy());
  return new QualityMode(stage,textures,Forest);
 }
 constructor(stage,textures,Forest){
  this.frame=!stage.filled;this.stage=stage;this.textures=textures;this.overrides=new MaterialOverrides();this.seen=new WeakSet();
  const {r,scene,sun}=stage;
  this.saved={tone:r.toneMapping,exposure:r.toneMappingExposure,environment:scene.environment,environmentIntensity:scene.environmentIntensity,shadowSize:sun.shadow.mapSize.clone(),shadowType:r.shadowMap.type,shadowRadius:sun.shadow.radius};
  this.coat=coatingMap();
  this.forest=Forest?new Forest(stage):null;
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
  sun.shadow.map?.dispose();sun.shadow.map=null;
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
 bindHouseMap(map){
  this.houseMap=map;
  for(const [mat] of this.overrides?.originals??[])setReflection(mat,map);
 }
 cancelProbe(){
  if(this.probeSlot!=null)cancelAnimationFrame(this.probeSlot);
  this.probeSlot=null;
  this.pendingProbe?.releaseMaterials();
  this.pendingProbe?.target.dispose();
  this.pendingProbe=null;
 }
 probeReady(){
  const s=this.stage;
  return !this.disposed&&!this.frame&&s.filled&&(!s.planning||s.previewingSite)&&s.clearing&&!s.loading&&this.forest.complete;
 }
 reflectionProgress(){
  if(!this.probeReady()||sameProbe(this,this.stage,this.forest)||sameProbe(this.failedProbe,this.stage,this.forest))return 1;
  return (this.pendingProbe?.face??0)/6;
 }
 updateEnvironment(){
  const s=this.stage,forest=this.forest;
  if(this.disposed)return;
  if(s.filled&&s.clearing&&this.skySource!==s.clearing){
   this.skySource=s.clearing;
   // loadLandscape also assigns the sky to shared panel materials.
   this.bindHouseMap(this.source?this.houseMap:s.clearing.reflection);
  }
  if(!this.probeReady()){if(this.pendingProbe)this.cancelProbe();return}
  if(this.pendingProbe&&!sameProbe(this.pendingProbe.key,s,forest))this.cancelProbe();
  if(this.failedProbe&&!sameProbe(this.failedProbe,s,forest))this.failedProbe=null;
  if(s.gardenMotion||this.failedProbe||sameProbe(this,s,forest))return;
  if(!this.pendingProbe){
   const job=this.pendingProbe=new ClearingProbe(s,forest);
   job.key={source:s.clearing,setting:s.clearing.setting,layoutKey:forest.layoutKey,
    probeLight:s.activeLight,probeSite:s.settingKind};
  }
  if(this.probeSlot==null&&!this.pendingProbe.preparing)this.queueProbe(this.pendingProbe);
 }
 queueProbe(job){
  this.probeSlot=requestAnimationFrame(()=>{
   if(this.pendingProbe!==job)return;
   this.probeSlot=null;
   const s=this.stage;
   if(!this.probeReady()||!sameProbe(job.key,s,this.forest)){this.cancelProbe();return}
   // The tray draws again on landing, so there is no need to poll it.
   if(s.gardenMotion)return;
   if(!job.prepared&&s.r.compileAsync){
    try{
     job.preparing=job.prepare();
     const resume=()=>{
      job.preparing=null;
      if(this.pendingProbe===job)this.queueProbe(job);
     };
     job.preparing.then(resume,resume);
     return;
    }catch{job.releaseMaterials()}
   }
   if(job.face<6){
    try{job.captureFace();s.onWorldProgress?.(1)}
    catch(error){
     this.failedProbe=job.key;this.cancelProbe();s.onWorldProgress?.(1);
     console.warn('Clearing reflection unavailable',error);return;
    }
    if(this.pendingProbe===job)this.queueProbe(job);
    return;
   }
   // Let the last face finish in its own frame. Publish once, then draw
   // the house with the newly prefiltered reflection in this next slot.
   job.releaseMaterials();
   const previous=this.probe;
   if(this.setting!==job.key.setting)reflectSetting(this.setting,null);
   this.pendingProbe=null;this.probe=job.target;
   Object.assign(this,job.key);
   this.bindHouseMap(this.probe.texture);
   reflectSetting(this.setting,this.houseMap);
   previous?.dispose();
   s.draw();
  });
 }
 render(){
  const s=this.stage,{r,scene,sun}=s;
  const preset=lighting[s.activeLight]??lighting.frame;
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=this.frame?1.18:s.activeLight==='night'?1.1:1.04;
  s.sky.intensity=preset.ambient*(this.frame ? .8 : .56);sun.intensity=preset.power*1.35;
  scene.environment=s.filled?s.clearing?.reflection??null:null;scene.environmentIntensity=.65;
  if(this.forest?.refresh())r.shadowMap.needsUpdate=true;
  const exportFrame=s.snapshotActive||s.exportingFrame;
  const tier=s.renderTier??2;
  const effects=!s.previewingSite&&(exportFrame||!s.walk&&!s.enteringWalk&&tier>=2);
  // Do not resize or run the AO targets during a walk. Keep the shadow
  // atlas stable across adjacent adaptive levels to avoid shader stalls.
  const detail=s.graphics?.mode==='detail';
  const shadow=Math.min(r.capabilities.maxTextureSize,detail?4096:s.graphics?.mode==='smooth'?1280:2048);
  if(sun.shadow.mapSize.x!==shadow){
   sun.shadow.mapSize.set(shadow,shadow);sun.shadow.map?.dispose();sun.shadow.map=null;
   r.shadowMap.needsUpdate=true;
  }
  if(effects){
   r.getDrawingBufferSize(this.size);
   const {x:w,y:h}=this.size,key=w+':'+h;
   if(key!==this.dimensions){
    this.dimensions=key;this.composer.setSize(w,h);
    this.fxaa.uniforms.resolution.value.set(1/w,1/h);
   }
  }
  // Eye-level ambient occlusion would also occlude glazing and darken the
  // room after a frame settles. Retain the actual sun and fixture shadows.
  this.ao.enabled=!s.cutaway&&!s.walk&&!s.previewingSite;
  const ground=s.filled?s.clearing?.ground:null,restore=prepareLandscape(s,this.forest);
  try{
   this.updateEnvironment();
   if(s.filled&&this.forest?.complete)this.forest.sight.grass(s.landscape);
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
   if(moving&&s.filled)this.forest?.measureMotion();
   clearTimeout(this.settle);
   // Retain native MSAA on subpixel seams during the entire walk. Switching
   // to the single-sample postprocess buffer on rest broke the seam lines.
   if(!effects){
    r.render(scene,s.cam);
   }else if(moving&&!s.snapshotActive&&this.drawn){
    this.settle=setTimeout(()=>s.draw(),140);
    r.render(scene,s.cam);
   }else this.composer.render();
   this.drawn=true;
  }finally{this.forest?.sight.restore();restore()}

 }
 dispose(){
  const s=this.stage,{r,scene,sun}=s;
  this.disposed=true;this.cancelProbe();
  this.overrides.restore();
  if(s.finish)applyFinish(s);
  // Lighting can change while the quality renderer owns the shared materials.
  if(s.clearing)for(const mat of [...s.fills,s.entryGlass])mat.envMap=s.clearing.reflection;
  this.textures.forEach(t=>t.dispose());this.coat.dispose();
  reflectSetting(this.setting,null);
  this.forest?.dispose();
  clearTimeout(this.settle);this.probe?.dispose();
  for(const pass of [this.beauty,this.ao,this.output,this.fxaa])pass.dispose();this.composer.dispose();
  r.toneMapping=this.saved.tone;r.toneMappingExposure=this.saved.exposure;
  scene.environment=this.saved.environment;scene.environmentIntensity=this.saved.environmentIntensity;
  const preset=lighting[s.activeLight]??lighting.frame;s.sky.intensity=preset.ambient;sun.intensity=preset.power;
  sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.copy(this.saved.shadowSize);
  r.shadowMap.type=this.saved.shadowType;sun.shadow.radius=this.saved.shadowRadius;r.shadowMap.needsUpdate=true;
 }
}
