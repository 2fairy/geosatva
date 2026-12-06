import test from 'node:test';
import assert from 'node:assert/strict';
import {panelSizes} from '../src/modular-shell.js';
import {preset} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {autoTower,rebuild} from '../src/rebuild.js';
import {classifyPanels} from '../src/strict-panels.js';

for(const type of ['temple','court'])test(type+' keeps independent crowns and closed, supported seams',()=>{
 const c={...preset(type,undefined,true),strictPanels:true,stock:{width:95,depth:45}};
 const before=structuredClone(c),fit=autoTower(c);
 assert.deepEqual(c,before);
 for(const depth of [0,.5,1,2,3]){
  for(const n of fit.nodes)if(n.parent&&n.dir!=='top')n.depth=depth;
  const m=buildFrame(fit),v=m.rails.validation;
  assert.deepEqual(m.parts.map(p=>p.id),before.nodes.map(n=>n.id));
  assert.ok(m.strictPanels.complete,JSON.stringify(m.strictPanels));
  assert.deepEqual([m.strictPanels.openEdges,v.invalid,v.clashes,v.noContact,v.unsupportedEnds,m.drainage.counts.problemFaces],[0,0,0,0,0,0]);
  assert.ok([...classifyPanels(m).values()].every(f=>f.allowed));
  assert.ok(panelSizes(m.faces).within);
  const points=m.faces.flatMap(f=>f.p),mirror=type==='temple'?0:6-depth;
  const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
  const vertices=new Set(points.map(key));
  for(const [x,y,z] of points)assert.ok(vertices.has(key([mirror-x,y,z])));
  for(const p of m.parts)assert.ok(m.faces.some(f=>f.id===p.id));
  for(const j of m.joints)assert.ok(m.edges.some(e=>e.owners.includes(j.a)&&e.owners.includes(j.b)));
  if(type==='temple'){
   assert.equal(m.edges.filter(e=>e.owners.includes(2)&&e.owners.includes(1)).length,5);
   assert.ok(Math.abs(m.dim.h-7.15)<1e-6)
  }
 }
 assert.deepEqual(rebuild(before)?.nodes.map(n=>n.id),before.nodes.map(n=>n.id))
});

test('custom identifiers survive fitting, detached and manually shifted wings are left alone',()=>{
 const c={...preset('temple',6,true),strictPanels:true,shedCrown:true};
 for(const n of c.nodes){n.id+=10;if(n.parent)n.parent+=10}
 c.serial+=10;
 const fit=autoTower(c),m=buildFrame(fit);
 assert.deepEqual(m.parts.map(p=>p.id),[11,12,13,14,15,16]);
 assert.ok(m.strictPanels.complete);
 assert.equal(autoTower(fit),fit);
 for(const change of [{shiftZ:.2},{depth:-1},{parentFace:0},{bearing:52}]){
  const moved=structuredClone(c);Object.assign(moved.nodes[2],change);
  assert.equal(autoTower(moved),moved)
 }
});
