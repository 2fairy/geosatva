import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {dressRoom} from '../src/hd6-surfaces.js';
import {plantIsland,plantTray,plantNursery,replantGarden} from '../src/space-kasane.js';

function pots(mode){
 const root=new T.Group();
 const groups=Array.from({length:3},()=>{
  const g=new T.Group();
  g.userData.triangles=12;
  const item=new T.Mesh(new T.BoxGeometry(.4,.1,.4),new T.MeshStandardMaterial());
  g.add(item);root.add(g);return g;
 });
 const q={index:1,seed:207,w:1.04,d:.64,h:1.8};
 plantIsland(groups[0],q,mode);
 plantTray(groups[1],q,mode);
 plantNursery(groups[2],q,[{point:new T.Vector3(0,.35,0),r:.15}],mode);
 return root;
}
const foliage=g=>{
 const list=[];
 g.traverse(o=>{if(o.userData.kasane)list.push(o)});
 return list;
};
const dispose=g=>g.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
function uniforms(o){
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 o.material.onBeforeCompile(shader);
 return shader.uniforms;
}

test('replanting replaces only living plants, keeps the moving tray and matches a full rebuild',()=>{
 const scene=pots('kasane'),finish=dressRoom(scene);
 const potsBefore=scene.children.map(g=>g.children[0]);
 const leases=uniforms(potsBefore[0]);
 const lowered=scene.children[1];
 lowered.position.y=.82;
 try{
  for(const mode of ['reed','fibre','kasane']){
   const expected=pots(mode);
   try{
    const old=foliage(scene),retired=new Set();
    for(const mesh of old)mesh.geometry.addEventListener('dispose',()=>retired.add(mesh));
    assert.ok(replantGarden(scene,mode,finish.dress));
    for(let i=0;i<scene.children.length;i++){
     assert.equal(scene.children[i].children[0],potsBefore[i]);
     assert.equal(scene.children[i].userData.triangles,expected.children[i].userData.triangles);
    }
    const next=foliage(scene),full=foliage(expected);
    assert.ok(retired.size>0);
    for(const mesh of old)assert.equal(retired.has(mesh),!next.includes(mesh));
    assert.equal(lowered.position.y,.82);
    assert.equal(scene.children[0].userData.crown,expected.children[0].userData.crown);
    assert.equal(next.length,full.length);
    for(const [i,n] of next.entries()){
     const m=full[i];
     assert.equal(n.userData.kasane,m.userData.kasane);
     assert.deepEqual(n.geometry.attributes.position.array,m.geometry.attributes.position.array);
     assert.deepEqual(n.geometry.attributes.color.array,m.geometry.attributes.color.array);
     if(m.isInstancedMesh)assert.deepEqual(n.instanceMatrix.array,m.instanceMatrix.array);
     if(!m.material.emissive.getHex()){
      const layer=uniforms(n);
      assert.equal(layer.roomTile.value,leases.roomTile.value);
      assert.equal(layer.roomField.value,leases.roomField.value);
     }
    }
   }finally{dispose(expected)}
  }
  assert.equal(replantGarden(scene,'tropical',finish.dress),false);
 }finally{finish.dispose();dispose(scene)}
});
test('rooms reuse one deterministic tile without keeping the old field or renderer texture alive',()=>{
 const a=pots('fern'),b=pots('berry'),m=dressRoom(a),n=dressRoom(b);
 try{
  const x=uniforms(a.children[0].children[0]),y=uniforms(b.children[0].children[0]);
  assert.notEqual(x.roomTile.value,y.roomTile.value);
  assert.notEqual(x.roomField.value.image.data,y.roomField.value.image.data);
  assert.ok(x.roomTile.value.image.data===y.roomTile.value.image.data);
 }finally{m.dispose();n.dispose();dispose(a);dispose(b)}
});

test('background KASANE buffers reproduce every generated plant on the main thread',async()=>{
 const {gardenSeeds,withGardenPlants}=await import('../src/space-kasane.js');
 const {bakePlants}=await import('../src/kasane-batch.js');
 const q={index:1,seed:207,w:1.04,d:.64,h:1.8,purpose:'garden'};
 const shapes={items:[{...q,kind:'station'},{...q,kind:'wall'}],gantry:{trays:[q]}};
 for(const planting of ['fern','bloom','berry','reed','sedge','fibre','kasane']){
  const seeds=gardenSeeds({best:shapes,settings:{planting}});
  const {result,transfer}=bakePlants(seeds);
  assert.ok(transfer.length>=4*seeds.length);
  const rows=structuredClone(result,{transfer});
  assert.equal(transfer[0].byteLength,0);
  const expected=pots(planting),actual=withGardenPlants(rows,()=>pots(planting));
  assert.equal(rows.size,0,'all plants used their transferred buffers');
  try{
   const fresh=foliage(expected),fromWorker=foliage(actual);
   assert.equal(fresh.length,fromWorker.length);
   for(const [i,n] of fresh.entries()){
    const m=fromWorker[i];
    for(const k of ['position','normal','color'])assert.deepEqual(n.geometry.attributes[k].array,m.geometry.attributes[k].array);
    assert.deepEqual(n.geometry.index.array,m.geometry.index.array);
    if(n.isInstancedMesh)assert.deepEqual(n.instanceMatrix.array,m.instanceMatrix.array);
    assert.equal(n.name,m.name);assert.equal(n.material.name,m.material.name);
    for(const key of ['side','vertexColors','emissiveIntensity','roughness','metalness'])assert.equal(n.material[key],m.material[key]);
    assert.deepEqual(n.material.emissive,m.material.emissive);
    assert.equal(n.receiveShadow,m.receiveShadow);assert.equal(n.castShadow,m.castShadow);
   }
   for(const [i,group] of actual.children.entries())assert.deepEqual(group.userData,expected.children[i].userData);
  }finally{dispose(expected);dispose(actual)}
 }
});
