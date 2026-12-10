import test from 'node:test';
import assert from 'node:assert/strict';
import {migrateComposition,makeDemo,newProject} from '../src/design-state.js';
import {makeDesign} from '../src/gallery.js';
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

test('fresh projects start at HD6 and keep legacy compact geometry readable',()=>{
 const {c,active}=newProject();
 assert.equal(c.system,'hexa');
 assert.equal(active,c.nodes[0].id);
 assert.equal(c.design,'hd6');
 const m=buildFrame(c);
 near(m.dim.w,7.023857);near(m.dim.l,7.071291);near(m.dim.h,4.472732);
 assert.ok(m.strictPanels.complete);
 assert.equal(m.faces.length,76);
 c.nodes[0].w=9;
 near(newProject().c.nodes[0].w,7.023857);
 const compact=makeDesign('home').nodes[0];
 assert.deepEqual([compact.w,compact.l,compact.h+makeDesign('home').skirtHeight],[6,6,3.2]);
});
