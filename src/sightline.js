import {Box3,Frustum,InstancedMesh,Matrix4,Vector3,InstancedBufferAttribute} from 'three';
import {deckGround} from './deck.js';

// The canonical scatter buffers are also used by the reflection probe.
// Compact visible cells into a separate draw buffer only for the main camera.
class GrassView {
 constructor(source){
  this.source=source;
  const capacity=source.instanceMatrix.count;
  const view=this.view=new InstancedMesh(source.geometry,source.material,capacity);
  view.instanceColor=new InstancedBufferAttribute(new Float32Array(capacity*3),3);
  view.frustumCulled=false;view.receiveShadow=true;view.userData.groundDetail=true;
  view.visible=false;source.add(view);
 }
 partition(){
  const {source}=this,grid=new Map(),a=source.instanceMatrix.array;
  for(let i=0;i<source.count;i++){
   const j=i*16,x=Math.floor(a[j+12]/6),z=Math.floor(a[j+14]/6),key=x*128+z;
   if(!grid.has(key))grid.set(key,{bounds:new Box3(),ids:[]});
   const cell=grid.get(key);
   cell.ids.push(i);
   cell.bounds.expandByPoint(point.set(a[j+12],a[j+13]+deckGround,a[j+14]));
  }
  this.cells=[...grid.values()];
  for(const cell of this.cells)cell.bounds.expandByScalar(.85);
  this.count=source.count;
 }
 select(frustum){
  const {view,source}=this;
  if(this.count!==source.count)this.partition();
  let changed=false;
  for(const cell of this.cells){
   const on=frustum.intersectsBox(cell.bounds);
   if(cell.on!==on)changed=true;
   cell.on=on;
  }
  if(changed){
   let n=0;
   const a=source.instanceMatrix.array,b=source.instanceColor.array;
   const ma=view.instanceMatrix.array,mb=view.instanceColor.array;
   for(const cell of this.cells)if(cell.on)for(const id of cell.ids){
    for(let k=0;k<16;k++)ma[n*16+k]=a[id*16+k];
    for(let k=0;k<3;k++)mb[n*3+k]=b[id*3+k];
    n++;
   }
   view.count=n;
   for(const attr of [view.instanceMatrix,view.instanceColor]){
    attr.clearUpdateRanges();
    if(n)attr.addUpdateRange(0,n*attr.itemSize);
    attr.needsUpdate=true;
   }
  }
  source.count=0;view.visible=view.count>0;
 }
 restore(){this.view.visible=false;this.source.count=this.count}
}
const point=new Vector3();
export class Sightline {
 constructor(){
  this.frustum=new Frustum();this.vp=new Matrix4();this.box=new Box3();
  this.cache=new WeakMap();this.active=[];
 }
 update(cam){
  cam.updateMatrixWorld();
  this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 }
 tree(d){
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
   batch.select(this.frustum);this.active.push(batch);
  }
 }
 restore(){for(const b of this.active)b.restore();this.active.length=0}
}
