import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {volumeDesign,volumeSteps} from '../src/volume-series.js';
import {frameAudit} from '../src/frame-audit.js';
import {withOpening} from '../src/opening-model.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckTop,deckGround} from '../src/deck.js';
import {buildEntry,stairProfile} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
for(const system of ['hexa','tria','zome'])test(system+' common header and flush window frame',()=>{
 for(const step of volumeSteps){
  const c=volumeDesign(system,step),m=buildFrame(c);
  const e=buildEntry(deckPlan(m),{...c.accessories,entry:'door',leaf:'wood',canopy:true},{},m.faces,m);
  const {dimensions:d,seat,fillings}=e.userData;
  assert.ok(e.userData.roof);
  const audit=frameAudit(withOpening(m,e));
  assert.deepEqual(audit.rows.filter(r=>r.kind==='entry'&&r.issues.length).map(r=>[r.name,r.issues]),[]);
  const bounds=name=>{
   const part=fillings.find(p=>p.name===name);
   assert.ok(part,name);
   part.node.geometry.computeBoundingBox();
   return part.node.geometry.boundingBox.clone().translate(part.node.position);
  };
  const top=bounds('Коробка · перемычка');
  close(top.max.x-top.min.x,d.assemblyWidth);
  close(top.max.z,seat+.037);
  assert.ok(!e.getObjectByName('Внутренняя обвязка'));
  if(!e.userData.reference){
   const returns=e.userData.reveals.panels.filter(q=>q.kind.startsWith('return-'));
   assert.ok(returns.length>=3);
   for(const panel of returns){
    const zs=panel.triangles.flatMap(t=>t.points.map(p=>p[2]));
    close(Math.max(...zs),top.min.z);
   }
  }
  if(!d.sidelightWidth)continue;
  const post=bounds('Коробка · правая стойка'),pane=bounds('Боковое окно'),outer=bounds('Боковое окно · стойка');
  close(post.max.z,outer.max.z);close(post.max.y,top.min.y);
  close(pane.min.x,post.max.x);close(pane.max.x,outer.min.x);
  close(pane.max.y,top.min.y);close(pane.min.y,bounds('Боковое окно · низ').max.y);
 }
});
test('gentler steps and tangent ramp landings with saved run',()=>{
 const {rise,tread}=stairProfile();
 assert.ok(rise<=.15&&tread>=.33);
 assert.ok(normalizeAccessories({approach:'ramp'}).rampLength>=8);
 const m=buildFrame(volumeDesign('hexa',4));
 for(const run of [1,4,9,15]){
  const e=buildEntry(deckPlan(m),{entry:'door',approach:'ramp',rampLength:run},{},m.faces,m);
  const ramp=e.children.find(o=>o.isGroup);
  const points=ramp.userData.path;
  close(points[0].y,deckTop);close(points.at(-1).y,deckGround);
  close(points.at(-1).z-points[0].z,run);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   assert.ok(b.z>a.z&&b.y<=a.y);
   if(i===1||i===points.length-1)assert.ok((a.y-b.y)/(b.z-a.z)<.1/run);
  }
  close(new Box3().setFromObject(ramp,true).min.y,deckGround);
 }
});

test('each cut wall cell continues into one reveal panel per opening side',async()=>{
 const {reveals}=await import('../src/entry-cut.js');
 const {MeshBasicMaterial,BackSide}=await import('three');
 const innerTrim=new MeshBasicMaterial({side:BackSide,vertexColors:true});
 for(const system of ['zome','tria','hexa']){
  const c=volumeDesign(system,3),m=buildFrame(c);
  for(const vestibule of [false,true]){
   const e=buildEntry(deckPlan(m),{...c.accessories,entry:'door',vestibule},{innerTrim},m.faces,m);
   const {cut,shellMeshes,reveals:panels}=e.userData;
   const segments=reveals(m.faces,cut);
   const cells=new Set(segments.map(s=>s.side+'/'+s.faceKey));
   assert.ok(cells.size>3);
   for(const prefix of vestibule?['return-','cheek-']:['return-']){
    const parts=panels.panels.filter(p=>p.kind.startsWith(prefix));
    assert.equal(parts.length,cells.size,system);
    assert.equal(parts.reduce((n,p)=>n+p.edges.length,0),2*segments.length+2*cells.size);
   }
   assert.ok(shellMeshes[0].children.some(mesh=>mesh.material===innerTrim));
  }
 }
});
