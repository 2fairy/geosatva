import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {pondBoat} from '../src/pond-boat.js';
import {campPicnic} from '../src/camp-picnic.js';
import {forestBreakfast} from '../src/forest-breakfast.js';
import {estateGarden,doorstep} from '../src/estate-garden.js';
import {settingPlan} from '../src/setting-plan.js';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {gardenPlan} from '../src/garden-plan.js';

const config=makeDesign('hd6'),model=buildFrame(config),plans=deckPlan(model,2.5);
const entry=buildEntry(plans,config.accessories,{},model.faces,model);
const height=(x,z)=>.015*x+.03*z;
const camp=settingPlan('camp',model,plans,entry),estate=settingPlan('estate',model,plans,entry);
test('HD6 reserves picnic and lounge space outside the footpaths',()=>{
 const {x,z}=camp.picnic;
 assert.ok(camp.space(x,z)<0&&camp.distance(x,z)>0);
 const u=estate.pond.x-4.4,v=estate.pond.z+9.7;
 assert.ok(estate.space(u,v)<0&&estate.distance(u,v)>0&&estate.radius(u,v)>1);
 assert.equal(doorstep([],entry).children.length,0);
});
for(const group of [forestBreakfast(gardenPlan(plans,entry),height),pondBoat(),campPicnic({...camp,height}),estateGarden({...estate,height}),doorstep(plans,entry)]){
 test(group.name+' uses bounded batches and valid transforms',()=>{
  const box=new Box3().setFromObject(group);
  assert.ok(!box.isEmpty()&&box.min.y>-2&&box.max.y<8);
  assert.ok(group.children.length<=8);
  for(const mesh of group.children){
   assert.ok(mesh.isInstancedMesh);
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
   assert.ok(mesh.instanceColor.array.every(n=>n>=0&&n<=1));
  }
 });
}
