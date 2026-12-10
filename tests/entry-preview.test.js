import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,MeshStandardMaterial,Scene,Vector3} from 'three';
import {deckPlan,deckGround} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {ExteriorStage} from '../src/exterior-stage.js';

const base=[[-3,0,-3],[3,0,-3],[3,0,3],[-3,0,3]];
const model={edges:base.map((a,i)=>({a,b:base[(i+1)%4]})),parts:[{x:0,z:0}],faces:[],rails:{rails:[]}};
const materials=Object.fromEntries(['trim','steel','beam','glass','boards'].map(k=>[k,new MeshStandardMaterial()]));
test('deck has a flush option and a bounded projection',()=>{
 for(const [input,expected] of [[0,0],[1,1],[5,5],[6,5],[-1,0],[NaN,2.5]]){
  const [p]=deckPlan(model,input);
  assert.ok(p.rim.every(q=>Math.abs(q.x)===3+expected&&Math.abs(q.y)===3+expected));
  assert.ok(p.piles.every(q=>Math.max(Math.abs(q.x),Math.abs(q.y))<=3+expected));
 }
});
test('entry follows each facade and the ramp runs from deck edge to ground',()=>{
 const plans=deckPlan(model,2);
 // A fitted canopy needs real wall surfaces on all four sides.
 const walls=model.edges.map(({a,b},faceKey)=>({faceKey,p:[b,a,[a[0],4,a[2]],[b[0],4,b[2]]]}));
 assert.equal(buildEntry(plans,{entry:'none'},materials),null);
 for(const [side,x,z] of [['front',0,1],['back',0,-1],['left',-1,0],['right',1,0]]){
  for(const entry of ['door','round','porch']){
   const group=buildEntry(plans,{entry,side,canopy:true,ramp:true,rampLength:4,rampWidth:1.6},materials,walls);
   assert.ok(group.position.distanceTo(new Vector3(3*x,0,3*z))<1e-8);
   const slope=group.children.find(c=>c.isGroup);
   const tip=slope.localToWorld(new Vector3(0,0,Math.hypot(4,deckGround+.003)));
   assert.ok(tip.distanceTo(new Vector3(9*x,deckGround,9*z))<1e-8);
   assert.ok(new Box3().setFromObject(group).max.y>2.2);
  }
 }
});
test('changing accessories replaces the deck, preserves the frame and invalidates shadows',()=>{
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new Scene(),fills:[materials.trim,materials.trim,materials.glass],trim:materials.trim,
  deckFinishes:materials,scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 stage.setAccessories({entry:'door',deck:0});
 stage.setFilled(true);stage.show(model,1);
 const first=stage.deck;
 assert.ok(stage.entryPreview);
 stage.r.shadowMap.needsUpdate=false;
 stage.setAccessories({entry:'none',deck:5});
 assert.equal(first.parent,null);
 assert.equal(stage.entryPreview,null);
 assert.equal(stage.model,model);
 assert.ok(stage.r.shadowMap.needsUpdate);
 stage.setFilled(false);assert.equal(stage.deck.visible,false);
 stage.setAccessories({entry:'round',deck:1});stage.setFilled(true);
 assert.ok(stage.entryPreview);
});
