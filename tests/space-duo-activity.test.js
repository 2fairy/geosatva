import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,cutBox} from '../src/space-contours.js';

const twins=buildFrame(catalogDesign('twins'));
const entry={yaw:-Math.PI*.2,x:3.97454,z:.41196,width:.926,height:2.108};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
function checkSeam(plan){
 const {annex:a,pair,link,totals}=plan;
 assert.ok(a?.best?.activity,plan.reason??plan.error);
 assert.deepEqual(a.regions,[]);
 assert.deepEqual(a.returns,[]);
 assert.deepEqual(a.route[0],a.threshold);
 assert.deepEqual(a.route.at(-1),[0,0]);
 assert.ok(a.view.eye.concat(a.view.target).every(Number.isFinite));
 assert.equal(a.walk,a.best.walk);
 assert.equal(a.waterUsers,0);
 assert.ok(!a.walk.unusable&&a.walk.reachable>0);
 assert.ok(a.aisles[0][1]-a.aisles[0][0]>=pair.seam.routeWidth-1e-6);
 assert.ok(a.shell.ceiling(a.aisles[0])>=2);
 for(const [room,end] of [[plan,link.end],[a,a.threshold]]){
  const [x,z]=room.shell.world(...end);
  near(x,pair.seam.center[0]);near(z,pair.seam.center[1]);
  if(!room.best.activity)continue;
  const {x:u,z:v,width,yaw}=pair.rooms[room===plan?0:1].portal;
  const [cx,cz]=room.shell.world(0,0);
  for(const candidate of room.variants)for(const item of candidate.items){
   const shape=item.shape.map(p=>{
    const [X,Z]=room.shell.world(...p);
    return [(X-cx)*Math.cos(yaw)-(Z-cz)*Math.sin(yaw),(X-cx)*Math.sin(yaw)+(Z-cz)*Math.cos(yaw)];
   });
   near(area(cutBox(shape,[Math.min(0,u)-width/2,Math.max(0,u)+width/2,0,v])),0);
  }
 }
 near(totals.floor,plan.shell.area+a.shell.area);
 near(totals.open,plan.openArea+a.openArea);
 near(totals.reachable,plan.best.walk.reachable+a.walk.reachable);
 near(totals.use,plan.useArea+a.useArea);
}

test('a home keeps its shared services and transfers both requested activities to the second dome',()=>{
 const p=spaceStudy(twins,{people:4,guests:1,mix:['art','work'],places:2},entry);
 checkSeam(p);
 assert.deepEqual(p.settings.mix,['art','work']);
 assert.ok(!p.best.activity&&p.best.bathBox);
 assert.equal(p.waterUsers,5);
 const a=p.annex;
 assert.equal(a.settings.purpose,'art');
 assert.deepEqual(a.settings.mix,['work']);
 for(const purpose of ['art','work'])assert.ok(a.best.items.some(q=>q.purpose===purpose&&q.kind==='station'));
 assert.equal(p.totals.capacity,p.best.capacity);
 assert.equal(p.totals.unplaced,Math.max(0,4-p.best.permanent,5-p.best.capacity));
 assert.deepEqual(p.totals.programmes,[a.programme]);
 assert.equal(p.totals.requestedPlaces,2);
 assert.equal(p.totals.places,a.best.places);
 assert.ok(a.glass.size>0&&[...a.glass].every(k=>p.windows.cells.has(k)&&!p.glass.has(k)));
});

test('two day uses keep local approaches, room-specific glazing and overnight counts at zero',()=>{
 const p=spaceStudy(twins,{purpose:'yoga',mix:['garden','tea'],places:5,seed:17},entry);
 checkSeam(p);
 const a=p.annex;
 assert.deepEqual(p.totals.programmes.map(q=>[q.purpose,q.requested]),[['yoga',3],['garden',2]]);
 assert.deepEqual(a.settings.mix,['tea']);
 assert.ok(p.best.items.every(q=>q.purpose==='yoga'));
 assert.ok(a.best.items.some(q=>q.purpose==='tea'&&q.kind==='station'));
 assert.equal(p.totals.places,p.best.places+a.best.places);
 assert.equal(p.totals.unplacedPlaces,p.best.unplaced+a.best.unplaced);
 assert.equal(p.totals.capacity+p.totals.permanent+p.totals.unplaced,0);
 assert.ok(p.glass.size&&a.glass.size);
 assert.equal(p.windows.cells.size,p.glass.size+a.glass.size);
 assert.equal(a.windows.cells,a.glass);
 assert.ok(a.cells.every(q=>!p.windows.cells.has(q.key)));
 assert.equal(p.waterUsers,0);
});

test('a shared tea room rounds once to whole tables, preserving its requested head count',()=>{
 const glass=new Set(['1/0/14','2/0/29']);
 const p=spaceStudy(twins,{purpose:'tea',places:6},{...entry,manual:true,glass});
 checkSeam(p);
 assert.equal(p.annex.windows.manual,true);
 assert.equal(p.annex.glass.size,1);
 assert.deepEqual(new Set([...p.glass,...p.annex.glass]),glass);
 assert.deepEqual(p.totals.programmes.map(q=>q.requested),[4,2]);
 assert.equal(p.totals.requestedPlaces,6);
 assert.equal(p.totals.places,6);
 assert.equal(p.totals.unplacedPlaces,0);
});

test('the asymmetric pair preserves the offset chord and reports actual shortfalls',()=>{
 const p=spacePlan(buildFrame(catalogDesign('duet')),{purpose:'work',places:16,seed:13});
 checkSeam(p);
 assert.ok(Math.abs(p.annex.portal.x)>.001);
 assert.ok(p.totals.unplacedPlaces>0);
 assert.equal(p.totals.places+p.totals.unplacedPlaces,16);
});

test('one place does not invent a second station, and a light cover is rejected explicitly',()=>{
 const p=spacePlan(twins,{purpose:'library',places:1},entry);
 checkSeam(p);
 assert.equal(p.totals.places,1);
 assert.equal(p.annex.best.items.length,0);
 for(const cover of ['canvas','film'])assert.deepEqual(spacePlan(twins,{purpose:'garden',cover},entry),{error:'pair',reason:'canopy'});
});
