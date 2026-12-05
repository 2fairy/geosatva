import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {classifyPanels} from '../src/strict-panels.js';
import {catalogue} from '../src/sheets.js';
function check(name,preview=false){
 const {c}=makeDemo(name);c.strictPanels=true;const m=buildFrame(c,{preview});
 const checks=classifyPanels(m);assert.ok(checks.size>0);
 assert.equal(m.strictPanels.count,checks.size);assert.equal(catalogue(m).items.length,checks.size);
 for(const [k,v] of checks){assert.ok(v.allowed,k);assert.ok(v.corners===5||v.corners===6||v.corners===4&&v.family==='half',k)}
 assert.equal(m.faces.length,checks.size);
 for(const f of m.faces)assert.equal(f.p.length,checks.get(f.faceKey).corners);
 assert.equal(m.edges.length,m.rails.rails.length);
 for(const e of m.edges)assert.ok(e.signature.split(',').every(k=>checks.has(k)));
 return m
}
test('the editor, physical rails and PDF share only admissible panels even during slider preview',()=>{
 for(const scene of [null,'low','mixed','close','branch'])check(scene,true)
});
test('a separated third dome is retained and a strict joined frame is closed',()=>{
 const m=check('branch');assert.ok(m.strictPanels.complete);assert.ok(m.strictPanels.unified.length);
 assert.ok(m.parts.find(p=>p.id===3).template.hex);assert.equal(m.joints.find(j=>j.a===3).kind,'open');
 assert.equal(m.rails.validation.clashes+m.rails.validation.invalid,0);assert.ok(m.volume>0);
});
test('an unfinished layout withholds passage, enclosed volume and runoff',()=>{
 const m=check('mixed',true);assert.ok(!m.strictPanels.complete&&m.strictPanels.missingArea>0);
 assert.equal(m.volume,null);assert.equal(m.drainage,null);
 assert.ok(m.joints.some(j=>j.incomplete));assert.ok(m.joints.filter(j=>j.incomplete).every(j=>!j.passageClearance))
});

test('an upper dome on a compatible crown shares five real edges without a plug panel',()=>{
 const m=check('seat');assert.ok(m.strictPanels.complete);assert.equal(m.seams,5);
 assert.equal(m.strictPanels.unified[0].kind,'strict-roof');
 assert.equal(m.faces.filter(f=>f.id===2).length,11);
 assert.equal(m.rails.validation.invalid+m.rails.validation.clashes,0)
});
