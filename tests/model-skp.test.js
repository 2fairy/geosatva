import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';
import {modelSKP} from '../src/model-skp.js';
import {catalogue} from '../src/sheets.js';
import {classifyPanels} from '../src/strict-panels.js';
import {dist} from '../src/geometry.js';
import {railProblem} from '../src/joint-focus.js';

function checkVertices(def,points){
 // Read raw SketchUp inches, not a converted mesh. Both directions catch a
 // dropped cut or an accidental extra solid independently of vertex welding.
 const saved=def.vertices.map(v=>[v.x*.0254,v.z*.0254,-v.y*.0254]);
 for(const [a,b] of [[points,saved],[saved,points]])for(const p of a)
  assert.ok(b.some(q=>dist(p,q)<1e-7),def.name+' '+p)
}
function checkSolid(d){
 assert.equal(d.vertices.length-d.edges.length+d.faces.length,2,d.name);
 const uses=new Map();
 for(const f of d.faces)for(const loop of f.loops)for(const {edgeId,orientation} of loop){
  const dirs=uses.get(edgeId)??[];dirs.push(orientation);uses.set(edgeId,dirs)
 }
 for(const e of d.edges){
  const pair=uses.get(e.id);assert.equal(pair?.length,2,d.name);assert.notEqual(pair[0],pair[1],d.name)
 }
}
function roundTrip(m){
 const bytes=modelSKP(m,writer);
 assert.ok(bytes instanceof Uint8Array);assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes),meta=file.attributeDictionaries['Грань'],views=classifyPanels(m);
 assert.deepEqual(JSON.parse(meta.validation),m.rails.validation);
 assert.ok(file.layers.find(l=>l.name==='Панели').hidden);
 assert.equal(meta.missingPanels,m.strictPanels.missing);
 const labels=catalogue(m).items,rails=m.rails.rails,posts=m.postStudy?.posts??[];
 assert.equal(file.root.faces.length,0);assert.equal(file.root.edges.length,0);
 assert.equal(file.root.instances.length,rails.length+views.size+posts.length);
 const seen=new Set();let absent=0;
 for(const inst of file.root.instances){
  const d=file.definitions.get(inst.refIdx),a=inst.attributeDictionaries['Грань'],i=a.number-1;
  assert.deepEqual(inst.matrix,[1,0,0,0,1,0,0,0,1,0,0,0,1]);
  const id=a.type+'/'+a.number;assert.ok(!seen.has(id));seen.add(id);
  if(a.type==='rail'){
   const r=rails[i],s=r.solid;
   assert.equal(a.status,!s.valid?'axis-only':railProblem(r)?'review':'ok');
   assert.equal(a.clashes,r.clashes.map(k=>k+1).join(','));
   assert.equal(a.noContact,r.noContact);assert.equal(a.widthMM,r.width);assert.equal(a.depthMM,r.depth);
   assert.ok(Math.abs(a.axisLengthMM-dist(r.a,r.b)*1000)<1e-6);
   if(s.valid){
    assert.equal(inst.name,'Рейка '+a.number);assert.equal(inst.layer,'Рейки');
    assert.equal(d.faces.length,s.surfaces.length);checkVertices(d,s.surfaces.flat());checkSolid(d);
    for(const end of ['A','B'])assert.deepEqual(JSON.parse(a['end'+end]).map(e=>e.miter),s['end'+end+'Planes'].map(p=>p.miter||0))
   }else{
    absent++;assert.equal(inst.layer,'Оси непостроенных реек');assert.equal(d.faces.length,0);
    assert.equal(d.edges.length,1);checkVertices(d,[r.a,r.b])
   }
  }else if(a.type==='panel'){
   const outline=views.get(a.faceKey).outline;
   assert.equal(inst.layer,'Панели');assert.equal(a.label,labels[i].group);
   assert.equal(d.faces.length,1);assert.equal(d.edges.length,outline.length);checkVertices(d,outline)
  }else{
   assert.equal(a.type,'post');assert.equal(inst.layer,'Стойки');const p=posts[i];
   assert.equal(a.rail,p.railIndex+1);assert.equal(d.faces.length,p.surfaces.length);checkVertices(d,p.surfaces.flat());checkSolid(d)
  }
 }
 assert.equal(absent,m.rails.validation.invalid)
}

test('native SKP preserves real board cuts, PDF numbering, whole panels and four posts in metres',()=>{
 const {c}=makeDemo(null);c.strictPanels=true;c.nodes[0].quarterPosts=true;
 const m=buildFrame(c);assert.equal(m.postStudy.posts.length,4);assert.ok(m.strictPanels.complete);
 roundTrip(m)
});
test('native SKP keeps gaps and exports each failed rail only as its axis',()=>{
 const {c}=makeDemo('mixed');c.strictPanels=true;
 // At the default depth all retained rails now fit. Exercise a real failed cut.
 c.nodes[1].depth=.15;
 const m=buildFrame(c);
 assert.ok(m.strictPanels.missing>0&&m.rails.validation.invalid>0);roundTrip(m)
});

test('Duet exports three closed members per valley segment with individual lengths',async()=>{
 const {makeDesign}=await import('../src/gallery.js');
 const m=buildFrame(makeDesign('duet'));
 const bytes=modelSKP(m,writer);
 assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes);
 const beams=file.root.instances.filter(i=>i.attributeDictionaries['Грань']?.memberCount===3);
 const belt=beams.filter(q=>m.rails.rails[q.attributeDictionaries['Грань'].number-1].signature.includes('/skirt/'));
 assert.equal(beams.length-belt.length,9);
 assert.equal(belt.length,2);
 for(const beam of beams){
  const r=m.rails.rails[beam.attributeDictionaries['Грань'].number-1];
  const children=file.definitions.get(beam.refIdx).instances;
  assert.equal(children.length,3);
  for(const child of children){
   const def=file.definitions.get(child.refIdx),meta=child.attributeDictionaries['Грань'];
   checkSolid(def);
   checkVertices(def,r.solid.pieces[meta.member-1].flat());
   assert.ok(Math.abs(meta.lengthMM-r.pieceLengths[meta.member-1])<1e-6);
  }
 }
});

test('SKP shell carries the chosen RGB while retaining drafting transparency',()=>{
 const m=buildFrame(makeDemo(null).c);
 const file=writer.parseSkp(modelSKP({...m,facadeFinish:'gold'},writer));
 const shell=file.materials.find(m=>m.name==='Оболочка');
 assert.deepEqual(shell.color,{r:226,g:197,b:133,a:255});
 assert.equal(shell.transparency,.25);
});
