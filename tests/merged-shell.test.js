import test from 'node:test';
import assert from 'node:assert/strict';
import {layout,preset,contours} from '../src/composition.js';
import {add,sub,dot,dist} from '../src/geometry.js';
import {planMergedShell,compareMergedShape} from '../src/merged-shell.js';
import {adaptiveShell} from '../src/modular-shell.js';
import {applyCrownSlope} from '../src/crown-slope.js';
import {planSideBlend} from '../src/side-blend.js';
import {catalogue} from '../src/sheets.js';
import {analyzeDrainage} from '../src/roof-drainage.js';
const eps=1e-6;
function solid(d){
 const world=p=>add(p,[d.x,d.y,d.z]);
 return [...d.local.faces.map((f,i)=>({...f,p:f.p.map(world),id:d.id,faceKey:d.id+'/0/'+i})),
  {id:d.id,p:d.local.floor.map(world),n:[0,-1,0],bottom:true,faceKey:d.id+'/floor'}]
}
function setup(opts={},count=2,stock){
 const c=preset('row',count,true);c.shedCrown=true;c.stock=stock;
 Object.assign(c.nodes[1],{depth:5.75,...opts});const parts=layout(c),shells=parts.map(solid);
 return {parts,shells,plan:()=>planMergedShell(parts,shells,contours)}
}
test('глубина 5,75 м даёт целые модули, физический каркас и ведомость с двумя владельцами',()=>{
 const {parts,shells,plan}=setup(),before=JSON.stringify(parts),r=plan();
 assert.equal(JSON.stringify(parts),before);assert.ok(r);
 const faces=r.body.filter(f=>!f.bottom),edges=contours(faces),items=catalogue({faces,edges}).items;
 assert.equal(r.info.panels,26);assert.equal(items.length,26);
 assert.deepEqual(new Set(items.map(p=>p.owner)),new Set([1,2]));
 assert.deepEqual(new Set(items.map(p=>p.kind)),new Set(['hex','pent','half']));
 const all=faces.flatMap(f=>f.p),source=shells.flatMap(s=>s.flatMap(f=>f.p));
 for(const k of [0,1,2])for(const op of [Math.min,Math.max]){
  assert.ok(Math.abs(op(...all.map(p=>p[k]))-op(...source.map(p=>p[k])))<eps)
 }
 // Both outward ends retain the control shells' actual extreme vertices.
 for(const x of [Math.min(...source.map(p=>p[0])),Math.max(...source.map(p=>p[0]))]){
  for(const p of source.filter(p=>Math.abs(p[0]-x)<eps))assert.ok(all.some(q=>dist(p,q)<eps))
 }
 for(const f of faces){
  assert.ok(f.p.every(p=>Math.abs(dot(f.n,sub(p,f.p[0])))<eps));
  if(f.kind!=='half')assert.equal(f.p.length,f.kind==='hex'?6:5);
 }
 const byKey=new Map(faces.map(f=>[f.faceKey,f.id]));
 for(const e of edges){
  const owners=new Set(e.signature.split(',').map(k=>byKey.get(k)));
  assert.equal(e.seam,owners.size===2);
  if(e.a[1]>eps||e.b[1]>eps)assert.equal(Object.keys(e.faceDirections).length,2)
 }
 assert.ok(edges.some(e=>e.seam));assert.equal(analyzeDrainage({faces}).counts.problemFaces,0);
 assert.ok(r.info.shape.maxRay>.05&&r.info.shape.maxRay<.055);
 assert.ok(r.info.shape.volumeFraction<-.017&&r.info.shape.volumeFraction>-.019);
});
test('4 м из 6 заметно меняют профиль прежней обвязки, и перестройка отклоняется',()=>{
 const {parts,shells,plan}=setup({depth:4});assert.equal(plan(),null);
 const old=planSideBlend(...parts,...shells,contours);assert.ok(old);
 const center=[parts[1].x/2,0,0], body=solid({id:9,x:center[0],y:0,z:0,local:applyCrownSlope(adaptiveShell(8,6,3.2),5)});
 const m=compareMergedShape([old.parentBody,old.childBody,old.solid],body,center);
 assert.ok(m.volumeFraction<-.10);assert.ok(m.maxRay>.40);
});
test('пересчёт не запускается при непригодном сечении, ручной паре, ответвлении или разных домах',()=>{
 for(const [opts,n,stock] of [
  [{childFace:4}], [{bearing:15}], [{offset:.1}], [{h:3.3}], [{depth:-.4}],
  [{},3], [{},2,{depth:1,width:100}]
 ])assert.equal(setup(opts,n,stock).plan(),null)
});
test('при совпадении центров единая оболочка совпадает с исходной и сохраняет оба идентификатора',()=>{
 const r=setup({depth:6}).plan();assert.ok(r);assert.ok(r.info.shape.maxRay<eps);
 assert.ok(Math.abs(r.info.shape.volumeFraction)<eps);assert.ok(r.info.counts[1]&&r.info.counts[2])
});
