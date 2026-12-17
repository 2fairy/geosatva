import {Box3,Frustum,InstancedMesh,Matrix4,Vector3,InstancedBufferAttribute} from 'three';
import {deckGround} from './deck.js';
import {distantTuft} from './meadow-grass.js';

// The canonical scatter buffers are also used by the reflection probe.
// Compact visible cells into a separate draw buffer only for the main camera.
class GrassView {
 constructor(source){
  this.source=source;
  this.view=this.buffer(source.geometry);
 }
 buffer(geometry){
  const {source}=this,capacity=source.instanceMatrix.count;
  const view=new InstancedMesh(geometry,source.material,capacity);
  view.instanceColor=new InstancedBufferAttribute(new Float32Array(capacity*3),3);
  view.frustumCulled=false;view.receiveShadow=true;view.userData.groundDetail=true;
  view.count=0;view.visible=false;source.add(view);
  return view;
 }
 partition(){
  const {source}=this,grid=new Map(),a=source.instanceMatrix.array;
  const p=source.geometry.attributes.position,span=p.count>12?1.5:3;
  let r=0,top=0,bottom=0;
  for(let i=0;i<p.count;i++){
   r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)));
   top=Math.max(top,p.getY(i));bottom=Math.min(bottom,p.getY(i));
  }
  for(let i=0;i<source.count;i++){
   const j=i*16,x=Math.floor(a[j+12]/span),z=Math.floor(a[j+14]/span),key=x*128+z;
   if(!grid.has(key))grid.set(key,{bounds:new Box3(),ids:[],scale:0});
   const cell=grid.get(key);
   cell.ids.push(i);
   // Tufts use a uniform scale and rotate only around Y.
   cell.scale=Math.max(cell.scale,a[j+5]);
   cell.bounds.expandByPoint(point.set(a[j+12],a[j+13]+deckGround,a[j+14]));
  }
  this.cells=[...grid.values()];
  for(const {bounds,scale} of this.cells){
   bounds.min.add(point.set(-r,bottom,-r).multiplyScalar(scale));
   bounds.max.add(point.set(r,top,r).multiplyScalar(scale));
  }
  this.count=source.count;
 }
 select(frustum,eye,radius){
  const {view,source}=this;
  if(this.count!==source.count)this.partition();
  let changed=false;
  for(const cell of this.cells){
   const near=radius+(cell.pass===1&&radius===this.radius ? .6 : 0);
   const pass=!frustum.intersectsBox(cell.bounds)?0:
    radius===Infinity||cell.bounds.distanceToPoint(eye)<near?1:2;
   if(cell.pass!==pass)changed=true;
   cell.pass=pass;
  }
  this.radius=radius;
  if(changed){
   view.count=0;
   if(this.far)this.far.count=0;
   const a=source.instanceMatrix.array,b=source.instanceColor.array;
   for(const cell of this.cells)if(cell.pass){
    const batch=cell.pass===1?view:(this.far??=this.buffer(distantTuft(source.geometry)));
    const ma=batch.instanceMatrix.array,mb=batch.instanceColor.array;
    for(const id of cell.ids){
     const n=batch.count++;
     for(let k=0;k<16;k++)ma[n*16+k]=a[id*16+k];
     for(let k=0;k<3;k++)mb[n*3+k]=b[id*3+k];
    }
   }
   for(const batch of [view,this.far])if(batch?.count)for(const attr of [batch.instanceMatrix,batch.instanceColor]){
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,batch.count*attr.itemSize);
    attr.needsUpdate=true;
   }
  }
  source.count=0;view.visible=view.count>0;
  if(this.far)this.far.visible=this.far.count>0;
 }
 restore(){this.view.visible=false;if(this.far)this.far.visible=false;this.source.count=this.count}
}
const point=new Vector3();
export class Sightline {
 constructor(){
  this.frustum=new Frustum();this.vp=new Matrix4();this.box=new Box3();this.eye=new Vector3();this.radius=Infinity;
  this.cache=new WeakMap();this.active=[];
 }
 update(cam,radius=Infinity){
  cam.updateMatrixWorld();
  this.eye.setFromMatrixPosition(cam.matrixWorld);this.radius=radius;
  this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 }
 tree(d,bounds){
  if(bounds)return this.frustum.intersectsBox(bounds);
  const r=5*d.scale,y=d.y+deckGround;
  this.box.min.set(d.x-r,y-1,d.z-r);this.box.max.set(d.x+r,y+18*d.scale,d.z+r);
  return this.frustum.intersectsBox(this.box);
 }
 grass(landscape){
  const root=landscape?.getObjectByName('Kasane grass');
  if(!root)return;
  for(const m of [root,...root.children]){
   if(!m.visible||!m.count||!m.name.startsWith('Kasane grass'))continue;
   if(!this.cache.has(m))this.cache.set(m,new GrassView(m));
   const batch=this.cache.get(m);
   batch.select(this.frustum,this.eye,this.radius);this.active.push(batch);
  }
 }
 restore(){for(const b of this.active)b.restore();this.active.length=0}
}
