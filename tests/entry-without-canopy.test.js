import test from 'node:test';
import assert from 'node:assert/strict';
import {collection,catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {frameAudit} from '../src/frame-audit.js';

for(const system of ['hexa','tria','zome']){
 for(const [id] of collection(system)){
  test(id+' entrance timber without canopy',()=>{
   const config=catalogDesign(id,system),model=buildFrame(config);
   for(const vestibule of [false,true]){
    const settings={...config.accessories,entry:'door',canopy:false,position:0,vestibule};
    const entrance=buildEntry(deckPlan(model),settings,{},model.faces,model);
    assert.ok(entrance?.userData.portal);
    const audit=frameAudit(withOpening(model,entrance));
    assert.deepEqual(audit.rows.filter(row=>row.clashes.length).map(row=>row.mark),[],id+' vestibule='+vestibule);
   }
  });
 }
}
