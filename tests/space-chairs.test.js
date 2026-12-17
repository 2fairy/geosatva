import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {overlaps} from '../src/space-zones.js';
import {sofaBox} from '../src/space-modules.js';
import {chairPlan,spaceChairs,setChairs} from '../src/space-chairs.js';
import {spaceLiving} from '../src/space-living.js';

const model=buildFrame(catalogDesign('hd6'));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
const samples=new Map();
function study(seed,cinema=false){
 const key=seed+'/'+cinema;
 if(!samples.has(key))samples.set(key,spaceStudy(model,{seed,cinema},entry));
 return samples.get(key);
}
const inside=([l,r,a,b],q)=>q[0]>=l-1e-6&&q[1]<=r+1e-6&&q[2]>=a-1e-6&&q[3]<=b+1e-6;
const rect=b=>[b.min.x,b.max.x,b.min.z,b.max.z];
const sweep=([x,z],[u,v],d)=>[Math.min(x,u)-d,Math.max(x,u)+d,Math.min(z,v)-d,Math.max(z,v)+d];

for(const [seed,cinema] of [[0,false],[0,true],[1,true],[6,false],[9,false]]){
 test('folding chairs keep the working aisle, bed, drawers and approach free '+[seed,cinema],()=>{
  const plan=study(seed,cinema),c=plan.best,chairs=chairPlan(plan);
  assert.equal(chairs.length,2);
  if(seed===1||seed===6)assert.equal(c.livingSide,-1);
  assert.ok(chairs.length<=2);
  const {width}=c.sofa;
  const fixed=[...c.occupied,c.stove?.clear,c.sofaBed,c.dressing,c.foyer,sofaBox(c.sofa,-width/2,width/2,-.295,0)].filter(Boolean);
  for(const [i,chair] of chairs.entries()){
   assert.ok(inside(c.coffeeBox,chair.folded.box));
   assert.ok(plan.shell.ceiling(chair.open.box)>=1.55);
   assert.ok(!fixed.some(b=>overlaps(chair.open.box,b)));
   assert.ok(!chairs.some(q=>q!==chair&&overlaps(q.open.box,chair.open.box)));
   for(const path of c.paths)for(let k=1;k<path.length;k++){
    const lane=sweep(path[k-1],path[k],plan.width/2);
    assert.ok(!overlaps(lane,chair.open.box));
    assert.ok(!chair.sweeps.some(b=>overlaps(b,lane)));
   }
   assert.ok(chair.access.path.length>=1);
   for(const s of chair.access.path){
    assert.ok(plan.shell.ceiling(s)>=1.9);
    assert.ok(!chairs.some(q=>overlaps(s,q.open.box)));
    assert.ok(!fixed.some(b=>overlaps(s,b)));
   }
   if(i)assert.ok(chair.folded.y-chairs[i-1].folded.y>.17);
  }
 });
}
test('no corner is forced into a narrow table, a blocked bay or an absent lounge',()=>{
 const plan=study(0),best=plan.best;
 for(const coffeeBox of [null,[.6,1,.6,1.1]]){
  const p={...plan,best:{...best,coffeeBox}};
  assert.deepEqual(chairPlan(p),[]);
  assert.ok(!spaceChairs(p).children.length);
 }
 assert.deepEqual(chairPlan({...plan,best:{...best,occupied:[...best.occupied,best.lounge]}}),[]);
 const solo={...plan,settings:{...plan.settings,people:1,guests:0}};
 assert.equal(chairPlan(solo).length,1);
});

// Test the transformed Sculta points, not a rotated bounding cube around
// the feet. A bounding cube would falsely put the rubber pads below zero.
function instances(mesh){
 const result=[],matrix=new T.Matrix4(),v=new T.Vector3(),p=mesh.geometry.attributes.position;
 for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
  if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix);else matrix.identity();
  matrix.premultiply(mesh.matrixWorld);
  const b=new T.Box3();
  for(let j=0;j<p.count;j++)b.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(matrix));
  result.push(b);
 }
 return result;
}
function bounds(root){
 const box=new T.Box3();
 root.traverse(o=>{
  if(!o.isMesh)return;
  assert.match(o.geometry.name,/^Sculta/);
  for(const q of instances(o))box.union(q);
 });
 return box;
}
function release(root){
 root.traverse(o=>{
  if(o.isInstancedMesh)o.dispose();
  o.geometry?.dispose();o.material?.dispose();
 });
}
for(const cinema of [false,true])test('articulated chairs pass between the actual tea-table sleds and unfold independently '+cinema,()=>{
 const plan=study(0,cinema),living=spaceLiving(plan),group=spaceChairs(plan);
 try{
  const chairs=group.userData.chairs;
  assert.equal(chairs.length,2);
  const table=living.getObjectsByProperty('name','Чайный стол').filter(o=>o.isMesh)
   .flatMap(instances).filter(q=>q.min.y<.46);
  assert.ok(table.length>=8);
  for(const amount of [0,.03,.095,.15,.22,.28,.315,.385,.43,.475,.5,.61,.725,.813,.91,.966,1,.42,0]){
   setChairs(group,amount);
   const actual=chairs.map((q,i)=>bounds(group.children[i]));
   assert.ok(!actual[0].intersectsBox(actual[1]));
   for(const [i,b] of actual.entries()){
    assert.ok(inside(group.userData.boxes[i],rect(b)));
    assert.ok(!table.some(leg=>b.intersectsBox(leg)),'chair hits table at '+amount);
    assert.ok(b.min.y>=-1e-6&&b.max.y<.8);
    if(amount===0){
     assert.ok(inside(chairs[i].folded.box,rect(b)));
     assert.ok(Math.abs(b.min.y-chairs[i].folded.y)<.0001);
     assert.ok(b.max.y-chairs[i].folded.y<.17);
    }
    if(amount===1){
     assert.ok(inside(chairs[i].open.box,rect(b)));
     assert.ok(b.min.y<.0001&&b.max.y>.57);
     const cushion=group.children[i].children.filter(o=>o.userData.finish==='FABRIC')
      .flatMap(instances).find(q=>q.max.y-q.min.y<.05);
     assert.ok(cushion.max.y>.26&&cushion.max.y<.30);
    }
   }
  }
 }finally{release(group);release(living)}
});
