import test from 'node:test';
import assert from 'node:assert/strict';
import {frameAudit} from '../src/frame-audit.js';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {withOpening} from '../src/opening-model.js';
const box=(x,y,z=0)=>{
 const p=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(([a,b,c])=>[a+x,b+y,c+z]);
 return [[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].map(f=>f.map(i=>p[i]));
};
const rail=(index,surfaces)=>({index,original:3,clashes:[1999],issues:['opening'],solid:{surfaces,pieces:[surfaces],valid:true}});
test('audits real faces after cut, not stale contacts and collision flags',()=>{
 const m={rails:{rails:[rail(7,box(0,1)),rail(125,box(1,1))]},opening:{members:[{name:'Подоконник',surfaces:box(1.7,1)}]},postStudy:{posts:[{surfaces:box(0,0)}]}};
 const result=frameAudit(m);
 assert.equal(result.bad,2);
 assert.deepEqual(result.rows.map(q=>q.index),[7,125,-1,-2]);
 assert.deepEqual(result.rows[0].contacts.sort((a,b)=>a-b),[-2,125]);
 assert.deepEqual(result.rows[1].clashes,[-1]);
 assert.deepEqual(result.rows[2].clashes,[125]);
 assert.deepEqual(result.rows[3].issues,[]);
 assert.match(result.rows[1].issues[0],/В1/);
 m.rails.rails.shift();
 assert.match(frameAudit(m).rows.at(-1).issues.join(),/верха стойки/);
});
test('a shared edge is not a bearing face and invalid bodies do not reach SAT',()=>{
 const invalid=box(0,0);invalid[0][0][0]=NaN;
 const rows=frameAudit({rails:{rails:[rail(0,box(0,0)),rail(1,box(1,1)),rail(2,invalid),rail(4,[])]}}).rows;
 assert.deepEqual(rows[1].contacts,[]);assert.deepEqual(rows[1].clashes,[]);
 assert.match(rows[1].issues.join(),/Нет площадки/);
 assert.equal(rows[2].valid,false);assert.equal(rows[3].valid,false);
});
test('triangulated opening band keeps its void, detects portal and canopy intersections',()=>{
 const m=buildFrame({...makeDesign('satva'),system:'hexa'});
 const entry=buildEntry(deckPlan(m),{entry:'door',position:0,opening:'rect',canopy:true,vestibule:true},{},m.faces,{system:'hexa'});
 const out=withOpening(m,entry);
 const {rows}=frameAudit(out);
 assert.equal(rows.length,out.rails.rails.length+out.opening.members.length+(out.postStudy?.posts?.length??0));
 const band=rows.find(q=>q.index===-1);assert.ok(band.valid);
 assert.ok(rows.some(q=>q.kind==='entry'&&(q.contacts.length||q.clashes.length)));
 assert.ok(out.rails.rails.some(r=>r.original!=null&&rows.some(q=>q.index===r.index&&q.valid)));
});

test('PDF detail targets the requested extra member or cut remainder, without fallback',async t=>{
 const {readFile}=await import('node:fs/promises');
 const {jsPDF}=await import('jspdf');
 const {makeReport}=await import('../src/report.js');
 const m=buildFrame({...makeDesign('satva'),system:'hexa'});
 const entry=buildEntry(deckPlan(m),{entry:'door',position:0,opening:'rect',canopy:true,vestibule:true},{},m.faces,{system:'hexa'});
 const out=withOpening(m,entry),captions=[],prev=globalThis.window;
 globalThis.window={jspdf:{jsPDF:function(opts){
  const pdf=new jsPDF(opts),draw=pdf.text.bind(pdf);
  pdf.text=(s,...args)=>{captions.push(String(s));return draw(s,...args)};return pdf;
 }}};
 t.after(()=>{if(prev===undefined)delete globalThis.window;else globalThis.window=prev});
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 const cut=out.rails.rails.find(r=>r.original!=null);
 for(const index of [-1,-2,cut.index]){
  captions.length=0;
  const blob=await makeReport(out,{detailOnly:true,edgeIndex:index});
  assert.equal(blob.type,'application/pdf');
  assert.ok(captions.some(s=>s.startsWith(index<0?'В'+(-index)+' · ':'№ '+(index+1)+' · ')));
  assert.doesNotMatch(captions.join(' '),/undefined|NaN|Infinity|Древесина после запилов/);
 }
});

test('a folded band is checked as separate prisms, excluding the gap between its jambs',()=>{
 const faces=[...box(-2,0),...box(1,0)].flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]]);
 const m={rails:{rails:[rail(31,box(-.5,0)),rail(41,box(1.5,0))]},opening:{cut:{local:p=>p},members:[{name:'Обвязка проёма',surfaces:faces}]}};
 const rows=frameAudit(m).rows;
 assert.deepEqual(rows[0].clashes,[]);assert.deepEqual(rows[1].clashes,[-1]);
 assert.deepEqual(rows[2].clashes,[41]);
});

test('custom trimmed entrance pieces take precedence over a single convex hull',()=>{
 const pieces=[box(-2,0),box(1,0)];
 const m={rails:{rails:[rail(31,box(-.5,0)),rail(41,box(1.5,0))]},opening:{members:[{name:'Перемычка',pieces,surfaces:pieces.flat()}]}};
 const rows=frameAudit(m).rows;
 assert.deepEqual(rows[0].clashes,[]);assert.deepEqual(rows[1].clashes,[-1]);
});
