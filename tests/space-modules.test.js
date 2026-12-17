import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {cutBox,area,pointInside} from '../src/space-contours.js';
import {cabinetPoint} from '../src/space-modules.js';
import {overlaps} from '../src/space-zones.js';

const model=buildFrame(catalogDesign('hd6'));
const plan=options=>spaceStudy(model,options,{x:-.2091984,z:3.45498,width:.926});
test('HD6 sofa modules sit within their own bay and follow its taper',()=>{
 for(const seed of [0,5,7,12,22,34]){
  const p=plan({seed}),c=p.best,s=c.sofa;
  assert.ok(c.sofaBed);
  assert.ok(s&&s.modules.length>=3,seed+' modular run');
  assert.ok(s.litres>65);
  assert.ok(Math.max(...s.modules.flatMap(m=>m.back))-Math.min(...s.modules.flatMap(m=>m.back))>.09);
  for(const [i,m] of s.modules.entries()){
   assert.equal(m.shape.length,6);
   assert.ok(m.width>=.545&&m.width<=.87);
   assert.ok(m.back.every(d=>d>=.53&&d<=1.05));
   assert.ok(Math.abs(area(m.shape)-area(cutBox(m.shape,c.seatBox)))<1e-6);
   for(const [x,z] of m.shape)assert.ok(pointInside(p.bands.seated,x,z),JSON.stringify({seed,i,x,z}));
   const [u,v]=m.drawer;
   assert.ok(u>0&&v>0);
   assert.equal(m.litres,Math.floor(u*v*m.drawer[2]*1000));
   if(i)assert.ok(Math.abs(s.modules[i-1].r-m.l)<1e-6);
  }
  assert.equal(s.litres,s.modules.reduce((n,m)=>n+m.litres,0));
 }
});
test('the only wardrobe follows the wall on either side, with a scribed shelf and no independent divider',()=>{
 for(const side of [-1,1]){
  const p=plan({side,wardrobe:'divider'}),c=p.best,w=c.wardrobe;
  assert.equal(w.layout,'wall');
  assert.equal(w.sections.length,1);
  assert.ok(w.length>=.9&&c.storageLitres>=542);
  assert.ok(w.gap<=.33&&w.shape.length>=4&&w.footprint.length>10);
  assert.ok(!c.bays.some(q=>q.name==='return'));
  assert.ok(w.footprint.every(b=>c.occupied.includes(b)));
  assert.ok(!c.occupied.filter(b=>!w.footprint.includes(b)).some(b=>overlaps(b,w.clear)));
  for(const u of [-.499,-.25,0,.25,.499]){
   for(const v of [0,.65]){
    const [x,z]=cabinetPoint(w.pose,w.length*u,v);
    assert.ok(pointInside(p.bands.profile.clear(0,2.01),x,z));
    assert.ok(pointInside(w.shape,x,z));
   }
   const [x,z]=cabinetPoint(w.pose,w.length*u,-w.gap-.05);
   assert.ok(!pointInside(p.bands.profile.clear(0,2.01),x,z));
  }
  assert.ok(!c.walk.unusable);
 }
});
