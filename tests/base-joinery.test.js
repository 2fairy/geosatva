import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {constructionBase} from '../src/construction-base.js';
import {otherRailIntersections} from '../src/rail-intersections.js';

for(const [id,system] of [['hd6','hexa'],['twins','hexa'],['td8','tria'],['zd5','zome']]){
 test(id+' foundation joinery and terrace joists',()=>{
  const config=catalogDesign(id,system);
  const model=buildFrame(config);
  for(const heatedFloor of [false,true]){
  const base=constructionBase(model,{...config.accessories,heatedFloor});
  const stock=base.parts.filter(part=>part.kind!=='layer');
  const collisions=otherRailIntersections([],stock.map(({surfaces})=>({surfaces,pieces:[surfaces],valid:true})));
  assert.deepEqual(collisions.map(pair=>pair.map(i=>stock[i].id)),[]);
  if(id==='hd6')assert.ok(base.starters.every(p=>p.thickness===.129));
  }
 });
}
