import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTimberFrame} from '../src/timber-model.js';
import {surfaces,clearance} from '../src/timber-checks.js';

for(const profile of ['core','radial'])test('Lookout '+profile+' · raised gate, rendered walls and open entrance',()=>{
 for(const height of [2.95,3,3.2]){
  const model=buildTimberFrame({type:'lookout',profile,height});
  const all=surfaces(model),[approach,park,entry]=model.levels.openings;
  assert.ok(model.panels.some(p=>p.name==='Стена гаража'&&p.kind==='plaster'));
  assert.equal(model.panels.filter(p=>p.name==='Поднятая секция ворот').length,5);
  assert.ok(model.panels.some(p=>p.name==='Открытая входная дверь'));
  assert.deepEqual(clearance({...park,from:[park.from[0],.005,approach.from[2]]},all).hits,[]);
  assert.deepEqual(clearance(entry,all).hits,[]);
  assert.ok(clearance(entry,all).clearWidth>=1);
  assert.deepEqual(clearance(approach,all).hits,[]);
 }
});
