import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {sleepingParts,lowerSleeper,extraBed} from '../src/space-sleep.js';
import {berthPlan} from '../src/space-berth.js';
import {deckTop,overlaps} from '../src/space-zones.js';
import {downstairsBed} from '../src/space-downstairs.js';

const plan=spaceStudy(buildFrame(catalogDesign('hd8')),{people:4,guests:1});
const c=plan.best;
function dispose(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
function solids(root,relative){
 const result=[],inverse=relative.matrixWorld.clone().invert();
 root.traverse(o=>{
  if(!o.isMesh)return;
  const m=new T.Matrix4(),v=new T.Vector3(),p=o.geometry.attributes.position;
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   m.premultiply(o.matrixWorld).premultiply(inverse);
   assert.ok(m.determinant()>0);
   const box=new T.Box3();
   for(let j=0;j<p.count;j++)box.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(m));
   result.push({name:o.name||o.geometry.name,box});
  }
 });
 return result;
}
function checkSection(plan,root,i){
 const info=berthPlan(plan),unit=root.getObjectByName('Спальная секция '+(i+1)),bed=unit.parent;
 const {w,d,shield,side,screen:[run,top]}=info;
 const direction=new T.Vector3(shield,0,0).applyEuler(bed.rotation);
 assert.ok(direction.z>.999,'guard on approach side');
 const volume=new T.Box3(new T.Vector3(-w/2,0,-d/2),new T.Vector3(w/2,top,d/2)).expandByScalar(1e-6);
 const parts=solids(unit,bed),stock=bed.children.filter(o=>o!==unit).flatMap(o=>solids(o,bed));
 const fixed=parts.filter(q=>q.name!=='Реечный экран');
 for(const {box,name} of parts){
  assert.ok(volume.containsBox(box),name);
  for(const other of stock)assert.ok(!other.box.intersectsBox(box.clone().expandByScalar(-1e-6)),name+' / '+other.name);
 }
 for(const [j,part] of fixed.entries())for(const other of fixed.slice(j+1)){
  const a=part.box.clone().expandByScalar(-1e-6);
  assert.ok(!other.box.intersectsBox(a),JSON.stringify({part,other}));
 }
 // Sample perpendicular rays through the grille, away from the border.
 let blocked=0;
 for(let j=0;j<31;j++){
  const local=new T.Vector3(shield*(w/2+.08),.72,-d/2+.115+(run-.19)*(j+.3)/31);
  const ray=new T.Raycaster(local.applyMatrix4(bed.matrixWorld),direction.clone().negate(),0,.13);
  if(ray.intersectObject(unit).length)blocked++;
 }
 assert.ok(blocked>2&&blocked<27,'solid screen or missing battens');
 assert.ok(plan.shell.ceiling(info.bed)>top);
}
for(const [id,residents] of [['hd8',4],['hd7',3]])test(id+' · only the second bedroom on the ground gets the batten screen, pocket and reading light',()=>{
 const room=id==='hd8'?plan:spaceStudy(buildFrame(catalogDesign(id)),{people:residents,guests:1});
 const sleep=sleepingParts(room),lower=lowerSleeper(room),guest=extraBed(room.best.sofaBed,0,room.seed,true);
 const info=berthPlan(room),c=room.best;
 try{
  assert.equal(c.permanent,residents);
  assert.equal(c.capacity,residents+1);
  assert.deepEqual(c.extraBeds,[]);
  assert.equal(sleep.userData.lamps.length,2);
  assert.ok(!sleep.getObjectByName('Спальная секция 1'));
  assert.ok(!overlaps(info.bed,c.sofaBed)&&!overlaps(info.bed,c.secondary.clear));
  assert.ok(info.lamp.every(Number.isFinite)&&info.lamp[1]>.52&&info.lamp[1]<deckTop);
  assert.deepEqual(lower.userData.lamp,info.lamp);
  assert.equal(c.secondary.places,residents-2);
  for(const other of [c.flue?.riser,c.stove?.box,c.wardrobe?.box,c.stair,c.tech].filter(Boolean))
   assert.ok(!overlaps(other,info.bed));
  lower.updateMatrixWorld(true);checkSection(room,lower,0);
  assert.ok(!guest.getObjectByName('Реечный экран'));
  assert.equal(guest.name,'Диван для гостя');
 }finally{dispose(sleep);dispose(lower);dispose(guest)}
});
test('blocked floors, reduced headroom and missing access do not invent a sleeping area',()=>{
 const base={...c,occupied:c.occupied.filter(q=>q!==c.secondary.box),secondary:null};
 assert.ok(downstairsBed(plan,base,2));
 for(const patch of [{stair:null},{occupied:[[-20,20,-20,20]]},{stove:{clear:[-2,2,-1,50]}},{upper:false}])
  assert.equal(downstairsBed(plan,{...base,...patch},2),undefined);
 for(const h of [.8,1.96])assert.equal(downstairsBed({...plan,shell:{...plan.shell,ceiling:()=>h}},base,2),undefined);
 assert.ok(!berthPlan({...plan,best:base}));
});
