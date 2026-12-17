import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';

const model=buildFrame(catalogDesign('hd7'));
const project={purpose:'garden',mix:['tea'],windows:'wide',places:4};
test('real roof hexagons cover the hanging garden and preserve manual and reserved panels',()=>{
 const full=spaceStudy(model,project);
 const g=full.best.gantry;
 assert.ok(g&&g.daylight?.fraction>.7,'expected planted trays below genuine glazing');
 assert.ok(g.daylight.fraction<=1);
 assert.ok(g.daylight.keys.length>=4);
 for(const id of g.daylight.keys){
  assert.ok(full.windows.cells.has(id));
  const f=model.faces.find(q=>q.faceKey===id);
  assert.ok(f.p.length===6&&f.kind==='hex'&&!f.trimmed&&!f.skirt);
 }
 const [heat,supply]=g.daylight.keys;
 const limited=spaceStudy(model,{...project,heat,supply});
 assert.ok(!limited.windows.cells.has(heat)&&!limited.windows.cells.has(supply));
 const manual=spaceStudy(model,project,{manual:true,glass:new Set([heat])});
 assert.deepEqual([...manual.windows.cells],[heat]);
 assert.ok(manual.best.gantry.daylight.fraction<g.daylight.fraction);
 const film=spaceStudy(model,{...project,cover:'film'});
 assert.equal(film.windows.cells.size,0);
 assert.equal(film.best.gantry?.daylight,undefined);
});
