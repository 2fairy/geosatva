import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {jsPDF} from 'jspdf';
import {edgeRows} from '../src/pdf-edges.js';
import {makeReport} from '../src/report.js';
import {makeDemo} from '../src/design-state.js';
import {buildFrame} from '../src/model.js';

test('the schedule retains picking indices and never uses the axis as the size of a failed part',()=>{
 const rail={a:[0,0,0],b:[3,0,4],index:12,owners:[4,9],width:95,depth:45,fit:true,stockLength:5020,solid:{valid:true},clashes:[]};
 const failed={...rail,index:18,solid:{valid:false},issues:['depth']};
 const rows=edgeRows({rails:{rails:[rail,failed]}});
 assert.deepEqual(rows.map(r=>[r.number,r.axis,r.stock,r.bad]),[[13,5000,5020,false],[19,5000,null,true]]);
 assert.match(rows[1].status,/Нет тела.*глубины/);
});

test('real PDF output keeps all rows and the module album with an unfinished shell and no usable image',async t=>{
 const {c}=makeDemo();c.strictPanels=true;c.stock={width:220,depth:7};
 const m=buildFrame(c);m.volume=null;m.footprint=null;m.drainage=null;
 m.source={...m,volume:12345};
 m.strictPanels={complete:false,missingArea:1,openEdges:2,unified:[]};
 const chosen=m.rails.rails.find(r=>!r.solid.valid);assert.ok(chosen);
 const texts=[],links=[];const previous=globalThis.window;
 globalThis.window={jspdf:{jsPDF:function(opts){
  const doc=new jsPDF(opts),draw=doc.text.bind(doc);
  const add=doc.link.bind(doc);
  const page=()=>doc.getCurrentPageInfo().pageNumber;
  doc.link=(x,y,w,h,opts)=>{links.push([page(),opts.pageNumber]);return add(x,y,w,h,opts)};
  doc.text=(s,x,y,args)=>{texts.push({s,x,y,page:page()});return draw(s,x,y,args)};return doc
 }}};
 t.after(()=>{if(previous===undefined)delete globalThis.window;else globalThis.window=previous});
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 const out=await makeReport(m,{edgeIndex:chosen.index,accessories:{deck:2.5,heatedFloor:false},sceneImage:{width:3,height:1,data:'data:image/png;base64,eA=='}});
 assert.equal(out.type,'application/pdf');assert.ok(out.size>20000);
 const read=texts.map(q=>q.s).join('\n');
 assert.doesNotMatch(read,/12345/, 'An open current shell must not inherit the source volume');
 assert.match(read,/Оболочка не замкнута/);assert.match(read,/Рёбра с замечаниями/);
 assert.match(read,/План и вид с торца/);assert.match(read,/КОНТУР МОДУЛЯ/);
 assert.match(read,/Общий вид конструкции/);assert.match(read,/Фасады и сечение/);
 assert.match(read,/План основания и террасы/);assert.match(read,/Заливной пол выключен/);
 assert.doesNotMatch(read,/NaN|undefined|Infinity/);

 const headers=texts.filter(q=>q.s.startsWith('ГЕОСАТВА   /'));
 assert.ok(headers.length>10);
 assert.doesNotMatch(read,/ГРАНЬ   \//);
 assert.equal(texts.find(q=>q.s==='Содержание').page,2);
 const jumps=links.filter(([from])=>from===2).map(([,to])=>to);
 assert.ok(jumps.includes(1));
 assert.ok(jumps.includes(headers.find(q=>q.s.includes('КОНТУР МОДУЛЯ')).page));
 const sheets=texts.filter(o=>o.y===27&&/ М\d+/.test(o.s));
 assert.ok(sheets.length>0);
 const indexPage=headers.find(o=>o.s.endsWith('ОБШИВКА')).page;
 const firstPanel=sheets[0].page;
 assert.ok(links.some(([from,to])=>from===indexPage&&to===firstPanel));
 assert.ok(jumps.includes(indexPage));
 assert.equal(jumps.length,new Set(jumps).size);
 assert.ok(jumps.every(n=>n>0&&n<=headers.length&&n!==2));
 for(const {page} of headers)if(page!==2)assert.ok(links.some(([from,to])=>from===page&&to===2));
 assert.ok(!texts.some(q=>q.page===2&&q.s==='Остекление оболочки'));
 const indices=[];let inSchedule=false;
 for(const {s,x,y} of texts){
  if(s.startsWith('ГЕОСАТВА   /'))inSchedule=s.includes('КАРКАС  /  ММ');
  if(inSchedule&&x===14&&y>54&&/^\d+$/.test(s))indices.push(+s)
 }
 assert.deepEqual(indices,m.rails.rails.map(r=>r.index+1))
});
