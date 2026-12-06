import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {rebuild} from '../src/rebuild.js';
import {buildFrame} from '../src/model.js';
for(const name of ['mixed','close','low-crown'])test('rebuild a closed frame '+name,()=>{
 const c=makeDemo(name==='low-crown'?'mixed':name).c;c.strictPanels=true;
 if(name==='low-crown'){c.nodes[0].h=3.2;c.nodes[1].depth=1;c.nodes[1].h=1.45;c.nodes[2].h=2.5}
 const old=structuredClone(c),m=buildFrame(c,{preview:true}),next=rebuild(c);
 assert.deepEqual(c,old);assert.ok(next);
 const out=buildFrame(next);assert.ok(out.strictPanels.complete);
 assert.equal(out.rails.validation.invalid+out.rails.validation.clashes,0);
 for(const k of ['w','l','h'])assert.ok(Math.abs(m.dim[k]-out.dim[k])<1e-6,k);
 if(name==='mixed')assert.equal(out.seams,5)
});

import {scene} from '../src/ten-scenes.js';
import {layout} from '../src/composition.js';
import {roofGroups} from '../src/rebuild.js';
import {footprintChange} from '../src/footprint-change.js';
for(const i of [7,8])test('separate buildings stay separate, case '+(i+1),()=>{
 const c=scene(i),next=rebuild(c);
 assert.equal(roofGroups(layout(c)).length,2);
 assert.equal(roofGroups(layout(next)).length,2);
 const m=buildFrame(next);
 assert.ok(m.strictPanels.complete);
 assert.equal(m.rails.validation.clashes+m.rails.validation.invalid+m.rails.validation.noContact,0);
 assert.equal(footprintChange(c,c).lost,0);
});

import {seatTower} from '../src/rebuild.js';
test('tower over elongated 3.65 × 5.4 base retains original lower shell and summit',()=>{
 const {c}=makeDemo('tower');c.strictPanels=true;
 const original=structuredClone(c),before=buildFrame(c);
 // The starting mesh density depends on the cell limits.
 assert.ok(before.strictPanels.openEdges>0);
 const next=seatTower(c);assert.ok(next);assert.deepEqual(c,original);
 const m=buildFrame(next);assert.deepEqual(m.parts[0].local.faces,before.parts[0].local.faces);
 assert.equal(m.seams,5);assert.ok(m.strictPanels.complete);
 assert.equal(m.strictPanels.openEdges,0);
 assert.ok(Math.abs(m.dim.h-5.25)<1e-6);
 assert.ok(m.rails.effectiveDepth>45);
});

import {autoTower} from '../src/rebuild.js';
import {append,preset} from '../src/composition.js';
test('top addition centres automatically and keeps the seat while changing height',()=>{
 const c=preset('row',1,true);c.strictPanels=c.shedCrown=true;
 append(c,'top',1);
 const fit=autoTower(c),n=fit.nodes[1];
 assert.ok(n.fitSeat);assert.equal(n.offset,0);assert.equal(n.bearing,0);
 const a=buildFrame(fit);assert.equal(a.seams,5);
 n.h-=.05;
 const b=buildFrame(autoTower(fit));assert.equal(b.seams,5);
 assert.ok(Math.abs(a.dim.h-b.dim.h-.05)<1e-6);
 assert.equal(a.parts[1].y,b.parts[1].y);
 fit.nodes[0].w=6.2;
 const changed=autoTower(fit);assert.notEqual(changed.nodes[1].w,n.w);
 assert.ok(buildFrame(changed).strictPanels.complete);
 const side=preset('row',2,true);assert.equal(autoTower(side),side);
});
