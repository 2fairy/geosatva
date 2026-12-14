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
