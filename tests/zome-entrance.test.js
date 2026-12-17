import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedShape} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {projectExample} from '../src/space-use.js';
import {spaceEntry,spacePlan} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {overlaps} from '../src/space-zones.js';

for(const name of ['zd7','zome-duet'])test(name+' uses the built reveal and preserves real door and room clearances',t=>{
 const c=linkedShape(name),m=buildFrame(c),opt=normalizeAccessories(c.accessories);
 const door=buildEntry(deckPlan(m,opt.deck),opt,{},m.faces,m);
 t.after(()=>{for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose())});
 const entry=structuredClone(spaceEntry({entryPreview:door,glassCells:new Set()}));
 const settings=projectExample('16').settings;
 const p=spaceStudy(m,settings,entry);
 assert.ok(p.best,p.error+' '+p.reason);
 assert.ok(!p.best.walk.unusable);
 assert.ok(entry.recess.depth>0);
 assert.equal(p.rotation,0);
 const [x,z]=p.entry,r=p.width/2;
 assert.ok(p.shell.ceiling([x-r,x+r,z-r,z+r])>=2);
 assert.ok(p.threshold[1]-z>r+.65&&p.threshold[1]-z-entry.recess.depth<=r+.65);
 for(const patch of [{width:.8},{height:1.99},{recess:null},{entryCells:new Set()}]){
  assert.equal(spacePlan(m,settings,{...entry,...patch}).error,'door');
 }
 if(name==='zome-duet'){
  const {beds,regions,aisles,shell,capacity}=p.annex;
  assert.equal(capacity,2);
  assert.equal(p.totals.unplaced,0);
  assert.ok(beds.every(([l,r,a,b])=>r-l>=.8&&b-a>=2-1e-6));
  for(const a of aisles){
   assert.ok(shell.ceiling(a)>=2);
   assert.ok(!regions.some(q=>overlaps(q.box,a)));
  }
  assert.ok(regions.every(q=>shell.ceiling(q.box)>=q.height));
 }
});
