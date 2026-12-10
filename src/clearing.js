import {horizon} from './forest-horizon.js';
import * as T from 'three';
import {relief} from "./terrain.js";

export const lighting={
 frame:{sky:0xe0ecff,ground:0xcab69e,ambient:1.58,sun:0xfff0d8,power:2.25,position:[-8,10,6],inside:0},
 day:{sky:0xe7f2ff,ground:0xd9d3b2,ambient:1.85,sun:0xfff3d9,power:2.75,position:[-8,13,-8],inside:0},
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
export async function makeClearing(key){
 const [{createBatches},{forestLayout},{createCover}]=await Promise.all([import('./forest-assets.js'),import('./forest-layout.js'),import('./forest-cover.js')]);
 const sky=new T.Group(),night=key==='night',evening=key==='evening';
 const ground=new T.Mesh(clearingGeometry(),new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
 ground.receiveShadow=true;sky.add(ground);
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
 const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,280);
 gradient.addColorStop(0,night?'#040a20':evening?'#474666':'#477bb2');
 gradient.addColorStop(1,night?'#172d47':evening?'#ffc18a':'#e0e6dc');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512);
 if(night){
  const halo=ctx.createRadialGradient(210,205,5,210,205,38);
  halo.addColorStop(0,'#ffffef');halo.addColorStop(.15,'#c7e4ff88');halo.addColorStop(1,'#93bbff00');
  ctx.fillStyle=halo;ctx.fillRect(170,165,80,80);
 }
 const reflection=new T.CanvasTexture(canvas);reflection.colorSpace=T.SRGBColorSpace;reflection.mapping=T.EquirectangularReflectionMapping;
 const backdrop=new T.CanvasTexture(horizon(canvas,key));backdrop.colorSpace=T.SRGBColorSpace;
 const dome=new T.Mesh(new T.SphereGeometry(95,64,32),new T.MeshBasicMaterial({map:backdrop,side:T.BackSide,fog:false}));
 const fog=new T.Fog(night?0x102335:evening?0x555955:0x566f68,21,64);
 sky.add(dome);

 const trees=new Map();
 function clearTrees(){for(const mat of trees.values())mat.dispose();trees.clear()}
 let layout,cover,batches,previous,signature;
 const last=new T.Vector3(Infinity,0,0);
 function refresh(plans,entry,cam){
  dome.position.copy(cam.position);
  fog.near=Math.max(21,cam.position.length()+7);fog.far=fog.near+43;
  if(previous!==plans){
   clearTrees();previous=plans;layout=forestLayout(plans,entry);
   if(cover){cover.removeFromParent();cover.traverse(release)}
   cover=createCover(plans,entry,night,ground,layout);sky.add(cover);
   signature=null;
  }
  if(signature&&last.distanceToSquared(cam.position)<.64)return;
  last.copy(cam.position);
  const visible=[];
  for(const d of layout){
   const distance=Math.hypot(d.x-last.x,d.z-last.z,last.y-d.y);
   d.lod=chooseLod(distance,d.lod);visible.push(d);
  }
  const next=visible.map(d=>d.id+':'+d.lod).join(',');
  if(signature===next)return;
  signature=next;batches?.dispose();batches=createBatches(visible,night,plans,trees);sky.add(batches);
 }
 function release(o){o.geometry?.dispose();o.material?.dispose()}
 return {sky,fog,reflection,refresh,dispose(){clearTrees();batches?.dispose();sky.removeFromParent();sky.traverse(release);backdrop.dispose();reflection.dispose()}};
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
