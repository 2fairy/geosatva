import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
test('ground domes remain separate for actual gaps and direct joins report measured headroom',()=>{
 for(const depth of [-6,-.05,4]){
  const {c}=makeDemo('side');c.nodes[1].depth=depth;
  const m=buildFrame(c),j=m.joints[0];
  if(depth<0){
   assert.equal(j.kind,'open');assert.equal(m.transitions.total.other+m.transitions.total.pent+m.transitions.total.hex,0);assert.equal(m.seams,0)
  }else{
   assert.equal(j.kind,'overlap');assert.ok(j.passageClearance.ok);assert.ok(j.passageClearance.height>=2.2);assert.ok(Math.abs(m.dim.w-8)<1e-7)
  }
 }
});
test('a flattened home does not imply a walkable centreline',()=>{
 const {c}=makeDemo('side');for(const n of c.nodes)n.h=1.8;
 const j=buildFrame(c).joints[0];assert.equal(j.passageClearance.ok,false);assert.ok(!(j.passageClearance.height>=2.2))
});
test('a direct dock finds headroom without changing size, bearing or lateral offset',async()=>{
 const {directDock}=await import('../src/direct-dock.js'),{c}=makeDemo('side');
 c.nodes[1].depth=-2;c.nodes[1].offset=.25;
 const before=JSON.stringify(c),r=directDock(c,2);assert.ok(r?.clearance.ok);assert.equal(JSON.stringify(c),before)
});
test('the 8 × 6 m comparison and the direct joint expose no eight-sided catalogue panel',async()=>{
 const {catalogue}=await import('../src/sheets.js'),{cross,sub,mag}=await import('../src/geometry.js');
 for(const demo of ['rounded','extend','side']){
  const {c}=makeDemo(demo),m=buildFrame(c),items=catalogue(m).items;
  for(const p of items){
   const corners=p.edges.filter(e=>e.angle!=null&&Math.abs(180-e.angle)>1e-4);
   assert.ok(corners.length>=3&&corners.length<=6,demo+' count '+corners.length);
   const area=p.fragments.reduce((a,f)=>a+f.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,f[0]),sub(f[i+2],f[0])))/2,0),0);
   assert.ok(area<(demo==='rounded'?2.46:4),demo+' area '+area)
  }
 }
});
