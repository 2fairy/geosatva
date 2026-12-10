import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {append,resizeCount,addWings} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {classifyPanels} from '../src/strict-panels.js';
import {deckPlan} from '../src/deck.js';
import {projectFile,readProject} from '../src/project-file.js';
import {catalogue} from '../src/sheets.js';
import {cellSteps} from '../src/cell-steps.js';
import {panelSizes} from '../src/modular-shell.js';

function assembled(m){
 assert.ok(m.strictPanels.complete&&m.seams>0);
 assert.equal(m.rails.validation.invalid,0);
 assert.equal(m.rails.validation.clashes,0);
 assert.equal(m.rails.rails.length,m.edges.length);
 assert.equal(deckPlan(m).length,1);
 assert.equal(catalogue(m).items.length,m.faces.length);
 assert.ok([...classifyPanels(m).values()].every(p=>p.allowed));
 assert.ok(m.footprint>0&&m.volume>0);
 for(const e of m.edges){
  const directions=Object.values(e.faceDirections);
  if(Math.max(e.a[1],e.b[1])<1e-6)assert.equal(directions.length,1);
  else assert.deepEqual(directions,[directions[0],-directions[0]]);
 }
}
for(const system of ['tria','zome']){
 test(system+' keeps the two 6.8 m domes at -2.4 m and restores the active dome',()=>{
  const c=makeDesign('satva',system);
  // The volume-compensated gallery presets no longer measure 6.8 m.
  Object.assign(c.nodes[0],{w:6.8,l:6.8,h:4.3});
  append(c,'right',1).depth=2.4;
  const {c:loaded,active}=readProject(projectFile({c,active:2}));
  assert.equal(active,2);
  assert.equal(loaded.system,system);
  const m=buildFrame(loaded);
  assembled(m);
  assert.ok(Math.abs(m.dim.w-11.2)<1e-6);
  assert.equal(m.parts[1].depth,2.4);
  assert.ok(panelSizes(m.faces,loaded.maxCellArea).within);
 });
 test(system+' gallery joints, added wings, row and crown form closed shells',()=>{
  for(const id of ['twins','duet','wings','row','top','sides']){
   const c=makeDesign(['row','top','sides'].includes(id)?'satva':id,system);
   if(id==='row')resizeCount(c,4);
   if(id==='top')append(c,'top',1);
   if(id==='sides')addWings(c,1);
   const m=buildFrame(c);
   assembled(m);
   assert.equal(m.parts.length,c.nodes.length);
   if(id!=='top')assert.ok(m.joints.every(j=>j.passageClearance.ok),id);
  }
 });
 test(system+' grid sizes and middle extension use the selected mesh',()=>{
  const c=makeDesign('satva',system);
  Object.assign(c.nodes[0],{w:6.8,l:7.8,h:4.3,systemMiddle:true});
  const m=buildFrame(c);
  assert.equal(m.rails.validation.invalid,0);
  assert.ok(m.parts[0].local.extension.bays>0);
  assert.ok(Math.abs(m.dim.l-7.8)<1e-6);
  const steps=cellSteps({...c.nodes[0],system,extendMiddle:true,skirtHeight:c.skirtHeight});
  assert.ok(steps.length>1&&steps.some(s=>s.count===m.faces.length));
 });
}

for(const system of ['tria','zome']){
 test(system+' twins use a repeatable, draining connector at 4.60 m overlap',()=>{
  const config=makeDesign('twins',system);
  config.nodes[1].depth=4.6;
  const m=buildFrame(config);
  assembled(m);
  assert.ok(Math.abs(m.dim.w-11)<1e-6);
  assert.ok(m.joints[0].passageClearance.height>=2.1);
  assert.equal(m.rails.validation.noContact,0);
  assert.equal(m.rails.validation.unsupportedEnds,0);
  assert.equal(m.drainage.counts.problemFaces,0);
  assert.ok(panelSizes(m.faces,config.maxCellArea).within);
  const bay=m.faces.filter(f=>f.faceKey.includes('/neck/'));
  assert.ok(bay.length>2);
  assert.ok(bay.every(f=>f.p.length===4));
  const lengths=m.edges.map(e=>Math.hypot(...e.a.map((x,i)=>x-e.b[i])));
  assert.ok(Math.min(...lengths)>.19);
  const triangles=m.faces.filter(f=>f.faceKey.includes('/cheek/'));
  assert.ok(triangles.length&&triangles.every(f=>f.p.length===3));
  const transverse=bay.map(f=>{
   const xs=f.p.map(p=>p[0]);
   return (Math.max(...xs)-Math.min(...xs)).toFixed(6);
  });
  assert.ok(+transverse[0]>.19);
  assert.equal(new Set(transverse).size,1);
  for(const {p,n} of bay){
   const lengths=p.map((q,i)=>Math.hypot(...q.map((v,k)=>v-p[(i+1)%4][k])));
   assert.ok(Math.max(...lengths)-Math.min(...lengths)<1e-6);
   const y=p.map(q=>q[1]).sort((a,b)=>a-b);
   assert.ok(y[0]<y[1]&&Math.abs(y[1]-y[2])<1e-6&&y[2]<y[3]);
   for(const q of p)assert.ok(Math.abs(q.reduce((s,v,k)=>s+(v-p[0][k])*n[k],0))<1e-6,'flat panel');
  }
 });
}
