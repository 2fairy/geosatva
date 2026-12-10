import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry,nearestEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
const standard={entry:'door',opening:'rect',canopy:true,position:0};
function fixture(id,system,skirtHeight){
 // Exercise the original tight, uncompensated footprints for regression cases.
 const c=id==='vaulted'?makeDesign(id,system):{...makeDesign(id,'hexa'),system};
 if(skirtHeight!=null)c.skirtHeight=skirtHeight;
 const m=buildFrame(c),plans=deckPlan(m,0);
 const build=options=>buildEntry(plans,{...standard,...options},{},m.faces,m);
 const nearest=options=>nearestEntry(plans,{...standard,...options},m.faces,m);
 return {build,nearest,m};
}
function verifyRoof(entry,w,run){
 const {roof,seat,projection,dimensions}=entry.userData;
 assert.ok(roof?.panels.length>=3);
 assert.ok(roof.panels.every(p=>Number.isFinite(p.area)&&p.area>0));
 const points=roof.panels.flatMap(p=>p.triangles.flatMap(t=>t.points));
 const nose=Math.max(...points.map(p=>p[2])),xs=points.filter(p=>Math.abs(p[2]-nose)<1e-6).map(p=>p[0]);
 close(Math.max(...xs)-Math.min(...xs),w??dimensions.canopyWidth);
 close(nose-seat,run??projection);
 close(dimensions.projection,nose-seat);
 return xs;
}
for(const system of ['hexa','tria','zome'])test('vaulted '+system+' rebuilds the roof, portal and schedule after each edit',()=>{
 const {build,m}=fixture('vaulted',system);
 const original=build();
 verifyRoof(original);
 const revised=build({openingWidth:1.15,openingHeight:2.31,canopyWidth:1.36,canopyRun:.648});
 const xs=verifyRoof(revised,1.36,.648);
 const o=withOpening(m,revised).opening;
 close(o.dimensions.width,1.15);
 close(o.dimensions.height,2.31);
 if(system==='hexa'){
  assert.equal(o.panels.canopy.length,5);
  const pts=o.fillings.filter(f=>f.name.startsWith('Коробка')).flatMap(f=>f.surfaces.flat()).map(o.cut.local);
  assert.ok(pts.every(p=>p[0]>=Math.min(...xs)&&p[0]<=Math.max(...xs)));
 }
 const moved=build({position:25,opening:'facet',vestibule:true,porchDepth:.9,leaf:'round'});
 verifyRoof(moved);assert.equal(moved.userData.reference,false);
 close(moved.userData.dimensions.height,2.36);close(moved.userData.seat,.9);
 const bare=withOpening(m,build({canopy:false,leaf:'open'})).opening;
 assert.equal(bare.panels.canopy.length,0);assert.equal(bare.projection,undefined);
 assert.ok(!bare.fillings.some(p=>p.name.startsWith('Дверь')));
 const current=build();verifyRoof(current);
 assert.deepEqual(current.userData.dimensions,original.userData.dimensions);
});
test('a steep ZOME uses the measured depth of the near facade',()=>{
 for(const [id,position,opening] of [['home',0,'facet'],['hall',20,'rect'],['arena',5,'facet']]){
  const {build}=fixture(id,'zome'),entry=build({position,opening});
  assert.ok(entry?.userData.cut.depthRange[0]<-1.85,id);
  verifyRoof(entry);
 }
});
test('fallback searches both sides of the active perimeter and preserves explicit dimensions',()=>{
 const {build,nearest}=fixture('pod','zome');
 const bad={position:16};
 assert.ok(!build(bad));
 const position=nearest(bad);
 assert.ok(position!=null&&position!==15);
 verifyRoof(build({position}));
 assert.equal(nearest({position}),position);
 assert.equal(nearest({...bad,canopyWidth:1}),null);
});
test('TRIA roof can lower its ridge to stay on the narrow end of a pod',()=>{
 const {build}=fixture('pod','tria');
 for(const position of [20,30,70,80])verifyRoof(build({position}));
});
