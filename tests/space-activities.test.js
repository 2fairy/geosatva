import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign,exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceEntry,spaceSettings} from '../src/space-plan.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {spaceStudy} from '../src/space-windows.js';
import {pointInside} from '../src/space-contours.js';
import {projectExample} from '../src/space-use.js';
import {intersects} from '../src/space-activities.js';

const m=buildFrame(catalogDesign('hd6'));
const entry={x:-.2091984,z:3.45498,width:.926};
const plan=options=>spaceStudy(m,options,entry);
test('tea corner #19 shares one low sideboard and keeps both pairs of seats accessible',()=>{
 const sample=projectExample('19'),design=exampleDesign(sample),model=buildFrame(design);
 const opt=normalizeAccessories(design.accessories);
 const entryPreview=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 const portal=spaceEntry({entryPreview});
 for(const root of [entryPreview,entryPreview.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 const p=spaceStudy(model,sample.settings,portal);
 const {items,walk,places}=p.best;
 const walls=items.filter(q=>q.kind==='wall'),pairs=items.filter(q=>q.kind==='station');
 assert.equal(walls.length,1);
 assert.equal(pairs.length,2);
 assert.equal(places,4);
 assert.ok(!walk.unusable);
 const [cabinet]=walls;
 assert.ok(cabinet.h<.9&&cabinet.height===cabinet.h&&cabinet.d<=.46);
 assert.ok(cabinet.shape.every(a=>pointInside(p.bands.profile.clear(0,cabinet.h),...a)));
 for(const pair of pairs){
  assert.ok(!intersects(pair,cabinet)&&!intersects(pair.route,cabinet)&&!intersects(cabinet.route,pair));
 }
});
test('day programmes do not inherit domestic service volumes or a hidden bed',()=>{
 for(const purpose of ['garden','yoga','tea','work','art','music','library']){
  const p=plan({purpose,places:3}),c=p.best;
  assert.ok(c?.activity,purpose);
  assert.ok(!c.bath&&!c.kitchen&&!c.bed&&!c.upper&&!c.boiler);
  assert.ok(c.items.filter(q=>q.kind==='station').length>=2,purpose);
  assert.ok(p.windows.cells.size>3&&c.walk.reachable>2);
  assert.ok(c.items.every(q=>q.shape.every(([x,z])=>pointInside(p.bands.profile.clear(0,q.h),x,z))));
 }
});
test('mixes keep the same seed reproducible but actually vary placements on regeneration',()=>{
 const opt={purpose:'yoga',mix:['garden','tea'],places:3};
 const a=plan(opt),b=plan(opt),c=plan({...opt,seed:163});
 const poses=p=>p.best.items.map(q=>[q.purpose,q.x,q.z,q.yaw]);
 assert.deepEqual(poses(a),poses(b));
 assert.notDeepEqual(poses(a),poses(c));
 for(const k of ['yoga','garden','tea'])assert.ok(a.best.items.some(q=>q.purpose===k));
 assert.equal(a.best.items.filter(q=>q.kind==='divider').length,0);
});
test('normalise purpose, mixes, prices and light shelter safely',()=>{
 const q=spaceSettings({purpose:'garden',mix:['art','foo','art','garden','music'],places:999,cover:'film',ribRate:-40});
 assert.deepEqual(q.mix,['art','music']);assert.equal(q.ribRate,0);assert.equal(q.places,16);
 assert.equal(spaceSettings({purpose:'<div>'}).purpose,'home');
 assert.equal(spaceSettings({cover:'canvas',purpose:'home'}).purpose,'empty');
 const a=plan({cover:'canvas',purpose:'empty'});
 assert.equal(a.best.items.length,0);
 assert.ok(!a.windows.cells.size&&a.canopy.length>0&&a.canopy.area>0);
});
test('screen does not split a small room or appear when explicitly disabled',()=>{
 const big=buildFrame(catalogDesign('hd8'));
 const base={purpose:'work',mix:['library'],places:4};
 const open=spaceStudy(big,{...base,screens:'open'}),split=spaceStudy(big,{...base,screens:'private'});
 assert.equal(open.best.items.filter(q=>q.kind==='divider').length,0);
 assert.ok(split.best.items.some(q=>q.kind==='divider'));
 assert.ok(!split.best.walk.unusable);
});
test('no domestic equipment on a membrane or in the volume reserved for plants',()=>{
 const light=plan({purpose:'garden',mix:['tea'],cover:'film',seed:17});
 assert.deepEqual(light.cells,[]);
 const big=spaceStudy(buildFrame(catalogDesign('hd8')),{purpose:'garden',places:4});
 assert.ok(big.cells.length);
 for(const {key,p:[x,z],y} of big.cells){
  const reach=1-.30/Math.hypot(x,z);
  assert.ok(!big.best.items.some(q=>q.h>y&&pointInside(q.shape,x*reach,z*reach)),key);
 }
});
