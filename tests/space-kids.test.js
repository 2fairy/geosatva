import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {envelope} from '../src/room-envelope.js';
import {splitPair} from '../src/space-pair.js';
import {spaceBands,overlaps} from '../src/space-zones.js';
import {annexPlan} from '../src/space-annex.js';
import {spaceAnnex} from '../src/space-annex-model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {privacyPlan,privacyTouch} from '../src/space-privacy-plan.js';
import {floorSweep} from '../src/space-circulation.js';

const config=catalogDesign('twins'),model=buildFrame(config);
const room=splitPair(model).rooms[1],{portal}=room;
const shell=envelope(room.model,portal.yaw),bands=spaceBands(shell,portal.glass);
const kids=(people,seed=0)=>annexPlan(shell,bands,{second:'kids',people,guests:1,seed,style:'capsule'},portal);

function audit(annex,count){
 assert.equal(annex.mode,'kids');assert.equal(annex.capacity,count);
 assert.equal(annex.beds.length,count);
 const beds=annex.regions.filter(q=>q.name==='bed'),study=annex.regions.find(q=>q.name==='desk');
 assert.equal(beds.length,count);assert.equal(study.chairs,count);
 for(const q of beds){
  const [l,r,a,b]=q.mattress;
  assert.ok(q.slots===1&&r-l>=.8&&r-l<=1&&b-a>=2-1e-6);
 }
 const [l,r,a,b]=annex.play;
 assert.ok((r-l)*(b-a)>1.1&&!overlaps(annex.play,annex.aisles[0]));
 assert.ok(annex.shell.ceiling(annex.play)>=2);
 for(const [i,q] of annex.regions.entries()){
  assert.ok(q.kids);
  assert.ok(annex.shell.ceiling(q.box)>=q.height);
  assert.ok(q.box[3]<annex.portal.z-.32);
  assert.ok(!overlaps(q.box,annex.play));
  assert.ok(!annex.regions.slice(i+1).some(other=>overlaps(q.box,other.box)));
  assert.ok(!annex.aisles.some(box=>overlaps(q.box,box)));
 }
 for(const box of annex.aisles)assert.ok(annex.shell.ceiling(box)>=2);
}

test('one child gets one single, a sibling gets a separate bed and chair, extra demand stays visible',()=>{
 audit(kids(3),1);
 const pair=kids(4);audit(pair,2);
 assert.ok(pair.wardrobe);
 const full=kids(8);audit(full,2);assert.equal(full.unplaced,4);
 const arrangements=new Set();
 for(const seed of [0,1,2,4,9]){
  const room=kids(4,seed);audit(room,2);
  arrangements.add(JSON.stringify(room.beds));
 }
 assert.ok(arrangements.size>=3);
 assert.deepEqual(pair.beds,kids(4).beds);
});

test('no full-size standing corner is stranded between the desk, curved lining and beds',()=>{
 for(const width of [.85,.9,1]){
  const sweep=floorSweep({bands,width,entry:[portal.x,portal.z-width/2-.035]});
  for(const seed of [0,1,2,4,9]){
   const room=annexPlan(shell,bands,{second:'kids',people:4,additional:2,width,seed},portal);
   const walk=sweep({occupied:[...room.regions,...room.returns].map(q=>q.box)});
   assert.equal(walk.unusable,false,JSON.stringify({seed,width,voids:walk.voids}));
  }
 }
});

test('catalogue entrance · family of four and a guest retain the open link, desk and real sleeping places',t=>{
 const opt=normalizeAccessories(config.accessories);
 const door=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 t.after(()=>{for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose())});
 const glassCells=new Set(model.faces.filter(f=>f.referenceWindow&&!door.userData.entryCells.has(f.faceKey)).map(f=>f.faceKey));
 const plan=spaceStudy(model,{second:'kids',seed:0,people:4,guests:1,waterSource:'mains'},spaceEntry({entryPreview:door,glassCells}));
 const {annex}=plan;
 assert.ok(annex,plan.reason);audit(annex,2);
 assert.equal(annex.walk.unusable,false);
 assert.equal(plan.totals.capacity,5);assert.equal(plan.totals.permanent,4);assert.equal(plan.totals.unplaced,0);
 const {partition}=privacyPlan(plan);
 assert.ok(partition.clearWidth>=annex.portal.width);
 for(const z of [.01,.45,1.1])for(const x of [-.35,0,.35]){
  const xy=plan.annexTransform.toMain([annex.portal.x+x,annex.portal.z-z]);
  assert.equal(privacyTouch(partition,0,...xy),false);
 }
 const root=spaceAnnex(annex);
 t.after(()=>root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()}));
 assert.equal(root.getObjectsByProperty('name','Одноместная кровать').length,2);
 assert.equal(root.getObjectByName('Двуспальная кровать'),undefined);
 assert.ok(root.getObjectByName('Стол для занятий'));
 assert.ok(root.getObjectByName('Ковёр для игр'));
 const box=new T.Box3(),matrix=new T.Matrix4();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
   box.copy(o.geometry.boundingBox).applyMatrix4(matrix.premultiply(o.matrixWorld));
   const {min:a,max:b}=box;
   assert.ok(a.y>=-1e-6&&b.z<annex.portal.z-.3);
   assert.ok(!overlaps([a.x,b.x,a.z,b.z],annex.aisles[0]));
  }
 });
});
