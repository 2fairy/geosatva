import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {buildFrame,jointConflict} from '../src/model.js';
import {layout,preset} from '../src/composition.js';
import {catalogue} from '../src/sheets.js';
import {add,dist} from '../src/geometry.js';

test('у проёма два яруса образуют один открытый стык по всем десяти сторонам основания',()=>{
 const {c}=makeDemo('lantern'), upper=layout(c)[1],m=buildFrame(c);
 const ring=upper.local.floor.map(p=>add(p,[upper.x,upper.y,upper.z]));
 assert.equal(ring.length,10);
 assert.equal(m.joints[0].roofSeat.sides,ring.length);
 assert.ok(!m.faces.some(f=>f.faceKey===upper.id+'/floor'));
 // One real rail per foot edge. Union tessellation cannot add framing to the opening.
 for(const [i,p] of ring.entries()){
  const q=ring[(i+1)%ring.length],near=(a,b)=>dist(a,b)<1e-6;
  const found=m.edges.filter(e=>near(e.a,p)&&near(e.b,q)||near(e.b,p)&&near(e.a,q));
  assert.equal(found.length,1);assert.deepEqual(found[0].owners.slice().sort(),[1,2])
 }
 const panels=catalogue(m).items.filter(p=>p.kind==='transition');
 assert.equal(panels.length,10);
 assert.ok(panels.every(p=>p.edges.length===4));
 const {invalid,clashes,noContact,unsupportedEnds}=m.rails.validation;
 assert.deepEqual([invalid,clashes,noContact,unsupportedEnds],[0,0,0,0])
});

test('выбранные вручную грани сохраняют приоритет над автоматической посадкой',()=>{
 const {c}=makeDemo('lantern');c.nodes[1].childFace=1;
 const m=buildFrame(c);assert.equal(m.parts[1].link.manual,true);
 assert.equal(m.joints[0].roofSeat,undefined);
 assert.ok(m.faces.some(f=>f.faceKey===m.parts[1].id+'/floor'))
});

test('при заглублении на 35 см обвязка поднимается к ряду вершин, высота верхней точки остаётся заданной',()=>{
 const {c}=makeDemo('lantern');c.nodes[1].depth=.35;
 const m=buildFrame(c),j=m.joints[0],p=m.parts[1],cutHeight=p.y+j.roofSeat.raised;
 assert.ok(j.roofSeat.raised>0);
 assert.ok(Math.abs(m.bounds[1][1]-(p.y+p.h))<1e-6);
 assert.ok(p.local.faces.some(f=>f.p.some(q=>Math.abs(p.y+q[1]-cutHeight)<1e-6)));
 assert.ok(!m.faces.some(f=>f.n[1]<-.99999));
 const v=m.rails.validation;assert.deepEqual([v.invalid,v.unsupportedEnds,v.clashes],[0,0,0]);
});

test('инспектор посадки не показывает ошибки независимых боковых стыков храма',()=>{
 const m=buildFrame(preset('temple',6,true));
 assert.ok(m.rails.validation.invalid>0);
 assert.equal(jointConflict(m.rails.rails,2,1),undefined);
 assert.ok(jointConflict(m.rails.rails,3,1));
});
