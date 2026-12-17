import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {liningFaces} from '../src/panel-lining.js';
import {revealDepth} from '../src/entry-cut.js';
import {liningGeometry} from '../src/entry-lining.js';

for(const skirtHeight of [.403,.7])test('HD6 closes both lining edges down to the floor at '+skirtHeight,()=>{
 const c=makeDesign('hd6','hexa');
 const m=buildFrame({...c,skirtHeight,autoSkirt:false});
 const e=buildEntry(deckPlan(m),c.accessories,{},m.faces,m);
 assert.ok(e.userData.reference);
 const ends=revealDepth(m.faces,liningFaces(m.faces),e.userData.cut);
 const g=liningGeometry(ends);
 assert.ok(g.attributes.uv.array.every(Number.isFinite));
 for(const sign of [-1,1]){
  const intervals=[];
  for(let i=0;i<ends.length;i+=18){
   if(sign*ends[i]<1)continue;
   intervals.push([ends[i+1],ends[i+4]].sort((a,b)=>a-b));
  }
  let y=0;
  for(const [a,b] of intervals.sort(([a],[b])=>a-b))if(a<y+1e-6)y=Math.max(y,b);
  assert.ok(y>=skirtHeight-1e-6,'continuous return on side '+sign+' reaches '+y);
 }
});

test('SKP preserves a separate reference lining and the mitred returns',async()=>{
 const writer=await import('openskp');
 const {withOpening}=await import('../src/opening-model.js');
 const {modelSKP}=await import('../src/model-skp.js');
 const c=makeDesign('hd6','hexa'),m=buildFrame(c);
 const entry=buildEntry(deckPlan(m),c.accessories,{},m.faces,m);
 const assembled=withOpening(m,entry);
 const bytes=modelSKP(assembled,writer,c.accessories);
 assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes);
 assert.ok(file.layers.find(l=>l.name==='Обшивка входа')?.hidden);
 for(const name of ['Торцы проёма','Внутренняя обшивка входа']){
  const part=file.root.instances.find(i=>i.name===name);
  assert.ok(part&&file.definitions.get(part.refIdx).faces.length>0,name);
 }
});

for(const lift of [.403,.7])test('HD6 inner cassettes share every cut vertex with the neighbouring shell at '+lift,async()=>{
 const {withOpening}=await import('../src/opening-model.js');
 const c=makeDesign('hd6','hexa'),m=buildFrame({...c,skirtHeight:lift,autoSkirt:false});
 const e=buildEntry(deckPlan(m),c.accessories,{},m.faces,m);
 const {lining}=withOpening(m,e).opening;
 const vertices=new Set(),key=p=>p.map(x=>Math.round(x*1e6)).join();
 for(let i=0;i<lining.panels.length;i+=3)vertices.add(key(lining.panels.slice(i,i+3)));
 const missing=new Set();
 for(let i=0;i<lining.returns.length;i+=18)for(const j of [i,i+3]){
  const p=key(lining.returns.slice(j,j+3));
  if(!vertices.has(p))missing.add(p);
 }
 assert.equal(missing.size,0,'unmatched cut nodes');
});

test('veneer runs up both sides of vertical panels and keeps the same scale on returns',()=>{
 for(const tri of [[0,0,0, 1,0,0, 0,1,0],[0,0,0, 0,0,1, 0,1,0]]){
  const g=liningGeometry(tri),uv=g.attributes.uv;
  assert.ok(Math.abs(uv.getX(2)-uv.getX(0)-.8)<1e-6);
  assert.ok(Math.abs(uv.getY(2)-uv.getY(0))<1e-6);
  assert.ok(Math.abs(Math.abs(uv.getY(1)-uv.getY(0))-.8)<1e-6);
  g.dispose();
 }
});

// Sub-micrometre clipping scraps used to produce 28 flat or needle-like
// triangles on the two reveals and their decorative seams after baking.
test('fitted HD6 reveals do not emit sub-micrometre clipping remnants',async()=>{
 const {withOpening}=await import('../src/opening-model.js');
 const {MeshStandardMaterial,Vector3,Triangle}=await import('three');
 const c=makeDesign('hd6','hexa'),m=buildFrame(c),mat=new MeshStandardMaterial();
 const e=buildEntry(deckPlan(m),c.accessories,{trim:mat,innerTrim:mat,skin:mat,steel:mat,entryProfile:mat},m.faces,m);
 const o=withOpening(m,e).opening;
 assert.ok(o?.reference);
 const view=e.userData.shellMeshes.find(node=>node!==e.userData.canopyMesh);
 assert.ok(view.children.length>=2);
 const pts=[new Vector3(),new Vector3(),new Vector3()],tri=new Triangle(...pts);
 const small=[];
 view.traverse(node=>{
  const p=node.geometry.attributes.position;
  for(let i=0;i<p.count;i+=3){
   pts.forEach((v,j)=>v.fromBufferAttribute(p,i+j));
   const span=Math.max(...pts.map((v,k)=>v.distanceTo(pts.at(k-1))));
   if(!span||2*tri.getArea()/span<1e-6)small.push(i/3);
  }
 });
 mat.dispose();
 assert.deepEqual(small,[]);
});
