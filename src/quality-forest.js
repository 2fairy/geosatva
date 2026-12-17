import {Sightline} from './sightline.js';
import {DetailBudget} from './world-detail.js';
import {setMeadowProgress} from './meadow.js';
import {Box3,Group,Vector3,Matrix4,InstancedMesh} from 'three';
import {portraitTree,treeTemplate} from './snapshot-trees.js';
import {forestLayout,gardenStone} from './forest-layout.js';
import {chooseLod} from './clearing.js';
import {createBatches,disposeQualityForest,surfaceMap,addWoodlandDetail} from './quality-forest-assets.js';
import {deckGround} from './deck.js';

// A single instanced buffer contains the eye pass first, followed by any
// additional casters needed only by the directional light.
function showCasters(){this.count=this.userData.shadowCount}
function showVisible(){this.count=this.userData.eyeCount}

// Same authored tree identities and clearing as the standard mode, with the
// current Travinki geometry and surface shaders. No changes to house data.
export class QualityForest {
 constructor(stage){
  this.stage=stage;this.group=new Group();this.group.position.y=deckGround;stage.scene.add(this.group);
  this.last=new Vector3(Infinity,0,0);this.trees=new Map();this.grounds=new Map();
  this.sight=new Sightline();this.templates=new Map();this.portraits=[];this.budget=new DetailBudget(globalThis.navigator);
 }
 get level(){return this.budget.level}
 measureMotion(){
  if(this.stage.renderTier!=null||this.measurement||!this.complete)return;
  this.measurement=requestAnimationFrame(now=>{
   this.measurement=0;
   this.budget.sample(now-this.previousFrame);
   this.previousFrame=now;
  });
 }
 start(layout){
  this.releasePortraits();
  this.layout=layout;
  this.rows=layout.filter(d=>d.familyId.startsWith('T'));
  this.other=layout.filter(d=>!d.familyId.startsWith('T')&&!gardenStone(d));
  const indices=[0,0];
  for(const d of this.rows){
   const pine=['T11','T12','T01'].includes(d.familyId);
   d.key=(pine?0:2)+(indices[+pine]++%2);
   d.matrix=new Matrix4().makeRotationY(d.rotation+d.x)
    .scale(new Vector3(pine?1.05:1.13,pine?1.45:1.56,pine?1.05:1.13).multiplyScalar(d.scale))
    .setPosition(d.x,d.y,d.z);
  }
  this.queue=[];
  // The cheap stand fills the entire site first. Upgrade the same seed in
  // place, so the forest never switches species at a fixed world radius.
  for(const high of [false,true])for(const key of [...new Set(this.rows.map(d=>d.key))].sort()){
   const id=key+(high?4:0);
   this.queue.push(()=>{
    if(!this.templates.has(id))this.templates.set(id,portraitTree(treeTemplate(key),!high));
    const tree=new Group(),bounds=new Box3();
    for(const src of this.templates.get(id).children){
     if(!src.geometry.boundingBox)src.geometry.computeBoundingBox();
     bounds.union(src.geometry.boundingBox);
     const m=new InstancedMesh(src.geometry,src.material,this.rows.length);
     m.visible=false;m.count=0;m.castShadow=high;m.receiveShadow=true;m.userData.nature=true;
     if(high){m.onBeforeShadow=showCasters;m.onAfterShadow=showVisible}
     tree.add(m);
    }
    for(const d of this.rows)if(d.key===key){
     d[high?'highBounds':'lowBounds']=bounds.clone().applyMatrix4(d.matrix).translate(this.group.position);
    }
    this.portraits[id]=tree;this.group.add(tree);
   });
  }
  this.steps=this.queue.length;this.signature=null;this.last.x=Infinity;
 }
 placeTrees(reflection=false){
  const {cam,controls,surveyTarget}=this.stage,walk=this.stage.walk||this.stage.enteringWalk||this.stage.previewingSite&&!surveyTarget;
  const target=surveyTarget??controls.target;
  const axis=target.clone().sub(cam.position).setY(0),depth=axis.length();
  axis.normalize();
  const next=[],casters=[],s=this.stage;
  const tier=s.snapshotActive?3:s.renderTier??2;
  const radius=s.renderTier==null&&!s.snapshotActive?this.budget.radius:
   (walk?[5.5,9,13,22]:[10,14,19,26])[tier];
  const cull=!reflection&&(cam.isPerspectiveCamera||cam.isOrthographicCamera);
  if(cull)this.sight.update(cam,(walk?[4.5,7.5,11,Infinity]:[6,10,16,Infinity])[tier]);
  for(const d of this.rows){
   const dx=d.x-cam.position.x,dz=d.z-cam.position.z,along=dx*axis.x+dz*axis.z;
   const distance=Math.hypot(dx,dz);
   const blocked=!reflection&&!walk&&(distance<5*d.scale||
    (along>=0&&along<depth&&Math.abs(dx*axis.z-dz*axis.x)<5.4*d.scale));
   const range=walk?distance:Math.min(distance,Math.hypot(d.x-target.x,d.z-target.z));
   // The six asynchronous reflection faces share a stationary view at the
   // house. Turning or changing presentation quality must not split a crown.
   const centreSq=d.x*d.x+d.z*d.z;
   if(!reflection){
    d.high=range<radius+(d.high&&d.tier===tier?1.5:0);
    d.tier=tier;
   }
   const detailed=reflection?centreSq<19*19:d.high;
   const index=detailed&&this.portraits[d.key+4]?d.key+4:d.key;
   const bounds=index>=4?d.highBounds:d.lowBounds;
   const visible=blocked||!this.portraits[index]||(cull&&!this.sight.tree(d,bounds))?-1:index;
   if(!reflection)d.visibleIndex=visible;
   next.push(visible);
   // During a walk the sun map stays valid as the viewer turns or changes
   // tier. Nearby crowns keep their original silhouettes even off camera.
   const inSun=centreSq<21*21;
   const casts=!reflection&&!blocked&&(walk?d.high||inSun:d.high&&inSun);
   casters.push(visible>=4?visible:casts&&this.portraits[d.key+4]?d.key+4:-1);
  }
  const shadowKey=casters.join(','),signature=next.join(',')+':'+shadowKey;
  const shadows=!reflection&&this.shadowKey!==shadowKey;
  if(!reflection)this.shadowKey=shadowKey;
  if(this.visibleKey===signature)return shadows;
  this.visibleKey=signature;
  for(const t of this.portraits.filter(Boolean))for(const m of t.children)m.count=0;
  next.forEach((id,i)=>{
   if(id>=0)for(const m of this.portraits[id].children)m.setMatrixAt(m.count++,this.rows[i].matrix);
  });
  for(const t of this.portraits.filter(Boolean))for(const m of t.children)m.userData.eyeCount=m.count;
  casters.forEach((id,i)=>{
   if(id>=0&&id!==next[i])for(const m of this.portraits[id].children)m.setMatrixAt(m.count++,this.rows[i].matrix);
  });
  for(const t of this.portraits.filter(Boolean))for(const m of t.children){
   m.visible=m.count>0;m.boundingSphere=null;
   if(!m.visible)continue;
   m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);
   m.instanceMatrix.needsUpdate=true;
   // Three tests the object's sphere before invoking onBeforeShadow.
   if(m.count!==m.userData.eyeCount)m.computeBoundingSphere();
   m.userData.shadowCount=m.count;m.count=m.userData.eyeCount;
  }
  return shadows;
 }
 schedule(){
  if(this.job)return;
  this.job=requestAnimationFrame(()=>{
   this.job=0;
   if(!this.group.parent||!this.stage.filled||this.stage.planning&&!this.stage.previewingSite)return;
   // Keep the existing instances visible while operating a moving tray.
   // A single queued job resumes the very same tree after a walk or exit.
   if(this.stage.gardenMotion){this.schedule();return}
   const begin=performance.now();
   do{
    this.queue.shift()?.();
    const progress=this.steps?1-this.queue.length/this.steps:1;
    this.growing=setMeadowProgress(this.stage.landscape,progress,this.budget.quality);
   }while(this.growing&&!this.queue.length&&performance.now()-begin<6);
   // Coalesce intermediate paints while still yielding between costly builds.
   if(this.queue.length%2)this.schedule();
   else this.stage.draw();
  });
 }
 refresh(){
  const s=this.stage;this.group.visible=!!s.filled;
  if(!s.filled)return false;
  if(!this.layout||this.plans!==s.plans||this.entry!==s.entryPreview||this.sourceLayout!==s.clearing?.layout){
   this.sourceLayout=s.clearing?.layout;
   this.plans=s.plans;this.entry=s.entryPreview;
   const layout=this.sourceLayout??forestLayout(s.plans??[],s.entryPreview);
   const key=(s.settingKind??'forest')+layout.map(d=>d.id+':'+d.x+','+d.z).join(';');
   if(key!==this.layoutKey){this.layoutKey=key;this.start(layout)}
  }
  const progress=this.steps?1-this.queue.length/this.steps:1;
  if(!s.gardenMotion)this.growing=setMeadowProgress(s.landscape,progress,this.budget.quality);
  this.complete=!this.growing&&!this.queue.length;
  if(!this.complete)this.schedule();
  s.onWorldProgress?.(this.complete?1:.12+.79*progress);
  const changed=this.placeTrees();
  if(this.signature&&this.time===s.activeLight&&this.last.distanceToSquared(s.cam.position)<.64)return changed;
  this.last.copy(s.cam.position);this.time=s.activeLight;
  for(const d of this.other)d.lod=chooseLod(Math.hypot(d.x-this.last.x,d.z-this.last.z,this.last.y-d.y),d.lod);
  const signature=this.time+this.other.map(d=>d.id+':'+d.lod).join(',');
  if(signature===this.signature)return changed;
  this.signature=signature;this.batches?.dispose();for(const m of this.trees.values())m.dispose();this.trees.clear();
  this.batches=createBatches(this.other,this.time==='night',s.plans,this.trees);this.group.add(this.batches);
  return true;
 }
 ground(original){
  if(!this.grounds.has(original)){
   for(const m of this.grounds.values())m.dispose();this.grounds.clear();
   const mat=original.clone();mat.color.setHex(0xc1cabd); // Replace the older woodland shader, do not stack two versions.
   addWoodlandDetail(mat,'soil',surfaceMap('forestFloor'),1,null,{value:1});
   this.grounds.set(original,mat);
  }
  return this.grounds.get(original);
 }
 releasePortraits(){
  for(const tree of this.portraits.filter(Boolean)){
   for(const m of tree.children)m.dispose();
   tree.removeFromParent();
  }
  this.visibleKey=this.shadowKey=null;
  this.portraits=[];
 }
 dispose(){
  if(this.job)cancelAnimationFrame(this.job);
  if(this.measurement)cancelAnimationFrame(this.measurement);
  this.stage.onWorldProgress?.(1);
  this.releasePortraits();
  for(const tree of this.templates?.values()??[])for(const mesh of tree.children){mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose()}
  this.batches?.dispose();for(const m of this.trees.values())m.dispose();this.trees.clear();
  for(const m of this.grounds.values())m.dispose();this.grounds.clear();
  this.group.removeFromParent();disposeQualityForest();
 }
}
