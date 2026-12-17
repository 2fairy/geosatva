import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan,climate} from '../src/space-plan.js';
for(const id of ['hd5','hd6','hd7','hd8'])test('fit '+id,()=>{
 const m=buildFrame(catalogDesign(id)),plan=spacePlan(m);
 assert.ok(plan.best);
 const {bath,kitchen,bed,upper,paths}=plan.best;
 assert.equal(bath[3],kitchen[2]);assert.ok(paths.length>=3&&paths.every(p=>p.length>1));
 assert.ok(plan.shell.ceiling(bed)>=(upper?3.04:1.15));
 assert.ok(plan.best.door>=.85);
 if(id==='hd6')assert.ok(upper);
});
test('face exclusions, mirrored layout and narrow entrance',()=>{
 const m=buildFrame(catalogDesign('hd6')),p=spacePlan(m,{side:-1},{blocked:new Set(m.faces.map(f=>f.faceKey))});
 assert.equal(p.cells.length,0);assert.equal(p.best.sign,-1);
 assert.ok(!spacePlan(m,{}, {width:.7}).best);
});
test('energy balance and flow',()=>{
 const q=climate(100,120,75,30,200);
 assert.equal(q.ach,1.2);assert.equal(q.vent,300);assert.equal(q.balance,-100);
});

import {spaceSettings,spaceEntry} from '../src/space-plan.js';
import {projectFile,readProject} from '../src/project-file.js';
import {materialDefaults} from '../src/timber.js';
test('entry projection, storage, sleeping privacy and independent dressing area',()=>{
 const stage={entryPreview:{rotation:{y:Math.PI/2},position:{x:3.3,z:.2},userData:{dimensions:{width:1.04},thresholdSpan:[-.52,.52],entryCells:['door']}},glassCells:['window']};
 const entry=spaceEntry(stage);
 assert.ok(Math.abs(entry.x+.2)<1e-6&&entry.blocked.has('door')&&entry.blocked.has('window'));
 const m=buildFrame(catalogDesign('hd6'));
 const p=spacePlan(m,{},entry);
 assert.ok(p.best&&p.lowArea>0);
 assert.equal(spacePlan(m,{width:1},entry).error,'door');
 assert.ok(p.variants.some(c=>c.upper)&&p.variants.some(c=>!c.upper));
 for(const c of p.variants){
  assert.ok(c.upper?c.head>=3.38:c.head>=1.15);
  assert.ok(Math.abs(c.kitchen[c.sign===1?1:0]-c.sign*c.jamb)<1e-6);
  for(const path of c.paths)for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],r=p.width/2-1e-7;
   for(const [l,h,a,b] of [c.dressing,c.lounge,c.kitchen,c.wing,c.stair??c.bed].filter(Boolean)){
    assert.ok(Math.max(x,u)+r<=l||Math.min(x,u)-r>=h||Math.max(z,v)+r<=a||Math.min(z,v)-r>=b);
   }
  }
 }
});
test('settings survive project exchange, malformed parameters are excluded',()=>{
 const c=catalogDesign('hd6');
 c.space=spaceSettings({width:.9,power:1200,level:'ground',supply:'1/0/4',heat:'<script>',eff:110});
 assert.equal(c.space.heat,'');assert.equal(c.space.eff,100);
 assert.deepEqual(readProject(projectFile({c,active:1,material:materialDefaults})).c.space,c.space);
});

import {area,cutBox} from '../src/space-contours.js';
test('the HD6 loft and built-ins are cut against the lining and do not close glazing or stair access',()=>{
 const m=buildFrame(catalogDesign('hd6'));
 const glass=new Set(m.faces.filter(f=>f.referenceWindow).map(f=>f.faceKey));
 const p=spacePlan(m,{}, {glass,x:-.209,z:3.455,width:.926});
 const c=p.best;
 assert.ok(c.upper&&c.deckShape.length>4&&area(c.deckShape)>area(cutBox(c.deckShape,c.deck)));
 assert.equal(area(cutBox(c.deckShape,c.stair)),0);
 assert.ok(c.landingHead>=1.2);
 assert.ok(c.upperArea>0&&c.upperArea<area(c.deckShape));
 assert.ok(c.loungeShape.length>4);
 // A single working apron replaces the fourth walk behind the WC.
 assert.ok(c.studio&&!c.returning&&!c.wing&&c.paths.length===3);
 assert.ok(c.coffeeBox&&c.occupied.includes(c.coffeeBox));
 assert.ok(c.comfort>5.5&&c.prep>=.9&&c.sofaBed);
 assert.ok(c.wardrobe&&c.tech&&c.bays.some(q=>q.name==='utility'));
 assert.ok(c.walk.pockets<1.8&&c.walk.reachable>14);
 assert.ok(Math.abs(c.walk.reachable+c.walk.pockets-c.openArea)<.25);
 assert.equal(area(cutBox(c.kitchenShape,c.kitchen)),area(c.kitchenShape));
 assert.ok(c.bays.every(q=>q.shape.length>=3&&q.area>0));
 assert.ok(!p.bands.windows.some(w=>area(cutBox(c.deckShape,w))>1e-6));
 assert.ok(c.storage.length>=3&&area(c.storage)>.05);
 assert.ok(c.deckShape.every(([x,z])=>x>=-2.6||z>-.25||c.sign<0));
 assert.ok(Math.abs(p.standingArea+p.lowArea-p.shell.area)<1e-6);
 assert.ok(p.openArea<p.standingArea);
});
test('choosing a listed solution returns that exact geometry, even if another one needed the compact core',()=>{
 const m=buildFrame(catalogDesign('hd6')),entry={x:-.209,z:3.455,width:.926};
 const initial=spacePlan(m,{},entry);
 for(const [variant,c] of initial.variants.entries()){
  const selected=spacePlan(m,{variant},entry);
  assert.deepEqual(selected.best.bath,c.bath);
  assert.deepEqual(selected.best.bed,c.bed);
  assert.equal(selected.best.sign,c.sign);
  assert.equal(selected.useArea,selected.standingArea-c.walk.pockets+c.upperArea);
  assert.equal(selected.openArea,c.openArea);
 }
});
test('a saved seed reproduces the same room and seeds change the topology, not just the side',()=>{
 const m=buildFrame(catalogDesign('hd6')),entry={x:-.209,z:3.455,width:.926};
 const signature=p=>[p.rotation,p.best.bath,p.best.bed,p.best.kitchenShape,p.best.loungeShape,p.best.deckShape];
 const results=[1,2,3,4,5,1098].map(seed=>spacePlan(m,{seed},entry));
 assert.deepEqual(signature(results[0]),signature(spacePlan(m,{seed:1},entry)));
 assert.equal(new Set(results.map(p=>JSON.stringify(signature(p)))).size,results.length);
 assert.ok(new Set(results.map(p=>p.rotation)).size>=3);
 assert.ok(new Set(results.map(p=>p.best.bath[3]-p.best.bath[2])).size>=3);
 for(const p of results){
  assert.ok(p.best.comfort>=1.2&&p.best.paths.length>=3);
  assert.ok(p.best.bed[0]<p.best.bed[1]);
 }
});
