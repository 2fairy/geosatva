import test from 'node:test';
import assert from 'node:assert/strict';
import {strictSingleShell,strictSinglePanel} from '../src/strict-single.js';
import {adaptiveShell} from '../src/modular-shell.js';
import {extendedShell} from '../src/extended-shell.js';
import {applyCrownSlope} from '../src/crown-slope.js';
import {sub,dot} from '../src/geometry.js';
const native=(...d)=>applyCrownSlope(adaptiveShell(...d),5);
test('single-dome shapes contain genuine turns and keep exact bounds with an extended middle',()=>{
 for(const d of [[12.2,5.75,3.2],[5.75,12.2,3.2],[6,6,3.2],[8,6,3.2],[12,6,3.2],[9.95,7.2,2.25],[8.15,10.05,4.1]])for(const extendMiddle of [false,true]){
  const opts={extendMiddle,shedCrown:true,stock:{width:95,depth:45}},s=strictSingleShell(...d,opts);
  assert.ok(s.faces.every(f=>strictSinglePanel(f)));
  const all=s.faces.flatMap(f=>f.p);
  for(const [k,target] of [d[0],d[2],d[1]].entries())assert.ok(Math.abs(Math.max(...all.map(p=>p[k]))-Math.min(...all.map(p=>p[k]))-target)<1e-8);
  assert.ok(s.faces.every(f=>f.p.every(p=>Math.abs(dot(f.n,sub(p,f.p[0])))<1e-7)));
  if(extendMiddle&&d[0]!==d[1]){
   const before=extendedShell(...d,undefined,true,opts.stock);
   assert.ok(before.faces.some(f=>!strictSinglePanel(f)));
   assert.equal(s.strictLayout.actual,'extended');assert.ok(!s.strictLayout.fallback);
   assert.ok(s.faces.some(f=>f.middle));
   assert.ok(s.faces.length>native(...d).faces.length);
  }else assert.equal(s.strictLayout.fallback,false)
 }
});
test('native bottom pentagons and true cut trapezoids are allowed, triangles, rectangles and counterfeit corners are rejected',()=>{
 const s=strictSingleShell(6,6,3.2);
 const halves=s.faces.filter(f=>f.kind==='half');assert.equal(halves.length,10);
 assert.ok(halves.every(f=>strictSinglePanel(f)==='half'&&f.p.length===5));
 const panel=(xz,kind='half')=>({kind,n:[0,0,1],p:xz.map(([x,y])=>[x,y,0])});
 for(const p of [[[0,0],[1,0],[.5,1]],[[0,0],[1,0],[1,1],[0,1]],[[0,0],[.5,0],[1,0],[1,1],[0,1]]]){
  assert.equal(strictSinglePanel(panel(p)),null);
 }
 const half=panel([[-1,0],[1,0],[.6,1],[-.6,1]]);
 assert.equal(strictSinglePanel(half),'half');assert.equal(strictSinglePanel({...half,kind:'transition'}),null);
 assert.equal(strictSinglePanel({...half,middle:true}),null);
});

import {buildFrame} from '../src/model.js';
import {makeDemo} from '../src/design-state.js';
test('12.2 × 5.75 keeps a connected middle after crown slope in either direction',()=>{
 for(const [w,l] of [[12.2,5.75],[5.75,12.2]])for(const h of [2.5,3.2,3.25]){
  const {c}=makeDemo('long');c.strictPanels=true;c.stock={width:95,depth:45};
  Object.assign(c.nodes[0],{w,l,h});
  const m=buildFrame(c),v=m.rails.validation;
  assert.ok(m.parts[0].local.extension?.middleFaces>0);
  assert.ok(m.strictPanels.complete);
  assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds],[0,0,0,0]);
 }
});
