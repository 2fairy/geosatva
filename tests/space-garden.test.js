import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceSettings} from '../src/space-plan.js';
import {intersects,strip} from '../src/space-activities.js';
import {area} from '../src/space-contours.js';

const frames=new Map();
function garden(id,config={}){
 if(!frames.has(id))frames.set(id,buildFrame(catalogDesign(id)));
 return spaceStudy(frames.get(id),{purpose:'garden',windows:'wide',places:4,...config});
}

test('the greenhouse gains cultivation overhead without trading away the walk or a whole island',()=>{
 for(const [id,settings] of [['hd6',{cover:'film'}],['hd7',{mix:['tea']}],['hd8',{}]]){
  const p=garden(id,settings),c=p.best,g=c.gantry;
  assert.ok(g,id);
  assert.equal(c.places,4);assert.deepEqual(c.absent,[]);
  assert.equal(g.feet.length,3);assert.ok(g.trays.length>=3);
  assert.equal(g.rings.length,id==='hd6'?1:2);
  assert.ok(g.plantArea>0&&g.clearance>=2.2);
  assert.equal(c.walk.unusable,false);
  assert.ok(Math.abs(c.walk.reachable+c.walk.pockets-c.openArea)<1e-6);
  assert.ok(Math.abs(g.footArea-g.columns.reduce((a,q)=>a+area(q.shape),0))<1e-6);
  const aisle=strip([0,0],p.entry,p.width);
  for(const foot of g.columns){
   assert.ok(!intersects(foot,aisle));
   assert.ok(!c.items.some(q=>intersects(foot,q)||q.route&&intersects(foot,q.route)));
  }
  for(const [j,t] of g.trays.entries()){
   assert.ok(![...g.columns,...c.items,aisle].some(q=>intersects(t,q)),id+' drop '+j);
   assert.ok(!g.trays.slice(j+1).some(q=>intersects(t,q)));
   assert.ok(t.bottom+t.h<g.rings[t.level].y);
   assert.ok(t.service+.33<1.38&&t.service>=.68);
   assert.ok(p.shell.ceiling(t.box)>=t.bottom+t.h+.07);
  }
  for(const ring of g.rings){
   assert.equal(ring.points.length,6);
   for(const [x,z] of ring.points)assert.ok(p.shell.ceiling([x-.10,x+.10,z-.10,z+.10])>=ring.y+.24);
  }
 }
});

test('one tier, floor only and reproducible settings are respected',()=>{
 const a=garden('hd8',{trellis:'single'}),b=garden('hd8',{trellis:'single'});
 assert.ok(a.best.gantry);
 assert.equal(a.best.gantry.rings.length,1);
 assert.deepEqual(a.best.gantry,b.best.gantry);
 assert.equal(spaceSettings({trellis:'nonsense'}).trellis,'auto');
 for(const args of [{trellis:'off'},{purpose:'yoga',mix:['garden']},{purpose:'empty'}])
  assert.ok(!garden('hd6',args).best.gantry);
});


test('small HD5 can place four islands around the columns when a station-first layout would not fit',()=>{
 const m=buildFrame(catalogDesign('hd5'));
 const p=spaceStudy(m,{purpose:'garden',windows:'wide',places:4},{x:-.21,z:3.303,width:.926});
 const g=p.best.gantry;
 assert.ok(g&&g.rings.length===1&&g.trays.length>=3);
 assert.equal(p.best.places,4);assert.ok(!p.best.walk.unusable);
 for(const q of p.best.items){
  assert.ok(!g.columns.some(c=>intersects(c,q)||q.route&&intersects(c,q.route)));
  assert.ok(!g.trays.some(c=>intersects(c,q)));
 }
});
