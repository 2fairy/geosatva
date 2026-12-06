import {cellSteps,orderedSteps} from '../src/cell-steps.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {modularShell} from '../src/modular-shell.js';
import {strictSingleShell} from '../src/strict-single.js';
import {dist,mag,cross,sub,dot} from '../src/geometry.js';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';

const area=p=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
const span=p=>Math.max(...p.flatMap(x=>p.map(y=>dist(x,y))));
const hex=modularShell(6,6,3.2,1).faces.filter(f=>f.kind==='hex');
function check(faces){
 for(const {p,n} of faces){
  assert.ok([5,6].includes(p.length));
  assert.ok(p.every(q=>Math.abs(dot(sub(q,p[0]),n))<1e-7));
  for(const measure of [area,span])assert.ok(measure(p)<=Math.max(...hex.map(f=>measure(f.p)))+1e-8,measure.name+' '+measure(p))
 }
}
test('reference limits apply after extension and crown fitting',()=>{
 for(const extendMiddle of [false,true]){
  let count=0;
  for(const d of [[6,6,3.2],[8,6,3.2],[12.2,5.75,3.2],[18,6,3.2]]){
   const s=strictSingleShell(...d,{extendMiddle,shedCrown:true});
   check(s.faces);assert.ok(s.faces.length>count);count=s.faces.length
  }
 }
 check(strictSingleShell(40,40,9.6).faces);
 check(strictSingleShell(12,12,6.4,{preferredTemplate:'2/1'}).faces)
});
test('oblique shifted pair closes within the reference limits',()=>{
 const {c}=makeDemo('side');c.strictPanels=true;c.stock={width:95,depth:45};
 Object.assign(c.nodes[1],{bearing:60,depth:1.05,shiftX:1,shiftZ:.1});
 const m=buildFrame(c),v=m.rails.validation;
 assert.equal(m.strictPanels.openEdges,0);assert.ok(m.strictPanels.complete);
 assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds,m.drainage.counts.basins],[0,0,0,0,0]);
 assert.ok(m.strictPanels.unified[0].boundsChange.every(x=>x<1e-6));
 assert.equal(m.faces.filter(f=>f.kind==='half').length,20);
 check(m.faces)
});

test('composition area limit affects all families, survives cache reuse and resets',()=>{
 const {c}=makeDemo(null);c.strictPanels=true;
 const base=buildFrame(c);
 assert.equal(base.faces.length,26);
 for(const maxCellArea of [1.5,.5,6,undefined]){
  c.maxCellArea=maxCellArea;
  const m=buildFrame(c);
  assert.ok(m.faces.every(f=>area(f.p)<=(maxCellArea??3.12)+1e-8));
  assert.deepEqual([...new Set(m.faces.map(f=>f.kind))].sort(),['half','hex','pent']);
  assert.ok(m.strictPanels.complete);
  if(!maxCellArea||maxCellArea===6)assert.equal(m.faces.length,26);
  else assert.ok(m.faces.length>26)
 }
});

test('12 × 5 × 5 capsule can use a coarser middle grid when the area limit is raised',()=>{
 for(const [w,l] of [[12,5],[5,12]]){
  const s=strictSingleShell(w,l,5,{extendMiddle:true,shedCrown:true,maxCellArea:6});
  assert.ok(s.faces.length<91);
  assert.ok(s.meshInfo.panelSizes.meanArea>1.41);
  assert.ok(s.meshInfo.panelSizes.within);
  const points=s.faces.flatMap(f=>f.p);
  for(const [i,d] of [w,5,l].entries()){
   const a=points.map(p=>p[i]);
   assert.ok(Math.abs(Math.max(...a)-Math.min(...a)-d)<1e-7);
  }
 }
});

test('every larger size stop reduces the cell count and increases the measured average',()=>{
 const options=cellSteps({w:12,l:5,h:5,extendMiddle:true,shedCrown:true});
 const steps=orderedSteps(options,options.find(o=>o.limit===6));
 assert.ok(steps.length>=5);
 assert.equal(steps.at(-1).count,61);
 assert.equal(steps.at(-2).count,91);
 for(let i=1;i<steps.length;i++){
  assert.ok(steps[i].count<steps[i-1].count);
  assert.ok(steps[i].mean>steps[i-1].mean);
 }
});
