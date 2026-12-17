import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceEntry} from '../src/space-plan.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {area,cutBox} from '../src/space-contours.js';
import {canOccupy} from '../src/space-site.js';
import {mid,overlaps} from '../src/space-zones.js';

function setup(id){
 const config=catalogDesign(id),m=buildFrame(config),opt=normalizeAccessories(config.accessories);
 const door=buildEntry(deckPlan(m,opt.deck),opt,{},m.faces,m),entry=spaceEntry({entryPreview:door,glassCells:new Set()});
 for(const q of [door,door?.userData.portal])q?.traverse(o=>o.geometry?.dispose());
 return options=>spaceStudy(m,options,entry);
}
test('real HD8 · one double per level with independent ground access, both day and night',()=>{
 const study=setup('hd8');
 for(const side of [0,-1,1]){
  const p=study({people:4,guests:1,side}),c=p.best,lower=c.secondary;
  assert.ok(c.upper&&lower,'two levels '+side);
  assert.equal(c.extraBeds?.length??0,0);
  assert.equal(lower.places,2);
  assert.ok(c.w>=1.4&&lower.width>=1.4);
  assert.ok(Math.abs(area(cutBox(p.bands.seated,lower.bed))-2*lower.width)<.00001);
  assert.equal(c.unplaced,0);
  assert.equal(c.permanent,4);
  assert.ok(c.sofaBed&&!overlaps(lower.box,c.sofaBed));
  assert.ok(c.occupied.includes(lower.box));
  assert.equal(canOccupy(p,...p.shell.world(...mid(lower.bed))),false);
  assert.ok(!c.walk.unusable);
  for(const other of c.occupied)if(other!==lower.box)assert.ok(!overlaps(lower.box,other));
  for(let i=1;i<lower.route.length;i++){
   const [x,z]=lower.route[i-1],[u,v]=lower.route[i];
   for(let j=0;j<=24;j++){
    const at=p.shell.world(x+(u-x)*j/24,z+(v-z)*j/24);
    assert.ok(canOccupy(p,...at)&&canOccupy(p,...at,{night:true}));
   }
  }
 }
});
test('a guest stays on the day area, a third resident receives a separate downstairs berth',()=>{
 const study=setup('hd7');
 const two=study({people:2,guests:1}).best;
 assert.ok(!two.secondary&&two.sofaBed&&two.capacity===3);
 const three=study({people:3,guests:1}).best;
 assert.ok(three.secondary&&three.secondary.width>=.88&&three.sofaBed);
 assert.equal(three.unplaced,0);
 assert.equal(three.extraBeds?.length??0,0);
});
test('eight residents never get squeezed on a single loft or replace the standing area by mattresses',()=>{
 const plan=setup('hd6')({people:8,guests:4}),c=plan.best;
 assert.ok(c.unplaced>0&&c.unplaced===12-c.capacity);
 assert.ok(c.permanent<=4&&c.capacity<=5);
 assert.equal(c.extraBeds?.length??0,0);
});
