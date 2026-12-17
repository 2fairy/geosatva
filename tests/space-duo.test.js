import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {area,cutBox} from '../src/space-contours.js';
import {detailAssembly} from '../src/space-details.js';
const m=buildFrame(catalogDesign('twins'));
const entry={yaw:-Math.PI*.2,x:3.97454,z:.41196,width:.926,height:2.108};
test('Duo joins the actual outer entry, common room and annex without a duplicate wet core',()=>{
 for(const second of ['work','sleep','living']){
  const plan=spacePlan(m,{second,people:4,guests:1},entry);
  assert.ok(plan.annex,plan.error);
  const c=plan.best,{annex,link,totals}=plan;
  assert.ok(c.occupied.every(b=>area(cutBox(link.strip,b))<1e-6));
  assert.equal(annex.mode,second);
  assert.ok(annex.capacity>=2&&totals.unplaced===0);
  assert.ok(Math.abs(totals.floor-64.03417)<.0001);
  assert.ok(Math.abs(totals.volume-plan.shell.volume-annex.shell.volume)<1e-6);
  assert.ok(Math.hypot(...plan.shell.world(...link.end).map((v,i)=>v-plan.pair.seam.center[i]))<1e-6);
  assert.ok(Math.hypot(...annex.shell.world(...annex.route[0]).map((v,i)=>v-plan.pair.seam.center[i]))<1e-6);
  const a=detailAssembly(plan);
  assert.ok(a.layers.annex?.children.length);
  assert.equal(a.layers.annex.getObjectByName(a.layers.bath.name),undefined);
  a.dispose();
 }
});
test('a different pair, a new seed and a deliberately overfull programme do not invent beds',()=>{
 const other=buildFrame(catalogDesign('duet'));
 for(const seed of [0,1,16]){
  const p=spacePlan(other,{people:8,guests:4,seed});
  assert.ok(p.best,p.error);
  assert.ok(p.totals.unplaced>0);
  assert.equal(p.totals.capacity+p.totals.unplaced,12);
  assert.ok(p.variants.every(c=>c.occupied.every(b=>area(cutBox(p.link.strip,b))<1e-6)));
 }
});
