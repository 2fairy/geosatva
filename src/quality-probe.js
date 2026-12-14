import {deckGround} from "./deck.js";
import {CubeCamera,WebGLCubeRenderTarget,HalfFloatType} from 'three';

// Capture the clearing in linear light. WebGLRenderer prefilters this cube
// for the different roughnesses of the coating, profiles and glass.
export function captureClearing(stage,forest){
 const {scene,r,landscape,sky,sun,clearing}=stage;
 const target=new WebGLCubeRenderTarget(256,{type:HalfFloatType});
 const camera=new CubeCamera(.1,160,target);
 camera.position.set(0,2.1,0);
 const dome=clearing.dome,position=dome.position.clone();
 const hidden=scene.children.filter(o=>o.visible&&![landscape,sky,sun,forest.group].includes(o));
 const trees=forest.portraits.filter(t=>!t.visible);
 const shadows=r.shadowMap.enabled;
 try{
  for(const o of hidden)o.visible=false;
  forest.placeTrees?.(true);
  for(const t of trees)t.visible=true;
  dome.position.copy(camera.position).sub(landscape.position);
  r.shadowMap.enabled=false;
  camera.update(r,scene);
  return target;
 }catch(error){target.dispose();throw error}
 finally{
  r.shadowMap.enabled=shadows;
  for(const o of hidden)o.visible=true;
  forest.placeTrees?.();
  for(const t of trees)t.visible=false;
  dome.position.copy(position);
 }
}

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
