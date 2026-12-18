import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSource} from '../scripts/project-source.mjs';
import {houses} from '../src/showcase.js';
import {bill,costGroups} from '../src/project-budget.js';
import {workRows,quote,kitExample} from '../src/project-kit.js';

test('HD6 counts assembled cells once and separates the kit from base, deck, delivery and site labour',async t=>{
 const s=await projectSource(houses.find(item=>item.id==='glade'));
 t.after(s.dispose);
 const work=workRows(s.stats);
 const q=Object.fromEntries(work.map(r=>[r.key,r.quantity]));
 assert.deepEqual([q.cut,q.portalFit,q.skin,q.plywood,q.cell,q.glaze,q.pack],[211,35,73.95,71.77,58,13,71]);
 const rows=[...bill(s.stats),...work];
 const standard=quote(rows),mounted=quote(rows,{},true);
 assert.equal(standard.materials,1168530);
 assert.equal(standard.kit,711064+standard.workshop);
 assert.equal(standard.subtotal,standard.kit+306052+151414);
 assert.ok(standard.workshop>0&&standard.installation>0);
 assert.equal(mounted.subtotal,standard.subtotal+standard.installation);
 assert.equal(mounted.kit,standard.kit);
 const example=kitExample(s.stats);
 assert.deepEqual([example.kit,example.mounted],[standard.kit,standard.kit+standard.installation]);
 assert.deepEqual(costGroups(rows,mounted.lines).flatMap(g=>g.items).sort((a,b)=>a-b),rows.map((r,i)=>i));
 assert.equal(quote(rows,{glaze:0}).kit,standard.kit-work.find(r=>r.key==='glaze').rate*13);
 assert.equal(quote(rows,{deck:null}).kit,standard.kit);
 assert.equal(quote(rows,{deck:null}).subtotal,null);
 assert.equal(quote(rows,{cut:null}).kit,null);
 assert.equal(quote(rows,{mount:null}).subtotal,standard.subtotal);
 assert.equal(quote(rows,{mount:null},true).subtotal,null);
 assert.equal(quote(rows,{window:18200}).kit,standard.kit-167240);
});
test('lightweight kits count entry tubes and the cover once, with separate film and canvas operations',()=>{
 for(const cover of ['film','canvas']){
  const stats={cover,parts:1,ribCount:110,entryCount:10,ribLength:115,portalLength:8,coverArea:75,zipLength:4};
  const items=workRows(stats),get=key=>items.find(r=>r.key===key)?.quantity;
  assert.equal(get('tube'),110);
  assert.equal(get('sew'),75);
  assert.equal(get('zip'),4);
  assert.equal(get('glaze'),undefined);
  assert.equal(get('cell'),undefined);
  const rows=[...bill(stats),...items],prices=quote(rows);
  assert.equal(prices.kit,prices.subtotal);
  assert.ok(prices.workshop>0&&prices.installation>0);
 }
});
