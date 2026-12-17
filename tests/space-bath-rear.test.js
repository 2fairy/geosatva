import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {exampleProjects} from '../src/space-use.js';
import {wetRoom,showerRecesses} from '../src/space-recess-plan.js';
import {spaceBath} from '../src/space-bath.js';
import {serviceParts} from '../src/space-service.js';
import {canOccupy} from '../src/space-site.js';
import {area,cutBox} from '../src/space-contours.js';

function fixture(n,overrides){
 const [id,,,settings]=exampleProjects[n-1],config=catalogDesign(id);
 const m=buildFrame(config),options=normalizeAccessories(config.accessories);
 const material=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
 const e=buildEntry(deckPlan(m,options.deck),options,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 const plan=spaceStudy(m,{...settings,...overrides},entry);
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 material.dispose();
 return plan;
}

// The compact wardrobe moves the kitchen shoulder one station (95 mm)
// rearward. Both bedrooms still fit. A smaller *relative* shift now
// takes the shower 5 mm closer to the lining than the previous layout.
for(const sample of [
 {mode:'compact',before:1.444,shift:.28,rear:-3.995,remaining:.81345},
 {mode:'full',before:1.658,shift:.37,rear:-3.990,remaining:.824705}
])test('Family loft · shower extends into the former chase and keeps both utility routes · '+sample.mode,()=>{
 const plan=fixture(14,sample.mode==='full'?{storageMode:'full'}:{}),c=plan.best,v=c.services,wet=wetRoom(plan);
 assert.equal(plan.settings.storageMode,sample.mode);
 assert.equal(plan.settings.boiler,'gas');
 assert.ok(c.upper&&c.permanent===4&&c.capacity===5&&!c.unplaced);
 if(sample.mode==='compact')assert.ok(Math.abs(c.wardrobe.length-1.4)<1e-6);
 assert.equal(v.shift,sample.shift);
 assert.ok(Math.abs(v.area-sample.remaining)<.0001);
 assert.equal(v.back[3],c.bath[2]);
 assert.ok(Math.abs(c.bath[2]-sample.rear)<1e-6);
 const before=area(cutBox(plan.bands.counter,[...v.back.slice(0,3),v.back[3]+v.shift]));
 assert.ok(Math.abs(before-sample.before)<.002);
 // Independent fit check over the complete 2.10 m wet contour, including
 // its creases. The next centimetre would consume the 18 mm setback.
 const [l,r,a,b]=c.bath;
 const outside=extra=>{
  const limit=a-.018-extra;
  return (r-l)*(b-limit)-area(cutBox(plan.bands.wet,[l,r,limit,b]));
 };
 assert.ok(Math.abs(outside(0))<1e-8&&outside(.01)>1e-7);
 assert.ok(Math.abs(before-v.area-v.shift*(r-l))<1e-6);
 assert.ok(Math.abs(v.gainedArea-v.shift*(wet.r-wet.l))<1e-6);
 assert.ok(Math.abs(wet.dry-(v.back[3]+v.shift+.065+.82))<1e-6);
 assert.equal(v.rooms.length,2);
 assert.ok(v.rooms.some(room=>room.machine));
 assert.ok(v.riser&&v.mirror);
 assert.equal(v.showerNiches.length,2);
 assert.deepEqual(v.showerNiches.map(q=>q.depth),[.26,.16]);
 const bath=spaceBath(plan),service=serviceParts(plan);
 try{
  const riser=service.getObjectByName('Стояк умывальника');
  assert.ok(riser);
  const shaft=new T.Box3().setFromObject(riser);
  assert.ok(Math.abs(shaft.min.y-.017)<1e-5&&Math.abs(shaft.max.y-v.riser.top)<1e-5);
  assert.ok(Math.abs(shaft.max.z-v.back[3])<1e-5);
  const tray=new T.Box3().setFromObject(bath.getObjectByName('Поддон душа'));
  assert.ok(Math.abs(tray.max.z-(wet.dry-.009))<1e-5);
  for(const q of v.showerNiches){
   assert.ok(Math.abs(q.w-.2015)<1e-6&&Math.abs(q.top-q.low-.784)<1e-6);
   assert.equal(q.shelves.length,3);
   assert.ok(plan.shell.ceiling(q.box)>q.top);
   for(const shelf of q.shelves){
    const ray=new T.Raycaster(new T.Vector3(q.x,shelf+.17,wet.a+.35),new T.Vector3(0,0,-1));
    const hit=ray.intersectObject(bath,true)[0];
    assert.ok(hit&&hit.point.z<wet.a-.015&&hit.point.z>q.box[2],'uncut tile or missing back');
   }
  }
  for(const room of v.rooms){
   assert.ok(room.route.length>=2);
   for(let i=1;i<room.route.length;i++){
    const [x,z]=room.route[i-1],[u,w]=room.route[i],n=Math.ceil(Math.hypot(u-x,w-z)/.05)||1;
    for(let k=0;k<=n;k++)
     assert.ok(canOccupy(plan,...plan.shell.world(x+(u-x)*k/n,z+(w-z)*k/n),{door:true}),room.name);
   }
  }
  const {x,box}=v.showerNiches[0];
  const glass={key:'new glass',p:[[x,1.05,box[3]],[x,1.50,box[3]],[x,1.05,box[2]]]};
  const blocked=showerRecesses({...plan,glass:new Set([glass.key]),
   shell:{...plan.shell,triangles:[...plan.shell.triangles,glass]}});
  assert.equal(blocked.length,1);
  assert.equal(blocked[0].x,v.showerNiches[1].x);
 }finally{
  for(const group of [bath,service])group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
 }
});
