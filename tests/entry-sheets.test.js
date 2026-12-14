import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {buildEntry} from '../src/entry-preview.js';
import {constructionBase} from '../src/construction-base.js';
import {deckPlan,deckTop,contains} from '../src/deck.js';
import {withOpening} from '../src/opening-model.js';
import {Vector2,Vector3} from 'three';
import {skinCrossings} from '../scripts/skin-crossings.mjs';
import {entrySheetDrawings} from '../src/entry-sheet-drawings.js';
import {dist,dot,sub,cross,unit} from '../src/geometry.js';

for(const skirtHeight of [.403,.7,.8])test('HD6 sheet contours close in their own plane at '+skirtHeight,()=>{
 const c=makeDesign('hd6'),m=buildFrame({...c,skirtHeight,autoSkirt:false});
 const e=buildEntry(deckPlan(m),c.accessories,{},m.faces,m),o=withOpening(m,e).opening;
 const sheets=o.panels.reveals;
 const parts=[...sheets,...o.lining.parts];
 assert.equal(new Set(parts.map(s=>s.mark)).size,parts.length);
 for(const side of ['1','2']){
  const edges=o.lining.parts.find(p=>p.kind==='Откос М'+side).edges;
  // Only the fixed sidelight has a 52 by 45 mm sill behind the frame.
  assert.equal(edges.length,side==='1'?4:6);
  if(side==='2')for(const size of [.052,.045])assert.ok(edges.some(e=>Math.abs(e.length-size)<1e-6));
  assert.ok(o.lining.parts.some(p=>p.kind==='Добор М'+side));
 }
 assert.ok(sheets.every(s=>!s.kind.includes('облицовка каркаса')));
 assert.ok(o.panels.grossReveals.some(s=>s.kind==='М1'&&s.edges.length===4));
 assert.ok(sheets.some(s=>s.kind==='М1'&&s.edges.length>=4));
 for(const side of ['1','2'])for(const row of ['Д','Е','М']){
  assert.ok(sheets.some(s=>s.kind.startsWith('Откос '+row+side)));
 }
 for(const s of [...sheets,...o.lining.parts]){
  const [a,b,c]=s.triangles[0].points,n=unit(cross(sub(b,a),sub(c,a)));
  for(const p of s.triangles.flatMap(t=>t.points))assert.ok(Math.abs(dot(sub(p,a),n))<1e-6,s.kind);
  let area=0;
  for(const [i,{a:p,b:q}] of s.edges.entries()){
   assert.ok(dist(q,s.edges[(i+1)%s.edges.length].a)<1e-6,s.kind);
   area+=dot(n,cross(sub(p,a),sub(q,a)))/2;
  }
  assert.ok(Math.abs(area-s.area)<1e-6,s.kind);
 }
 const skins=o.lining.parts.map(s=>({name:s.kind,tris:s.triangles.map(t=>
  t.points.map(p=>new Vector3(...p).applyMatrix4(o.lining.matrix).toArray()))}));
 const bodies=[...o.members,...o.fillings].map(q=>({label:q.name,surfaces:q.surfaces,pieces:q.pieces??[q.surfaces]}));
 assert.deepEqual(skinCrossings(skins,bodies),[]);
 const labels=new Set(),noop=()=>{};
 entrySheetDrawings(o,{head:noop,line:noop,poly:noop,fit:()=>p=>p,fmt:String,text:s=>labels.add(s)});
 for(const s of parts)assert.ok(labels.has(s.mark),s.mark);
 assert.equal(o.takeoff.skinArea,sheets.reduce((sum,s)=>sum+s.area,0));
});

for(const skirtHeight of [.403,.7])test('HD6 cassette rails sit behind the full facade sheets at '+skirtHeight,()=>{
 const c=makeDesign('hd6'),m=buildFrame({...c,skirtHeight,autoSkirt:false});
 const e=buildEntry(deckPlan(m),c.accessories,{},m.faces,m),o=withOpening(m,e).opening;
 const sheets=o.panels.grossReveals.filter(p=>/^[ДЕМ][12]$/.test(p.kind));
 assert.equal(sheets.length,6);
 for(const side of ['1','2']){
  for(const row of ['М','Е']){
   const parts=o.panels.grossReveals.filter(p=>p.kind.startsWith('Откос '+row+side));
   for(const p of parts){
    const net=o.panels.reveals.filter(q=>q.module===p.kind);
    assert.equal(net.length,1,p.kind);
    assert.ok(Math.abs(net[0].area-p.area)<1e-7,p.kind);
   }
  }
 }
 for(const blank of sheets){
  const cut=o.panels.reveals.filter(p=>p.module===blank.kind);
  assert.equal(cut.length,1,blank.kind);
  assert.ok(Math.abs(cut[0].area-blank.area)<1e-7,blank.kind);
  assert.equal(cut[0].edges.length,4);
  assert.ok(!o.panels.finish.some(p=>p.kind.startsWith(blank.kind+' ·')));
 }
});

for(const deck of [0,2.5])test('HD6 closes the lower cassette and sill down to deck level · '+deck,()=>{
 const c=makeDesign('hd6'),m=buildFrame(c),plans=deckPlan(m,deck);
 const options={...c.accessories,deck};
 const e=buildEntry(plans,options,{},m.faces,m),assembled=withOpening(m,e);
 const o=assembled.opening,base=constructionBase(assembled,options);
 assert.equal(base.flashings?.length,4);
 assert.equal(o.lining.feet?.length??0,0);
 const ringOf=part=>part.p.map(p=>{const [x,,z]=o.cut.local(p);return new Vector2(x,z)});
 const rings=base.flashings.map(part=>{
  assert.equal(part.top,0);
  assert.equal(part.bottom,deckTop);
  return ringOf(part);
 });
 for(const sign of [-1,1])for(const [x,z] of [[1,-.23],[.76,-.19],[.747,-.106],[.71,o.seat],[.3,o.seat+.03]]){
  const point=new Vector2(sign*x,z);
  assert.ok([...rings,...base.thresholds.map(ringOf)].some(r=>contains(r,point)),[sign,x,z].join('/'));
 }
 const above=(q,probe)=>contains(ringOf(q),probe);
 for(const sign of [-1,1]){
  const outside=new Vector2(sign*.747,-.106);
  assert.ok(rings.some(r=>contains(r,outside)));
  assert.ok(!base.thresholds.some(p=>above(p,outside)));
  const probe=new Vector2(sign*.64,o.seat-.06);
  assert.ok(base.thresholds.some(p=>above(p,probe)));
  assert.ok(!base.terrace.boards.some(p=>above(p,probe)));
  assert.ok(!base.flashings.some(p=>above(p,probe)));
 }
 assert.deepEqual(constructionBase(m,options,plans,e.userData).flashings,base.flashings);
});
