import {catalogDesign} from '../src/house-catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {roomPlan,acceptsInterior} from '../src/hd6-layout.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
const config=makeDesign('hd6'),m=buildFrame(config);
test('only the single standard HD6 offers the furnished walk',()=>{
 assert.ok(acceptsInterior(config,m));
 assert.ok(!acceptsInterior({...config,design:'duet'},m));
 assert.ok(!acceptsInterior(config,{...m,hd6:false}));
 assert.ok(!acceptsInterior(config,{...m,parts:[{},{}]}));
});
test('entry, shower, ladder and kitchen remain reachable when the entrance rotates',()=>{
 for(const yaw of [0,.83,Math.PI]){
  const p=roomPlan(m,yaw);
  for(let z=3.1;z>=.81;z-=.05)assert.ok(p.clear(...p.world(0,z)));
  for(const [x,z] of [[1.15,.42],[1.77,.73],[1.77,-.74],[1.72,-1.6],[1.13,-2.14],[1.17,-1.12]])assert.ok(p.clear(...p.world(x,z)));
  for(const [x,z] of [[p.sofaX,0],[p.right,0],[-.65,-1.98],[p.ladderX,-.21]])assert.ok(!p.clear(...p.world(x,z)));
 }
});
test('a larger plan adds circulation space without stretching fixtures',()=>{
 const p=roomPlan(m),q=roomPlan(buildFrame(catalogDesign('hd8')));
 assert.ok(q.right>p.right);
 assert.ok(q.rear<p.rear);assert.equal(q.bays.at(-1).kind,"study");
});

import {appliances} from '../src/hd6-actions.js';
import {furnishedRoom} from '../src/hd6-room.js';
test('each tap and shower closes independently, re-opening starts a fresh eight seconds',()=>{
 const room=furnishedRoom(m,0),[stove,sink,basin,shower]=room.targets;
 const pending=new Map();
 let time=0;
 const clock={setTimeout(fn,ms){pending.set(fn,time+ms);return fn},clearTimeout(fn){pending.delete(fn)}};
 function advance(ms){time+=ms;for(const [fn,due] of pending)if(due<=time)fn()}
 const switches=appliances(room.targets,()=>{},clock);
 for(const t of [stove,sink,basin,shower])switches.toggle(t);
 advance(4100);switches.toggle(sink);assert.ok(!sink.object.visible);switches.toggle(sink);
 advance(3900);
 assert.ok(stove.object.visible&&sink.object.visible&&!shower.object.visible&&!basin.object.visible);
 advance(4100);assert.ok(!sink.object.visible);
 switches.toggle(stove);assert.ok(!stove.object.visible);
 switches.toggle(shower);switches.dispose();
 assert.equal(pending.size,0);assert.ok(!shower.object.visible);
 room.dispose();
});
test('HD6 interior uses finite geometry and all effects start off',()=>{
 const room=furnishedRoom(m,.34);
 assert.ok(room.targets.every(t=>!t.object.visible));
 for(const t of room.targets)t.object.userData.tick?.(500);
 room.root.traverse(o=>{
  if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
  if(o.geometry)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
 });
 room.dispose();
});

import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {walkGround} from '../src/walk-ground.js';
import {Vector3} from 'three';
for(const approach of ['stairs','ramp'])test('furniture clears the '+approach+' route in both directions',()=>{
 const plans=deckPlan(m,2.5);
 const entryPreview=buildEntry(plans,{...config.accessories,approach,rampLength:10},{},m.faces,m);
 const {start,offset,type}=entryPreview.userData.approach;
 assert.equal(type,approach);
 const layout=roomPlan(m,entryPreview.rotation.y);
 const stage={entryPreview,plans};
 const ground=[];
 for(let i=-16;i<=27;i++){
  const p=entryPreview.localToWorld(new Vector3(offset,0,start+i*.05));
  assert.ok(layout.clear(p.x,p.z));
  ground.push(walkGround(stage,p.x,p.z));
 }
 assert.ok(ground[0]>ground.at(-1));
 assert.ok(ground.reverse().every((v,i,a)=>!i||v>=a[i-1]-.001));
});

import {bedTop,sleepBox} from '../src/hd6-layout.js';
test('the fitted HD6 sleeping end stays under the lining with a higher approach',()=>{
 const {shell,ladder}=roomPlan(m);
 assert.ok(shell.ceiling([0,0,-2.5,-2.5])>3.26);
 assert.ok(shell.ceiling(sleepBox(-.17))-bedTop<.9);
 assert.ok(shell.ceiling(sleepBox(ladder))-bedTop>.56);
 assert.ok(shell.ceiling([.85,1.45,ladder-.3,ladder+.2])>3.8);
 assert.ok(Math.abs(shell.area-34.274)<.01&&Math.abs(shell.volume-116.589)<.01);
});
test('single dome studies keep furniture separate and the central path open',()=>{
 for(const id of ['hd7','hd8']){
  const model=buildFrame(catalogDesign(id));
  for(let i=0;i<36;i++){
   const p=roomPlan(model,i*Math.PI/18);
   assert.ok(p.shell.ceiling(sleepBox(p.ladder))>=bedTop+1.02);
   for(const {kind,h} of p.bays){
    const place=p.modules.find(m=>m.kind===kind);
    assert.ok(p.shell.ceiling(place.rect)>=h+.05);
   }
   for(const [j,{kind,rect:[l,r,a,b]}] of p.modules.entries()){
    for(const {kind:other,rect:[u,v,c,d]} of p.modules.slice(j+1)){
     assert.ok(l>=v||r<=u||a>=d||b<=c,id+' '+kind+' '+other);
    }
   }
   for(let z=2.52;z>p.rear+.66;z-=.05)assert.ok(p.clear(...p.world(0,z)));
  }
 }
});

import {deckOutline} from '../src/room-envelope.js';
test('the installed bed and sofa meet the fitted wall, with a continuous route around the stair',()=>{
 for(let i=0;i<36;i++){
  const p=roomPlan(m,i*Math.PI/18);
  const {ladder,side,back,shell}=p;
  const sofa=p.modules.find(t=>t.kind==='sofa');
  assert.equal(sofa.rect[2],back);
  assert.ok(shell.ceiling(sleepBox(ladder))>3.1);
  assert.ok(shell.ceiling(p.modules.find(t=>t.kind==='bath').rect)>2.05);
  assert.ok(shell.ceiling(p.modules.find(t=>t.kind==='kitchen').rect)>2.08);
  const ring=deckOutline(shell,2.17,ladder,side);
  assert.ok(ring.length>8);
  for(const [x,y,z] of ring){
   assert.ok(x<=side&&z<=ladder);
   if(x===side&&z===ladder)continue;
   assert.ok(Math.abs(shell.ceiling([x,x,z,z])-y)<1e-5);
  }
  const route=[[0,2.5],[0,.91],[1.15,.91],[1.15,.38],[1.8,.38],[1.8,-1.55],[1.4,-1.55],[1.4,-2.16],[.94,-2.16]];
  for(let j=1;j<route.length;j++){
   const [x,z]=route[j-1],[u,v]=route[j];
   for(let k=0;k<=60;k++)assert.ok(p.clear(...p.world(x+(u-x)*k/60,z+(v-z)*k/60)));
  }
 }
});

import {Mesh,MeshStandardMaterial,Scene,ShaderLib} from 'three';
test('the room shares its filtered finish maps and releases floor overrides and shadows on exit',()=>{
 const scene=new Scene(),floor=new Mesh(),original=new MeshStandardMaterial();
 floor.material=original;floor.name='interiorFloor';scene.add(floor);
 const room=furnishedRoom(m,.82);
 scene.add(room.root);room.attachFloor(scene);
 assert.notEqual(floor.material,original);
 const tiles=new Set(),fields=new Set(),types=new Set();
 let key;
 scene.traverse(o=>{
  if(o.isSpotLight)key=o;
  if(!o.material?.customProgramCacheKey().startsWith('hd6:'))return;
  const shader={...ShaderLib.standard,uniforms:{}};
  o.material.onBeforeCompile(shader);
  types.add(o.material.customProgramCacheKey());
  tiles.add(shader.uniforms.roomTile.value);
  fields.add(shader.uniforms.roomField.value);
  assert.match(shader.fragmentShader,/indirectDiffuse\*=roomShade/);
 });
 assert.deepEqual(types,new Set(['hd6:WOOD','hd6:FABRIC','hd6:METAL','hd6:STONE']));
 assert.equal(tiles.size,1);assert.equal(fields.size,1);
 const [field]=fields;
 assert.ok(field.image.data.some(v=>v>0)&&field.image.data.some(v=>v===0));
 assert.ok(key.castShadow&&!key.shadow.autoUpdate&&key.shadow.needsUpdate);
 const released=new Set();
 for(const asset of [...tiles,field,floor.material])asset.addEventListener('dispose',()=>released.add(asset));
 room.dispose();
 assert.equal(released.size,3);assert.equal(floor.material,original);
 assert.equal(room.root.parent,null);
 floor.geometry.dispose();original.dispose();
});
