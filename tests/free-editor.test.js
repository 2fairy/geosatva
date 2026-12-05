import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,layout,exterior,append} from '../src/composition.js';
import {makeDemo} from '../src/design-state.js';
import {catalogue} from '../src/sheets.js';
import {buildFrame} from '../src/model.js';
import {dist} from '../src/geometry.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
test('separation leaves an empty gap, touching and overlapping preserve the requested positions',()=>{
 const c=preset('row',2,true);c.stock={compensate:true};
 const base=exterior(layout(preset('row',1,true))),lengths=base.parts[0].local.faces.flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
 for(const depth of [-6,-.2,0,1.3,4,6,9,13]){
  c.nodes[1].depth=depth;const m=buildFrame(c);near(m.parts[1].x,6-depth);
  const lens=m.parts[1].local.faces.flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);lens.forEach((v,i)=>near(v,lengths[i]));
  assert.equal(m.edges.length,m.rails.rails.length);assert.ok(m.volume>0);
  for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2);
  if(depth===-6){assert.equal(m.joints[0].kind,'open');near(m.volume,2*base.volume);assert.equal(m.faces.filter(f=>f.kind==='transition').length,0)}
  if(depth===0){near(m.volume,2*base.volume);assert.equal(m.joints[0].kind,'touch')}
  if(depth===4){assert.equal(m.joints[0].kind,'overlap');near(m.dim.w,8);assert.ok(m.volume<2*base.volume);assert.ok(m.joints[0].sideBlend||m.faces.some(f=>f.kind==='cut'))}
 }
});
test('three-dome demo shares the visible panels and rails with the export catalogue',()=>{
 const {c}=makeDemo('blend');c.stock={compensate:true};const m=buildFrame(c),items=catalogue(m).items;
 assert.deepEqual(m.joints.map(j=>j.kind),['overlap','open']);
 assert.equal(items.length,new Set(m.faces.map(f=>f.faceKey)).size);
 for(const f of ['hex','pent','half'])assert.ok(items.some(p=>p.kind===f));
 const v=m.rails.validation;assert.equal(v.invalid+v.clashes+v.noContact,0);
});
test('adding from a selected dome and selecting an arbitrary pair of upper panels preserves positions',()=>{
 const c=preset('row',2,true),n=append(c,'left',1);assert.equal(n.parent,1);
 n.parent=2;n.depth=-2;const before=layout(c),p=before[1];
 n.parentFace=p.local.faces.findIndex(f=>f.kind==='hex');n.childFace=before[2].local.faces.findIndex(f=>f.kind==='pent');
 const after=layout(c);near(after[2].x,before[2].x);near(after[2].z,before[2].z);assert.equal(after[2].link.manual,true);
 const m=exterior(after);assert.equal(m.joints.at(-1).kind,'open');assert.ok(!m.faces.some(f=>f.kind==='transition'&&f.id===n.id));
});
