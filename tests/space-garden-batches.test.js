import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gardenModel,gardenRig,optimizeGarden} from '../src/space-garden-model.js';
import {replantGarden} from '../src/space-kasane.js';

// Two hexagonal tiers and the three lower cassette widths of the HD7
// example. Exercise the rig directly, without solving any floor plans.
function fixture(){
 const rings=[[2,3.48],[1.16,4.46]].map(([r,y])=>({r,y,points:Array.from({length:6},(_,i)=>{
  const angle=.98331+i*Math.PI/3;
  return [r*Math.sin(angle),r*Math.cos(angle)];
 })}));
 const feet=[0,2,4],columns=feet.map(i=>{
  const [x,z]=rings[0].points[i];return {x,z};
 });
 const trays=[];
 for(const [level,{y,points}] of rings.entries()){
  const widths=level?[.8,.8,.8,.8]:[1.64,1.1972,1.1972,1.64,.55,.55];
  for(const [edge,w] of widths.entries()){
   const [u,v]=points[edge],[a,b]=points[(edge+1)%6],h=level?.59:.65;
   trays.push({x:(u+a)/2,z:(v+b)/2,yaw:Math.atan2(v-b,a-u),w,d:level?.31:.43,
    h,edge,level,index:trays.length,seed:0,bottom:y-h-.16,service:.825});
  }
 }
 return gardenModel({rings,feet,columns,trays},'kasane');
}

function resources(root){
 const result=new Set();
 root.traverse(o=>{
  if(o.isInstancedMesh)result.add(o);
  if(o.geometry)result.add(o.geometry);
  if(o.material)result.add(o.material);
 });
 return result;
}

function snapshot(root){
 root.updateWorldMatrix(true,true);
 const parts=new Map(),tmp=new T.Matrix4(),rgb=new T.Color(),local=new T.Vector2();
 let calls=0,triangles=0,rivets=0;
 root.traverseVisible(o=>{
  if(!o.isInstancedMesh)return;
  const {geometry:g,material:m}=o;
  calls++;
  triangles+=o.count*(g.index?.count??g.attributes.position.count)/3;
  if(g.name==='Sculta · rivet')rivets+=o.count;
  if(o.userData.kasane)return;
  const key=[g.name,m.metalness,m.roughness,m.side,m.emissive.getHex(),o.castShadow,o.receiveShadow,
   o.userData.role,o.userData.finish,o.userData.skipDensity].join('/');
  if(!parts.has(key))parts.set(key,[]);
  const list=parts.get(key);
  const xy=g.attributes.gardenLocalXY;
  assert.equal(!!xy,!!m.defines.GARDEN_BATCH);
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,tmp);
   o.getColorAt(i,rgb);
   if(xy)local.fromBufferAttribute(xy,i);
   else local.set(tmp.elements[12],tmp.elements[13]);
   if(xy){
    const box=new T.Box3().copy(g.boundingBox).applyMatrix4(tmp);
    assert.ok(o.boundingBox.containsBox(box),g.name+' escaped the culling box');
   }
   tmp.premultiply(o.matrixWorld);
   list.push([...tmp.elements,...local,...rgb]);
  }
 });
 // Fixed parts stay in place in the tree. Combined runs are appended
 // after them, so compare transforms independently of traversal order.
 const order=[16,17,18,19,20,12,13,14,0,1,2,4,5,6,8,9,10];
 for(const list of parts.values())list.sort((a,b)=>{
  for(const k of order)if(Math.abs(a[k]-b[k])>1e-6)return a[k]-b[k];
  return 0;
 });
 return {parts,calls,triangles,rivets};
}

test('runtime garden batching preserves lifts, tint, texture coordinates and ownership',t=>{
 const root=fixture(),layer=new T.Group(),layers={annex:layer};
 layer.position.set(6.7,.1,-.28);layer.rotation.y=.72;layer.add(root);
 const move=gardenRig(layers),phases=[[0,0],[-1,.39],[-8,1],[0,0]];
 const disposed=new Map(),observed=new Set();
 function observe(){
  for(const r of resources(root))if(!observed.has(r)){
   observed.add(r);r.addEventListener('dispose',()=>disposed.set(r,1+(disposed.get(r)??0)));
  }
 }
 const pots=[],plants=[];
 root.traverse(o=>{
  if(o.userData.kasane)plants.push([o,o.parent,o.geometry]);
  if(o.name.startsWith('Лоток '))pots.push([o,...o.children]);
 });
 assert.equal(plants.length,10);assert.equal(pots.length,10);
 observe();
 try{
  const before=phases.map(([slot,f])=>{move(slot,f);return snapshot(root)});
  optimizeGarden({});optimizeGarden(layers);observe();
  const current=resources(root);
  optimizeGarden(layers);
  assert.deepEqual(resources(root),current);
  for(const r of observed)assert.equal(disposed.get(r)??0,current.has(r)?0:1);
  for(const [o,p,g] of plants){assert.equal(o.parent,p);assert.equal(o.geometry,g)}
  for(const [o,p,w] of pots){assert.equal(o.children[0],p);assert.equal(o.children[1],w)}
  for(const [j,[slot,f]] of phases.entries()){
   move(slot,f);
   const a=before[j],b=snapshot(root);
   assert.equal(b.rivets,80);
   assert.equal(b.triangles,a.triangles);
   assert.ok(b.calls<=a.calls-60,`${a.calls} → ${b.calls}`);
   assert.equal(b.parts.size,a.parts.size);
   for(const [key,expected] of a.parts){
    const got=b.parts.get(key);
    assert.equal(got.length,expected.length,key);
    for(let i=0;i<got.length;i++)for(let k=0;k<got[i].length;k++){
     if(Math.abs(got[i][k]-expected[i][k])>1e-6)assert.fail(`${key} ${i}:${k} changed at ${slot}/${f}`);
    }
   }
   if(!j)t.diagnostic(`${a.calls} → ${b.calls} calls, ${b.triangles} triangles`);
  }
  const batches=root.children.filter(o=>o.geometry?.attributes.gardenLocalXY);
  const versions=()=>batches.map(o=>o.instanceMatrix.version);
  const first=versions();
  for(const o of batches)o.instanceMatrix.clearUpdateRanges();
  move(-2,.61);
  const next=versions(),changed=batches.filter((o,i)=>next[i]!==first[i]);
  assert.ok(changed.length>0&&changed.length<batches.length);
  for(const o of changed){
   const ranges=o.instanceMatrix.updateRanges;
   assert.equal(ranges.length,1);
   assert.ok(ranges[0].count<o.count*16);
  }
  move(-2,.61);
  assert.deepEqual(versions(),next);
  assert.equal(replantGarden(root,'sedge',()=>{}),true);
  observe();
  for(const [old,p] of plants){
   assert.equal(old.parent,null);
   assert.equal(disposed.get(old),1);
   assert.equal(p.children.filter(o=>o.userData.kasane==='sedge').length,1);
  }
  assert.deepEqual(versions(),next);
  move(0,0);
  for(const o of batches)assert.equal(o.parent,root);
 }finally{
  for(const r of resources(root))r.dispose();
 }
 assert.equal(disposed.size,observed.size);
 for(const n of disposed.values())assert.equal(n,1);
});
