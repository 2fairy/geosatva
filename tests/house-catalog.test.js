import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign,collection,hd6Limits,switchCollection,panelLimit} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {panelSizes} from '../src/modular-shell.js';
import {projectFile,readProject} from '../src/project-file.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {alignCompound} from '../src/strict-compound.js';
import {layout} from '../src/composition.js';
for(const system of ['hexa','tria','zome']){
 const ids=collection(system).map(([id])=>id);
 test(system+' filters the HD6 reference',()=>{
  assert.equal(ids.includes('hd6'),system==='hexa');
  const next=switchCollection(catalogDesign('hd6'),system);
  assert.ok(ids.includes(next.design));
  assert.equal(next.system,system);
 });
 for(const id of ids)test(system+' / '+id+' / HD6 panel envelope',()=>{
  const c=catalogDesign(id,system);
  if(system==='hexa'&&c.nodes[0].separateCrowns)alignCompound(c,layout(c));
  const m=buildFrame(readProject(projectFile({c,active:1})).c);
  const sizes=panelSizes(m.faces);
  assert.ok(sizes.meanArea<=hd6Limits.meanArea+1e-7);
  assert.ok(sizes.maxArea<=hd6Limits.maxArea+1e-7);
  assert.equal(m.strictPanels.complete,true);
  assert.equal(m.rails.validation.invalid+m.rails.validation.clashes,0);
  assert.ok(m.joints.every(j=>j.passageClearance?.ok));
  assert.ok(buildEntry(deckPlan(m),{entry:'door',canopy:true,...c.accessories},{},m.faces,m)?.userData.roof);
  if(c.hd6Pair){
   assert.equal(m.parts.length,2);
   assert.ok(m.parts.every(p=>p.local.meshInfo.template==='HD6'));
   assert.ok(sizes.maxSpan<=hd6Limits.maxSpan+1e-7);
  }
 });
}
test('increasing a stock house refines the actual shell',()=>{
 const c=catalogDesign('satva');
 Object.assign(c.nodes[0],{w:10,l:10,h:6.197});
 const m=buildFrame(c);
 assert.ok(m.faces.length>76);
 assert.ok(panelSizes(m.faces).maxArea<=panelLimit);
});
test('four residential sizes per family, two special HEXA plans',()=>{
 for(const [system,prefix] of [['hexa','hd'],['tria','td'],['zome','zd']]){
  const ids=collection(system).map(d=>d[0]);
  assert.deepEqual(ids,[5,6,7,8].map(i=>prefix+i).concat(system==='hexa'?['gallery11','twins']:[]));
  for(const size of [5,6,7,8]){
   const c=catalogDesign(prefix+size,system);
   assert.equal(switchCollection(c,'hexa').design,'hd'+size);
  }
 }
});
