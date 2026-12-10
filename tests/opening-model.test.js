import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {timberStudy} from '../src/timber.js';
import {modelSKP} from '../src/model-skp.js';
import * as writer from 'openskp';
for(const system of ['hexa','zome','tria'])test('opening geometry and timber '+system,async()=>{
 const m=buildFrame({...makeDesign('satva'),system});
 const entry=buildEntry(deckPlan(m),{entry:'door',position:0,opening:'rect',canopy:true,vestibule:true},{},m.faces,{system});
 const out=withOpening(m,entry),s=timberStudy(out);
 assert.ok(out.area<m.area && out.area>0);
 assert.ok(s.mass<timberStudy(m).mass+s.entryMass);
 assert.ok(s.entryMass>0&&Number.isFinite(s.mass));
 assert.equal(withOpening(m,null),m);
 assert.ok(out.opening.changed.length);
 for(const r of out.rails.rails)for(const p of r.solid.pieces.flat(2))assert.ok(entry.userData.railCut.planes.some(f=>f(entry.userData.railCut.local(p))<1e-7));
 if(system==='hexa'){
 const bytes=await modelSKP(out,writer);
 assert.ok((bytes.byteLength??bytes.size)>10000);
 }
});
