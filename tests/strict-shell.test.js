import test from 'node:test';
import assert from 'node:assert/strict';
import {planStrictShell} from '../src/strict-shell.js';
import {makeDemo} from '../src/design-state.js';
import {layout,contours} from '../src/composition.js';
import {sourceBody} from '../src/free-exterior.js';
import {sub,cross,dot,mag} from '../src/geometry.js';

const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
test('strict shell has exact bounds, paired real edges and strictly convex planar pentagons and hexagons',()=>{
 const {c}=makeDemo('side');const ps=layout(c),shell=planStrictShell(ps,ps.map(sourceBody),contours);
 assert.ok(shell);assert.ok(shell.info.boundsChange.every(d=>d<1e-6));
 const count=new Map(),vertices=new Map();
 for(const f of shell.body){
  if(!f.bottom)assert.ok(f.p.length===5||f.p.length===6);
  for(const [i,p] of f.p.entries()){
   const q=f.p[(i+1)%f.p.length],prev=f.p[(i+f.p.length-1)%f.p.length],e=[key(p),key(q)].sort().join(';');
   count.set(e,(count.get(e)??0)+1);vertices.set(key(p),p);
   assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<1e-6);
   if(!f.bottom){const a=sub(p,prev),b=sub(q,p);assert.ok(dot(cross(a,b),f.n)>1e-5*mag(a)*mag(b))}
  }
 }
 assert.ok([...count.values()].every(v=>v===2));assert.equal(vertices.size-count.size+shell.body.length,2);
 for(const p of vertices.values())for(const f of shell.body)assert.ok(dot(sub(p,f.p[0]),f.n)<1e-6);
 const info=shell.info;assert.equal(info.containsInput,false);
 assert.ok(info.inwardDeviation>0&&info.inwardDeviation<=info.limits.inward);
 assert.ok(info.outwardDeviation>0&&info.outwardDeviation<=info.limits.outward);
 assert.ok(info.samples>100&&Math.abs(info.volumeChange)<=info.limits.relativeVolume)
});
test('a laterally detached branch is never enclosed in a shared strict body',()=>{
 const {c}=makeDemo('branch');const ps=layout(c);assert.equal(planStrictShell(ps,ps.map(sourceBody),contours),null)
});

test('a three-metre overlap keeps both the roof cells and ground rails compact',()=>{
 const {c}=makeDemo('side');c.nodes[1].depth=3;c.strictPanels=true;
 const ps=layout(c),fit=planStrictShell(ps,ps.map(sourceBody),contours);
 assert.ok(fit);assert.ok(fit.info.boundsChange.every(x=>x<1e-6));
 for(const {p,bottom} of fit.body){
  if(bottom)continue;
  assert.ok([5,6].includes(p.length));
  assert.ok(p.every((q,i)=>mag(sub(q,p[(i+1)%p.length]))<=2.1));
  const area=p.slice(1,-1).reduce((a,q,i)=>a+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
  assert.ok(area<=3.3)
 }
});

import {buildFrame} from '../src/model.js';
test('extended pair closes at 1.35 m and adjacent depths, retaining both controls',()=>{
 const {c}=makeDemo('pair');c.strictPanels=true;c.stock={width:95,depth:45};
 c.nodes[1].id=4;c.serial=4;
 for(const depth of [1.25,1.35,1.45]){
  c.nodes[1].depth=depth;
  const m=buildFrame(c),v=m.rails.validation;
  assert.ok(m.strictPanels.complete);assert.equal(m.strictPanels.openEdges,0);
  assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds],[0,0,0,0]);
  assert.deepEqual(m.parts.map(p=>p.id),[1,4]);
  const [fit]=m.strictPanels.unified;
  assert.ok(fit.boundsChange.every(d=>d<1e-6)&&Math.abs(fit.footprintChange)<=.10&&Math.abs(fit.volumeChange)<=.13);
  assert.ok(m.faces.every(f=>[5,6].includes(f.p.length)));
  if(depth===1.35)assert.deepEqual([m.dim.w,m.dim.l,m.dim.h].map(x=>+x.toFixed(2)),[10.08,7.85,3.2]);
 }
});

test('aligned 6 × 6 × 3 pair remains closed and mirrored at intermediate slider depths',()=>{
 const {c}=makeDemo('side');c.strictPanels=true;c.stock={width:95,depth:45};
 for(const n of c.nodes)n.h=3;
 for(const depth of [1.05,1.85,2.5]){
  c.nodes[1].depth=depth;
  const m=buildFrame(c),v=m.rails.validation;
  assert.ok(m.strictPanels.complete);
  assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds,m.drainage.counts.basins],[0,0,0,0,0]);
  assert.ok(Math.abs(m.dim.w-(12-depth))<1e-6);
  const pts=m.faces.flatMap(f=>f.p);
  for(const [x,y,z] of pts)assert.ok(pts.some(([a,b,c])=>Math.hypot(x+a-(6-depth),b-y,c-z)<1e-6));
  for(const e of m.edges)assert.ok(mag(sub(e.a,e.b))>=.14);
 }
});

test('shallow overlap, shifted centres and small height differences keep a joined roof',()=>{
 const {c}=makeDemo('side');c.strictPanels=true;c.stock={width:95,depth:45};
 for(const [depth,shiftZ,h] of [[.05,0,3.2],[.5,0,3.2],[1.05,.1,3.2],[1.85,-.1,3.2],[1.85,0,3]]){
  Object.assign(c.nodes[1],{depth,shiftZ,h});
  const m=buildFrame(c),v=m.rails.validation;
  assert.ok(m.strictPanels.complete&&m.strictPanels.unified.length===1,JSON.stringify({depth,shiftZ,h}));
  assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds,m.drainage.counts.basins],[0,0,0,0,0]);
  assert.ok(m.faces.every(f=>[5,6].includes(f.p.length)));
  assert.ok(m.strictPanels.unified[0].boundsChange.every(d=>d<1e-6))
 }
 c.nodes[1].depth=-.2;
 assert.equal(buildFrame(c).strictPanels.unified.length,0)
});

test('mixed grid neighbours keep both owners, exact bounds and paired seams',()=>{
 const {c}=makeDemo('unequal');c.strictPanels=true;c.stock={width:95,depth:45};
 for(const [w,depth] of [[8,1],[8,1.85],[10,1.85]]){
  Object.assign(c.nodes[1],{w,depth});
  const m=buildFrame(c),v=m.rails.validation;
  assert.ok(m.strictPanels.complete,JSON.stringify({w,depth}));
  const [g]=m.strictPanels.unified;
  assert.ok(g.boundsChange.every(x=>x<1e-6)&&Math.abs(g.footprintChange)<=.10&&Math.abs(g.volumeChange)<=.13);
  assert.equal(new Set(m.faces.map(f=>f.id)).size,2);
  assert.ok(m.faces.every(f=>[5,6].includes(f.p.length)));
  assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds,m.drainage.counts.basins],[0,0,0,0,0]);
 }
});
