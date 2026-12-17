import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {cabinetPoint} from '../src/space-modules.js';
import {overlaps,mid,mirror} from '../src/space-zones.js';
const model=buildFrame(catalogDesign('hd6'));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
test('HD6 prioritises a usable living room, a concealed wet run and side storage over a loop around the bathroom',()=>{
 const p=spacePlan(model,{storageMode:'full'},entry),c=p.best;
 assert.ok(c.lounge[3]-c.lounge[2]>=1.8-1e-6,'seat span '+(c.lounge[3]-c.lounge[2]));
 assert.ok(c.kitchen[1]-c.kitchen[0]>=2.25-1e-6);
 assert.ok(!c.returning&&!c.wing&&c.coffeeBox);
 assert.ok(c.wardrobe&&c.storageBox[3]-c.storageBox[2]>=1.4-1e-6);
 assert.ok(!c.stove&&c.boiler);
 const wood=spacePlan(model,{boiler:'wood'},entry).best;
 assert.ok(wood.stove&&!wood.boiler);
 assert.ok(c.upper&&c.w>=1.6);
 assert.ok(!overlaps(c.bed,c.landing));
 assert.ok(c.occupied.every((a,i)=>!c.occupied.slice(i+1).some(b=>overlaps(a,b))));
 const [x,z]=mid(c.bathBox);
 assert.ok(z<c.bath[2]||!p.shell.inside(x,c.bathBox[2]-.01));
 // The envelope of an oblique run has two corners outside the dome.
 // Only the actual carcass and its fitted extensions must lie inside.
 for(const along of [-.5,0,.5])for(const offset of [0,.655]){
  const [x,z]=cabinetPoint(c.wardrobe.pose,along*c.wardrobe.length,offset);
  assert.ok(p.shell.ceiling([x,x,z,z])>=c.wardrobe.height);
 }
 const head=mirror(c.sign,c.bed),across=head[1]-head[0]>1.9;
 const shifted=mirror(c.sign,head.map((v,i)=>v-((i<2)===across?.02:0)));
 assert.ok(p.shell.ceiling(shifted)<3.38||shifted[0]<c.deckBox[0]||shifted[1]>c.deckBox[1]||shifted[2]<c.deckBox[2]);
});
