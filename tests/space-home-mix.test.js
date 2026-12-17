import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {furnishHome} from '../src/space-home-mix.js';
import {boundsAt,fromBox,intersects,movingFloor,strip} from '../src/space-activities.js';
import {sofaBox} from '../src/space-modules.js';
import {bottomFridge} from '../src/space-counter-run.js';
import {utilityStudy} from '../src/space-utility.js';

const entries={hd6:[-.2091984,3.45498],hd7:[-.21,4.1325],hd8:[-.1,4.541]};
function home(id,settings){
 const [x,z]=entries[id];
 return spaceStudy(buildFrame(catalogDesign(id)),{...settings,mix:[],screens:'open'},{x,z,width:.926});
}
function arrange(base,mix=[],screens='private'){
 const plan={...base,best:{...base.best},settings:{...base.settings,mix,screens}};
 furnishHome(plan);
 return plan;
}
function check(base,p){
 const c=p.best,half=c.sofa.width/2,boxes=[...c.occupied,c.tea?.box,c.flue?.riser,c.stove?.clear,
  c.wardrobe?.clear,c.sofaBed,c.dressing,c.foyer,c.work,bottomFridge(c)?.clear,
  sofaBox(c.sofa,-half,half,-.295,0),...utilityStudy(base).bays.map(q=>q.clear),
  ...c.chairs.flatMap(q=>[...q.sweeps,...q.access.path])];
 for(const [l,r,,b] of [c.kitchen,c.tech].filter(Boolean))boxes.push([l,r,b,b+p.width]);
 const guards=boxes.filter(Boolean).map(fromBox);
 for(const path of c.paths)for(let i=1;i<path.length;i++)guards.push(strip(path[i-1],path[i],p.width));
 for(const item of c.items){
  assert.ok(boundsAt(p,item));
  assert.ok(!guards.some(g=>intersects(g,item)));
  assert.ok(!c.items.some(q=>q!==item&&(intersects(item,q)||q.route&&intersects(item,q.route))));
  if(item.kind==='divider')continue;
  assert.ok(item.approach&&item.route);
  assert.ok(!c.occupied.some(b=>intersects(item.route,fromBox(b))));
 }
 assert.equal(c.capacity,base.best.capacity);
 assert.equal(c.dividers,c.items.filter(q=>q.kind==='divider').length);
 const walk=movingFloor(p,c.items,[...c.occupied,c.tea?.box].filter(Boolean));
 assert.ok(!walk.unusable);
 assert.deepEqual(c.walk,walk);
 assert.equal(p.openArea,c.openArea);
 assert.equal(p.useArea,p.standingArea-walk.pockets+c.upperArea);
}
test('HD7 with a bathtub shields the living area and retains its four beds and working routes',()=>{
 const base=home('hd7',{people:3,guests:1,bath:'tub',days:5}),p=arrange(base);
 assert.ok(p.best.tub&&p.best.capacity>=4);
 assert.ok(p.best.dividers>0);
 check(base,p);
 const limited=arrange(base,['library','yoga'],'open');
 assert.equal(limited.best.dividers,0);
 assert.ok(limited.best.items.some(q=>q.purpose==='library'&&q.kind==='wall'));
 assert.deepEqual(limited.best.absent,['library','yoga']);
 check(base,limited);
});
test('HD8 adds a reading station and screen with an independent approach, even when the guest bed is open',()=>{
 const base=home('hd8',{people:4,guests:1,days:7}),p=arrange(base,['library']);
 assert.ok(p.best.capacity>=5);
 assert.deepEqual(p.best.absent,[]);
 assert.ok(p.best.items.some(q=>q.kind==='station'&&q.purpose==='library'));
 assert.ok(p.best.dividers>0);
 check(base,p);
 assert.deepEqual(arrange(base,['library']).best.items,p.best.items);
});
test('HD6 default is untouched and undersized optional uses are disclosed',()=>{
 const base=home('hd6',{seed:0}),p=arrange(base,[],'auto');
 assert.deepEqual(p.best.items,[]);
 assert.equal(p.best.walk,base.best.walk);
 assert.equal(p.openArea,base.openArea);
 assert.equal(p.useArea,base.useArea);
 for(const other of [{annex:{}},{link:{}},{settings:{...base.settings,purpose:'work'}}]){
  const excluded={...base,...other,best:{...base.best,items:['reserved']}};
  furnishHome(excluded);
  assert.deepEqual(excluded.best.items,['reserved']);
 }
 const mix=['library','yoga'],q=arrange(base,mix,'open');
 assert.deepEqual(q.best.absent,mix.filter(k=>!q.best.items.some(o=>o.kind==='station'&&o.purpose===k)));
 assert.ok(q.best.absent.length);
});
