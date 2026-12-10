import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,MeshStandardMaterial} from 'three';
import {deckPlan,deckGround,deckTop,buildDeck} from '../src/deck.js';
import {buildEntry,deckDrop,stairProfile} from '../src/entry-preview.js';
import {normalizeAccessories,approachOf} from '../src/accessory-state.js';
import {buildFurniture,furniturePlacement} from '../src/furniture-preview.js';

const base=[[-3,0,-3],[3,0,-3],[3,0,3],[-3,0,3]];
const model={edges:base.map((a,i)=>({a,b:base[(i+1)%4]})),parts:[{x:0,z:0}]};
const materials=Object.fromEntries(['trim','steel','beam','glass','boards','cushion'].map(k=>[k,new MeshStandardMaterial()]));
const options={entry:'door',side:'front',approach:'stairs',furniture:true,furnitureSide:'front'};

test('old ramp projects retain the approach and new settings survive normalization',()=>{
 assert.equal(approachOf(normalizeAccessories({ramp:true})),'ramp');
 const result=normalizeAccessories({...options,ramp:true,furnitureAngle:400});
 assert.equal(result.ramp,false);
 assert.equal(result.furnitureAngle,180);
 assert.deepEqual(normalizeAccessories(result),result);
 assert.equal(approachOf(normalizeAccessories({approach:'none',ramp:true})),'none');
 assert.equal((100*deckDrop/4).toFixed(1),'22.2');
 assert.equal((100*deckDrop/8).toFixed(1),'11.1');
});
test('steps reach the ground and the projection matches the readout',()=>{
 const {rise,rises,tread,run}=stairProfile();
 assert.equal(rises*rise,deckDrop);
 assert.equal((rises-1)*tread,run);
 const bounds=new Box3().setFromObject(buildEntry(deckPlan(model,2),options,materials));
 assert.ok(Math.abs(bounds.min.y-deckGround)<1e-6);
 assert.ok(Math.abs(bounds.max.z-(5+run))<1e-6);
});
test('furniture keeps the path open, respects the selected side and rejects shallow terraces',()=>{
 const plans=deckPlan(model,2.5);
 assert.equal(buildFurniture(deckPlan(model,.8),options,materials),null);
 assert.equal(buildFurniture(plans,{...options,furniture:false},materials),null);
 const group=buildFurniture(plans,options,materials);
 assert.ok(group);
 const bounds=new Box3().setFromObject(group);
 assert.ok(bounds.min.x>.9 || bounds.max.x<-.9);
 assert.ok(bounds.min.z>3 && bounds.max.z<5.5);
 assert.ok(Math.abs(bounds.min.y-deckTop)<1e-6);
 const left=furniturePlacement(plans,{...options,furnitureSide:'left',furnitureAngle:30});
 assert.ok(left.centre.x< -3);
 assert.ok(Math.abs(left.yaw+Math.PI/3)<1e-6);
});
test('straight decking uses continuous coordinates across all triangles',()=>{
 const geometry=buildDeck(deckPlan(model),materials).children[0].geometry;
 const {position,uv}=geometry.attributes;
 for(let i=0;i<position.count;i++){
  assert.ok(Math.abs(uv.getX(i)-position.getX(i)/3.6)<1e-6);
  assert.ok(Math.abs(uv.getY(i)-position.getZ(i)/(8*.145))<1e-6);
 }
});
test('optional poured interior covers only the house footprint',()=>{
 const plan=deckPlan(model,2);
 const finishes={...materials,floor:new MeshStandardMaterial()};
 const withFloor=buildDeck(plan,finishes,{heatedFloor:true});
 const withoutFloor=buildDeck(plan,finishes,{heatedFloor:false});
 const floor=withFloor.getObjectByName('interiorFloor');
 assert.ok(floor);
 assert.equal(withoutFloor.getObjectByName('interiorFloor'),undefined);
 const bounds=new Box3().setFromObject(floor);
 assert.equal(bounds.min.x,-3);assert.equal(bounds.max.x,3);
 assert.equal(bounds.min.z,-3);assert.equal(bounds.max.z,3);
 assert.ok(bounds.max.y>deckTop);
});

import {galleryAccessories} from '../src/accessory-state.js';
import {makeDesign} from '../src/gallery.js';
import {projectFile,readProject} from '../src/project-file.js';
test('changing the house retains the terrace, furniture and exterior access, including a flush option',()=>{
 for(const id of ['hd6','vaulted','duet','pod'])for(const system of ['hexa','tria','zome']){
  const c=makeDesign(id,system);
  for(const [deck,approach] of [[0,'none'],[2.5,'stairs'],[4.2,'ramp']]){
   const previous={...options,deck,approach,rampLength:7.2,rampWidth:1.6};
   c.accessories=galleryAccessories(c.accessories,previous);
   const v=readProject(projectFile({c,active:1})).c.accessories;
   assert.deepEqual([v.deck,v.approach,v.rampLength,v.rampWidth,v.furniture],[deck,approach,7.2,1.6,true]);
  }
 }
});
