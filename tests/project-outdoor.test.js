import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {furniturePlacement} from '../src/furniture-preview.js';
import {externalLayers} from '../scripts/sculta-house.mjs';
import {normalizeAccessories} from '../src/accessory-state.js';

const project=id=>exampleDesign(projectExample(String(id)));

test('a short library porch, an office walkway and the existing family terrace are separate saved choices',()=>{
 for(const [id,width] of [[26,0],[24,0],[25,1.6],[11,2.5],[16,2.5]]){
  const home=project(id),a=normalizeAccessories(home.accessories);
  assert.equal(a.deck,width,String(id));
  assert.equal(a.approach,'stairs');
  assert.ok(!a.furniture);
  a.deck=5;
  assert.equal(project(id).accessories.deck,width);
 }
});

test('outdoor seating fits the actual pool and tea decks and keeps the entry free',()=>{
 for(const id of [22,19]){
  const home=project(id),a=normalizeAccessories(home.accessories);
  assert.equal(a.furniture,true);
  assert.ok(furniturePlacement(deckPlan(buildFrame(home),a.deck),a));
  assert.equal(furniturePlacement(deckPlan(buildFrame(home),0),a),null);
 }
 const prev=projectExample('22');
 prev.outdoor.furniture=false;
 assert.equal(project(22).accessories.furniture,true);
 assert.ok(!project(23).accessories.furniture);
});

test('the terrace set is a separate Sculta layer, never a double of the foundation',()=>{
 const furniturePreview={},deck={},entryPreview={userData:{}};
 const layers=externalLayers({deck,entryPreview,furniturePreview,panels:[]},{});
 assert.equal(layers.find(x=>x.name==='terrace_set')?.node,furniturePreview);
 assert.deepEqual(layers.find(x=>x.name==='foundation').skip,[entryPreview,furniturePreview]);
 assert.deepEqual(externalLayers({deck,entryPreview,furniturePreview,panels:[]},{canopy:{}}),[]);
});
