import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {layout} from '../src/composition.js';
import {directDock} from '../src/direct-dock.js';
import {railProblem} from '../src/joint-focus.js';
const key=p=>p.map(x=>Math.round(x/1e-6)).join('/');
function count(m,id,parent){
 const rs=m.rails.rails,ends=new Set(rs.filter(r=>r.owners.includes(id)&&r.owners.includes(parent)).flatMap(r=>[key(r.a),key(r.b)]));
 return rs.filter(r=>(ends.has(key(r.a))||ends.has(key(r.b)))&&railProblem(r)).length
}
test('an angled branch prefers a better finished seam over the first walkable depth and keeps the neighbouring dome',()=>{
 const {c}=makeDemo('branch'),snapshot=JSON.stringify(c),before=layout(c);
 const old=structuredClone(c);old.nodes[2].depth=2.1;const first=buildFrame(old);
 assert.ok(first.joints.find(j=>j.a===3).passageClearance.ok,'old first trial has sufficient headroom');
 const fit=directDock(c,3);assert.equal(JSON.stringify(c),snapshot);
 assert.ok(fit.clearance.ok&&fit.clearance.height>=2.2);assert.equal(fit.clearance.width,.8);
 assert.ok(fit.quality.issues<count(first,3,1)||fit.quality.clean);
 assert.ok(fit.neighbours.find(j=>j.a===2&&j.b===1).quality.issues<=count(first,2,1));
 assert.ok(fit.scene.issues<=first.rails.rails.filter(railProblem).length);
 assert.equal(fit.status,fit.quality.clean?'ready':'review');
 c.nodes[2].depth=fit.depth;const after=layout(c);
 for(const id of [1,2])assert.deepEqual([after[id-1].x,after[id-1].y,after[id-1].z],[before[id-1].x,before[id-1].y,before[id-1].z]);
 assert.equal(after[2].bearing,-75);assert.equal(after[2].offset,.15);
});
test('a sound seam and a low dome have distinct statuses; low headroom never passes as ready',()=>{
 const {c}=makeDemo('side');Object.assign(c.nodes[1],{depth:-2,offset:.25});
 const good=directDock(c,2);assert.equal(good.status,'ready');assert.equal(good.quality.issues,0);assert.ok(good.clearance.ok);
 for(const p of c.nodes)p.h=1.8;
 const low=directDock(c,2);assert.equal(low.status,'low');assert.equal(low.clearance.ok,false);assert.ok(low.clearance.height<2.2);
});
test('the strict button validates the same finished panels and full-width passage as the editor',()=>{
 const {c}=makeDemo('side');c.strictPanels=true;c.nodes[1].depth=5.75;
 const fit=directDock(c,2);assert.ok(fit);assert.equal(fit.status,'ready');
 c.nodes[1].depth=fit.depth;const m=buildFrame(c),j=m.joints.find(j=>j.a===2);
 assert.ok(m.strictPanels.complete&&!j.incomplete);assert.deepEqual(fit.clearance,j.passageClearance)
});
