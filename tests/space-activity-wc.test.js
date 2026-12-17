import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry,spacePlan} from '../src/space-plan.js';
import {inside,intersects,rect,strip} from '../src/space-footprint.js';
import {canOccupy} from '../src/space-site.js';

function fixture(id){
 const sample=projectExample(String(id)),config=exampleDesign(sample),model=buildFrame(config);
 const opt=normalizeAccessories(config.accessories);
 const preview=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 const entry=spaceEntry({entryPreview:preview,glassCells:new Set()});
 for(const root of [preview,preview?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 return (changes={})=>spacePlan(model,{...sample.settings,...changes},entry);
}

function check(plan){
 const c=plan.best,q=c.publicWC;
 assert.equal(c.wcStatus,'placed',c.wcReason);
 assert.ok(q&&q.h>=2.14&&q.d>=1.19&&q.door.width>=.85);
 assert.ok(inside(plan.bands.profile.clear(0,q.h),rect(q.x,q.z,q.w+.05,q.d+.05,q.yaw)));
 assert.ok(!intersects(q,strip([0,0],plan.entry,plan.width)));
 assert.equal(c.unplaced,0);assert.deepEqual(c.absent,[]);
 assert.equal(c.walk.unusable,false);
 const obstacles=c.items.concat(c.gantry?.columns??[],c.gantry?.trays??[]);
 for(const o of obstacles){
  for(const box of [o,o.turn,o.route,o.access].filter(Boolean))assert.ok(!intersects(q,box),o.role??o.kind);
  assert.ok(!intersects(q.route,o)&&!intersects(q.landing,o));
 }
 const closed=p=>canOccupy(plan,...plan.shell.world(...p));
 assert.ok(closed(q.approach)&&closed(q.wcApproach)&&closed(q.basinApproach));
 assert.ok(!closed(q.door.center)&&!closed(q.wcCenter)&&!closed(q.basinCenter));
 const path=(a,b)=>{
  for(let i=0;i<=30;i++){
   const point=a.map((v,j)=>v+(b[j]-v)*i/30);
   assert.ok(canOccupy(plan,...plan.shell.world(...point),{washroomOpen:true}),point.join(','));
  }
 };
 const points=[plan.entry,[0,0],q.approach,q.stance,q.wcApproach,q.basinApproach];
 for(let i=1;i<points.length;i++){path(points[i-1],points[i]);path(points[i],points[i-1])}
 for(const route of c.paths)for(let i=1;i<route.length;i++)path(route[i-1],route[i]);
}

test('sound studio retains three distinct stations and has an independent WC on the dry route',()=>{
 const solve=fixture(24);
 for(const seed of [2,0,1,7]){
  const plan=solve({seed});
  check(plan);
  assert.deepEqual(plan.best.items.filter(q=>q.kind==='station').map(q=>q.role).sort(),['console','drums','vocal']);
 }
});

for(const id of [6,7,8,19,25,27,28])test('day programme #'+id+' keeps its occupied stations and return routes',()=>{
 const solve=fixture(id),{settings}=projectExample(String(id));
 for(const seed of new Set([settings.seed??0,0,1,7])){
  const plan=solve({seed}),c=plan.best;
  assert.equal(c.places,settings.places,'seed '+seed);
  check(plan);
  for(const key of settings.mix??[])assert.ok(c.items.some(o=>o.kind==='station'&&o.purpose===key));
  if(id===7||id===28){
   assert.ok(c.gantry?.trays.length>=3&&c.gantry.columns.length===3);
   for(const [index,tray] of c.gantry.trays.entries()){
    assert.equal(tray.index,index);
    assert.ok(canOccupy(plan,...plan.shell.world(...tray.reach),{lift:index+1}));
   }
  }
  if(id===19)assert.equal(c.items.filter(q=>q.kind==='wall').length,1);
  if(id===25&&!seed)assert.equal(c.items.filter(q=>q.kind==='wall').length,2);
 }
});

test('empty and temporary covers stay free of permanent WCs and an overbooked room reports why it did not fit',()=>{
 const solve=fixture(6);
 for(const options of [{purpose:'empty'},{cover:'canvas'},{cover:'film'}]){
  const {best}=solve(options);
  assert.ok(!best.publicWC);assert.equal(best.wcStatus,'not-applicable');
 }
 const {best}=solve({places:16});
 assert.equal(best.wcStatus,'no-fit');
 assert.equal(best.wcReason,'programme');
 assert.ok(best.unplaced>0&&!best.publicWC);
});
