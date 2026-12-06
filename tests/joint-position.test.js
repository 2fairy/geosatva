import test from 'node:test';
import assert from 'node:assert/strict';
import {preset} from '../src/composition.js';
import {lateral,spacing,setSpacing,preservesJoints} from '../src/joint-position.js';
for(const type of ['row','court','temple'])test(type+' preserves fine adjustments and tower',()=>{
 const c=preset(type,5,true);
 lateral(c)[0].depth=.6;
 const old=structuredClone(c);
 setSpacing(c,spacing(c)+.25);
 for(const [i,n] of c.nodes.entries()){
   if(!n.parent||n.dir==='top')assert.deepEqual(n,old.nodes[i]);
   else assert.equal(n.depth,(old.nodes[i].depth??0)-.25);
 }
});
test('protect closed joints while allowing recovery in stages',()=>{
 const frame=(complete,...kinds)=>({strictPanels:{complete},joints:kinds.map((kind,i)=>({a:i+2,b:1,kind}))});
 const broken=frame(false,'joined','open');
 assert.ok(preservesJoints(broken,frame(false,'joined','open')));
 assert.ok(preservesJoints(broken,frame(true,'joined','joined')));
 assert.ok(!preservesJoints(broken,frame(true,'open','joined')));
 assert.ok(!preservesJoints(frame(true,'joined'),frame(false,'joined')));
 assert.ok(!preservesJoints(broken,frame(true)));
});
