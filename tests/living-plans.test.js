import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3} from 'three';
import {serviceModel} from '../src/underfloor-model.js';
import {forestStay} from '../src/forest-stay.js';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {area,cutBox} from '../src/space-contours.js';
const read=name=>JSON.parse(readFileSync(new URL('../assets/living/'+name+'.json',import.meta.url)));
const plans=read('plans');
test('weekly layouts have two connected service runs and a clear tank withdrawal path',async()=>{
 assert.equal(Object.keys(plans).length,14);
 for(const [id,p] of Object.entries(plans)){
  const example=Number(id),snapshot=read(id);
  const source=await projectSource({id,example},{household:forestStay});
  try{
   const {services:u,base}=projectDetails(source),q=u.reservoir;
   assert.equal(source.stats.places,p.beds);
   assert.equal(p.water,p.beds*forestStay.water*forestStay.days);
   assert.ok(q&&q.litres===p.tank&&q.litres>0,id);
   assert.equal(source.plan.best.tank,undefined);
   assert.equal(u.lanes.length,2);
   assert.deepEqual(snapshot.lanes,u.lanes);
   assert.deepEqual(snapshot.reservoir.box,q.box);
   assert.ok(q.top-q.h>=q.ground+.065-1e-8);
   for(const part of base.parts){
    if(part.bottom>q.top)continue;
    const footprint=part.p.map(([x,,z])=>source.plan.shell.local(x,z));
    assert.ok(area(cutBox(footprint,q.clear))<1e-8,id+' '+part.id);
   }
   for(const extended of [false,true]){
    const model=serviceModel(u,extended);
    const bounds=new Box3().setFromObject(model);
    assert.ok(bounds.max.y<0&&Number.isFinite(bounds.min.x));
    model.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();o.dispose?.()}});
   }
  }finally{source.dispose()}
 }
});
