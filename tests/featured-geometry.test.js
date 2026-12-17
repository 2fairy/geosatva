import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign,linkedShape,switchCollection} from '../src/house-catalog.js';
import {projectFile,readProject} from '../src/project-file.js';
import {buildFrame} from '../src/model.js';
import {classifyPanels} from '../src/strict-panels.js';
import {panelSizes} from '../src/modular-shell.js';
import {dist,dot,sub} from '../src/geometry.js';
import {cellSteps} from '../src/cell-steps.js';
import {frameAudit} from '../src/frame-audit.js';

const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
const restore=c=>readProject(projectFile({c,active:1})).c;
function checkFrame(c){
 const m=buildFrame(restore(c));
 assert.ok(m.strictPanels.complete);
 assert.ok(panelSizes(m.faces,c.maxCellArea).within);
 assert.ok([...classifyPanels(m).values()].every(p=>p.allowed));
 assert.equal(m.drainage.counts.problemFaces,0);
 assert.ok(m.parts.every(p=>p.standingArea?.height>=2.1));
 for(const k of ['invalid','clashes','unsupportedEnds','noContact','affectedSeams'])assert.equal(m.rails.validation[k],0,k);
 const audit=frameAudit(m);
 assert.deepEqual(audit.rows.filter(r=>r.issues.length).map(r=>[r.mark,r.issues]),[]);
 for(const e of m.edges){
  assert.ok(dist(e.a,e.b)>.19,'short edge at '+key(e.a));
  const winding=Object.values(e.faceDirections);
  if(Math.max(e.a[1],e.b[1])>1e-6)assert.deepEqual(winding,[winding[0],-winding[0]]);
  else assert.equal(winding.length,1);
 }
 return m;
}
for(const name of ['tria-wings','zome-duet'])test(name+' uses smaller round satellites with a continuous supported arch',()=>{
 const c=linkedShape(name),[root,...sides]=c.nodes;
 for(const n of sides){
  assert.equal(n.w,n.l);
  assert.ok(root.w-n.w>1&&root.h-n.h>.8);
 }
 const m=checkFrame(c);
 assert.equal(m.joints.length,sides.length);
 for(const j of m.joints){
  assert.ok(j.passageClearance.ok&&j.passageClearance.width>=1.2&&j.passageClearance.height>=2.1);
  const links=new Map();
  for(const e of m.edges.filter(e=>e.owners.includes(j.a)&&e.owners.includes(j.b))){
   for(const p of [e.a,e.b])links.set(key(p),[p[1],(links.get(key(p))?.[1]??0)+1]);
  }
  assert.equal([...links.values()].filter(([y,n])=>n===1&&Math.abs(y)<1e-6).length,2);
  assert.ok([...links.values()].every(([y,n])=>n===(y>1e-6?2:1)));
 }
 if(name==='tria-wings'){
  assert.ok(m.faces.every(f=>f.skirt||f.kind==='triangle'));
  const pts=m.faces.flatMap(f=>f.p),vertices=new Set(pts.map(key));
  assert.ok(pts.every(([x,y,z])=>vertices.has(key([-x,y,z]))));
 }else assert.ok(m.parts.every(d=>m.faces.some(f=>f.id===d.id&&f.kind==='diamond')));
});
test('the 11 × 7 TRIA hall has a high, symmetric convex vault with a matching panel count',()=>{
 const c=catalogDesign('gallery11','tria'),n=c.nodes[0];
 assert.ok(n.h>=4.8);
 const m=checkFrame(c);
 assert.ok(Math.abs(m.dim.w-11)<1e-6&&Math.abs(m.dim.l-7)<1e-6);
 const roof=m.faces.filter(f=>!f.skirt);
 const pts=roof.flatMap(f=>f.p),vertices=new Set(pts.map(key));
 for(const [x,y,z] of pts){
  assert.ok(vertices.has(key([-x,y,z]))&&vertices.has(key([x,y,-z])));
 }
 for(const f of roof)assert.ok(pts.every(p=>dot(f.n,sub(p,f.p[0]))<1e-6));
 const options=cellSteps({...n,production:true,system:'tria',skirtHeight:c.skirtHeight,extendMiddle:!!n.systemMiddle});
 assert.ok(options.some(s=>s.count===m.faces.length));
 const back=['hexa','zome','tria'].reduce((project,system)=>switchCollection(project,system),restore(c));
 assert.deepEqual(back.nodes,c.nodes);
});

test('previously saved catalogue profiles keep their original geometry and can still switch systems',()=>{
 for(const c of [linkedShape('tria-wings'),linkedShape('zome-duet'),catalogDesign('gallery11','tria')]){
  const [root,...sides]=c.nodes;
  if(sides.length){
   delete root.fittedArches;
   for(const n of sides)Object.assign(n,{l:root.l,h:root.h,depth:c.system==='tria'?1.5:2.4});
  }else{
   delete root.triaProfile;
   root.h=catalogDesign('gallery11','hexa').nodes[0].h;
  }
  const old=restore(c);
  assert.deepEqual(old.nodes,c.nodes);
  const next=switchCollection(old,'hexa');
  assert.equal(next.design,c.design);
  assert.equal(next.nodes.length,c.nodes.length);
  assert.equal(next.nodes[0].w,root.w);
 }
});

test('one depth step on either side of the Duet retains the two fitted courses',()=>{
 for(const delta of [-.05,.05]){
  const c=linkedShape('zome-duet');
  c.nodes[1].depth+=delta;
  const m=checkFrame(c);
  assert.ok(m.faces.some(f=>f.faceKey.includes('/arch/')));
  assert.ok(m.joints[0].passageClearance.ok);
 }
});
