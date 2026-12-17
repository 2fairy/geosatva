import {settingPlan} from './setting-plan.js';
import {cloudLayer} from './sky-clouds.js';
import {gardenStone} from './forest-layout.js';
import {horizon} from './forest-horizon.js';
import * as T from 'three';
import {relief} from "./terrain.js";
import {facadeEnvironment} from './exterior-materials.js';

export const lighting={
 frame:{sky:0xe0ecff,ground:0xcab69e,ambient:1.58,sun:0xfff0d8,power:2.25,position:[-8,10,6],inside:0},
 day:{sky:0xe7f2ff,ground:0xe1c696,ambient:1.88,sun:0xffdcab,power:3.18,position:[-10,9,-7],inside:0},
 evening:{sky:0xc6ceff,ground:0xe9a475,ambient:1.17,sun:0xffb467,power:3.3,position:[-10,4,-10],inside:.48},
 night:{sky:0x9abbff,ground:0x6982bd,ambient:.64,sun:0xabcaff,power:1.14,position:[-9,11,-10],inside:1.15}
};
export function lightScene(stage,key){
 const preset=lighting[key];
 if(!stage.sky||!preset)return;
 stage.sky.color.setHex(preset.sky);
 stage.sky.groundColor.setHex(preset.ground);
 stage.sky.intensity=preset.ambient;
 stage.sun.position.set(...preset.position);
 stage.sun.color.setHex(preset.sun);
 stage.sun.intensity=preset.power;
 for(const mat of stage.fills.slice(0,2))mat.userData.interior.value=preset.inside;
 if(stage.windowLight)stage.windowLight.intensity=preset.inside*4.2;
 stage.r.shadowMap.needsUpdate=true;
}

export function clearingGeometry(){
 const g=new T.PlaneGeometry(140,140,256,256).rotateX(-Math.PI/2),p=g.attributes.position;
 const colors=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  p.setY(i,relief(x,z));
  const c=new T.Color(0x53643b).lerp(new T.Color(0x99805b),.42+.2*Math.sin(x*1.3+z)+.2*Math.sin(z*.6-x*.3)+.14*Math.sin(i*213));
  colors.push(...c);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
// The clearing switches between standard and enhanced soil at draw time.
// Feather both materials into the exact sky texel behind each edge pixel.
export function borderBlend(backdrop){
 const prepared=new WeakSet();
 return (_renderer,_scene,_camera,_geometry,material)=>{
  if(!material.isMeshStandardMaterial||prepared.has(material))return;
  prepared.add(material);
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|clearing-rim';
  material.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer);
   shader.uniforms.horizonMap={value:backdrop};
   shader.uniforms.horizonOffset={value:backdrop.offset};
   shader.vertexShader='varying vec3 rimPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    rimPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
   shader.fragmentShader='varying vec3 rimPoint; uniform sampler2D horizonMap; uniform vec2 horizonOffset;\n'+shader.fragmentShader
    .replace('#include <opaque_fragment>',`
     float rimFade=smoothstep(55.,69.,max(abs(rimPoint.x),abs(rimPoint.z)));
     if(rimFade>0.){
      vec3 ray=normalize(rimPoint-cameraPosition);
      vec2 uvSky=vec2(atan(ray.z,-ray.x)*0.159154943,0.5+asin(clamp(ray.y,-1.,1.))*0.318309886);
      outgoingLight=mix(outgoingLight,texture2D(horizonMap,uvSky+horizonOffset).rgb,rimFade);
     }
     #include <opaque_fragment>`)
    .replace('#include <fog_fragment>',`
     vec3 clearRim=gl_FragColor.rgb;
     #include <fog_fragment>
     gl_FragColor.rgb=mix(gl_FragColor.rgb,clearRim,rimFade);`);
  };
  material.needsUpdate=true;
 };
}

export async function makeClearing(key){
 const [{createBatches},{forestLayout},{createCover}]=await Promise.all([import('./forest-assets.js'),import('./forest-layout.js'),import('./forest-cover.js')]);
 const sky=new T.Group(),night=key==='night',evening=key==='evening';
 const ground=new T.Mesh(clearingGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 ground.receiveShadow=true;sky.add(ground);
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,280);
 gradient.addColorStop(0,night?'#040a20':evening?'#474666':'#477bb2');
 if(!night&&!evening)gradient.addColorStop(.76,"#719ec7");
 gradient.addColorStop(1,night?'#172d47':evening?'#ffc18a':'#e0e6dc');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512);
 if(!night)cloudLayer(ctx,evening);
 if(night){
  const halo=ctx.createRadialGradient(210,205,5,210,205,38);
  halo.addColorStop(0,'#ffffef');halo.addColorStop(.15,'#c7e4ff88');halo.addColorStop(1,'#93bbff00');
  ctx.fillStyle=halo;ctx.fillRect(170,165,80,80);
 }
 const backdrop=new T.CanvasTexture(horizon(canvas,key));backdrop.colorSpace=T.SRGBColorSpace;
 // Match the visible horizon, using a small separate map for PMREM.
 const reflection=facadeEnvironment(backdrop);
 const dome=new T.Mesh(new T.SphereGeometry(95,64,32),new T.MeshBasicMaterial({map:backdrop,side:T.BackSide,fog:false}));
 const fog=new T.Fog(night?0x102335:evening?0x555955:0x354f48,21,64);
 // A background sphere must never occlude distant cabins on a wide plan.
 dome.material.depthWrite=false;dome.renderOrder=-1000;
 backdrop.wrapS=T.RepeatWrapping;
 ground.onBeforeRender=borderBlend(backdrop);
 sky.add(dome);

 const trees=new Map();
 function clearTrees(){for(const mat of trees.values())mat.dispose();trees.clear()}
 let layout,cover,batches,previous,previousEntry,signature,kind,setting,model,previousTent;
 const last=new T.Vector3(Infinity,0,0);
 function refresh(plans,entry,cam,enhanced=false,stage){
  dome.position.copy(cam.position).sub(sky.position);
  backdrop.offset.y=Math.atan(Math.max(0,cam.position.y-2)/88)/Math.PI;
  const depth=cam.isOrthographicCamera?cam.position.distanceTo(stage?.surveyTarget??sky.position):
   stage?.controls&&!stage.walk&&!stage.enteringWalk&&!stage.previewingSite?cam.position.distanceTo(stage.controls.target):0;
  fog.near=Math.max(15,depth+3);fog.far=fog.near+49;
  const nextKind=stage?.settingKind??'forest';
  const tent=!stage?.referenceRoom?stage?.generatedHome?.canopy:null;
  const pool=stage?.generatedHome?.poolFloor;
  const rebuild=previous!==plans||previousEntry!==entry||kind!==nextKind||model!==stage?.model;
  // Only a switch between a deck and a ground pitch changes the grass
  // exclusion. Keep the entire tree layout and its GPU batches in place.
  const groundChanged=rebuild||!!previousTent!==!!tent;
  if(groundChanged)setting=settingPlan(nextKind,stage?.model,plans,entry);
  if(rebuild){
   model=stage?.model;kind=nextKind;previousEntry=entry;
   clearTrees();previous=plans;layout=forestLayout(plans,entry,setting);
   signature=null;
  }
  if(groundChanged){
   // Grade the source field before the room borrows its display geometry.
   pool?.soil(null);
   if(cover){cover.removeFromParent();cover.traverse(release)}
   cover=createCover(plans,entry,night,ground,layout,setting,stage);sky.add(cover);
  }
  if(tent&&(previousTent!==tent||groundChanged))stage.generatedHome.grade(ground.geometry,true);
  previousTent=tent;
  pool?.soil(ground);
  const changed=setting?.paint?.(stage.finish);
  // The reflection probe keys a capture by setting identity. Supersede
  // stale cube faces after a batch swap, without rebuilding the site.
  if(changed)setting={...setting};
  const refreshShadows=groundChanged||changed;
  if(enhanced){
   if(batches){batches.dispose();batches=null;clearTrees();signature=null}
   return !!refreshShadows;
  }
  if(signature&&last.distanceToSquared(cam.position)<.64)return !!refreshShadows;
  last.copy(cam.position);
  const visible=[];
  for(const d of layout){
   if(gardenStone(d))continue;
   const distance=Math.hypot(d.x-last.x,d.z-last.z,last.y-d.y);
   d.lod=chooseLod(distance,d.lod);visible.push(d);
  }
  const next=visible.map(d=>d.id+':'+d.lod).join(',');
  if(signature===next)return !!refreshShadows;
  signature=next;batches?.dispose();batches=createBatches(visible,night,plans,trees);sky.add(batches);
  return true;
 }
 function release(o){if(o.material?.map?.userData?.garden)o.material.map.dispose();if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()}
 return {sky,dome,ground,fog,reflection,refresh,get layout(){return layout},get setting(){return setting},dispose(){clearTrees();batches?.dispose();sky.removeFromParent();sky.traverse(release);backdrop.dispose();reflection.dispose()}};
}

export function chooseLod(distance, previous, threshold = 38, hysteresis = 4) {
  if (!Number.isFinite(distance) || distance < 0) throw new Error('Invalid camera distance');
  const near = previous === 0 ? 14 : previous === undefined ? 12 : 10;
  if (distance < near) return 0;
  if (previous === 0) return distance > threshold + hysteresis ? 2 : 1;
  if (previous === 1) return distance > threshold + hysteresis ? 2 : 1;
  if (previous === 2) return distance < threshold - hysteresis ? 1 : 2;
  return distance > threshold ? 2 : 1;
}
