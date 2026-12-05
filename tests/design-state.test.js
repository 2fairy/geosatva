import test from 'node:test';
import assert from 'node:assert/strict';
import {migrateComposition,makeDemo} from '../src/design-state.js';
import {layout,exterior} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
test('old saves keep physical dimensions and individual depths without a second rescale',()=>{
 const prev={type:'row',join:1,nodes:[{id:1,parent:0,w:4,l:6,h:2,bays:3,size:2,growth:'scale'},
 {id:2,parent:1,dir:'right',w:6,l:6,h:3.2},{id:3,parent:2,dir:'right',w:6,l:6,h:3.2,depth:.5}]};
 const cur=migrateComposition(prev);
 near(cur.nodes[0].l,23.2);near(cur.nodes[0].w,8);near(cur.nodes[0].h,4);
 assert.deepEqual(cur.nodes.map(n=>n.depth),[undefined,1,.5]);assert.deepEqual(migrateComposition(cur),cur);
 assert.ok(!('size' in cur.nodes[0])&&!('bays' in cur.nodes[0]));assert.equal(prev.nodes[0].size,2)
});
test('physical controls change repeat count, measured extents and actual frame',()=>{
 const {c}=makeDemo(null);
 c.nodes[0].w=8;const m=buildFrame(c);
 near(m.dim.w,8);near(m.dim.l,6);near(m.dim.h,3.2);assert.equal(m.faces.length,46);
 assert.equal(m.edges.length,m.rails.rails.length);
 const triple=exterior(layout(makeDemo('triple').c));near(triple.dim.w,18);near(triple.dim.h,9.6)
});
