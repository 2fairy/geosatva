import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {jsPDF} from 'jspdf';
import {canopyReport} from '../src/space-canopy-report.js';

function tent(count=0){
 const bars=[1.2342,1.2344,1.2341,...Array.from({length:count},(_,i)=>.3+i/100)]
  .map((length,i)=>({length,a:[0,0,0],b:[length,0,0],edge:i===2}));
 const panels=[{p:[[-2,0,1],[2,0,1],[0,2.4,-1]],normal:[0,.64,.768]}];
 const door=[{p:[[-.52,0,1],[.52,0,1],[.52,2.05,1],[-.52,2.05,1]],normal:[0,0,1]}];
 return {settings:{ribRate:100,skinRate:200,doorRate:10},
  canopy:{panels,door,bars,length:bars.reduce((s,b)=>s+b.length,0),cover:'canvas',area:10,flap:2.132,seal:5.14}};
}

test('tent PDF uses measured quantities, separates portal lengths, and never totals missing rates',async t=>{
 // Use the browser path with local assets and observe actual jsPDF draws.
 const original=globalThis.window,rows=[];
 t.after(()=>{if(original===undefined)delete globalThis.window;else globalThis.window=original});
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 globalThis.window={jspdf:{jsPDF:function(options){
  const doc=new jsPDF(options),draw=doc.text.bind(doc);
  doc.text=(value,x,y,options)=>{
   const w=doc.getTextWidth(value);
   const l=x-(options?.align==='right'?w:options?.align==='center'?w/2:0);
   assert.ok(l>=9&&l+w<=288&&y>=8&&y<=204,String(value));
   rows.push({value,x,y,page:doc.getNumberOfPages()});
   return draw(value,x,y,options);
  };
  return doc;
 }}};
 await assert.rejects(canopyReport({}),/тент/i);
 const p=tent(),blob=await canopyReport(p);
 assert.equal(blob.type,'application/pdf');
 assert.equal(await blob.slice(0,5).text(),'%PDF-');
 assert.equal(rows.at(-1).page,1);
 const content=()=>rows.map(q=>q.value).join('|').replaceAll('\u00a0',' ');
 assert.match(content(),/2 380,27/);
 assert.match(content(),/2,132/);
 assert.match(content(),/5,140/);
 assert.equal(rows.filter(q=>q.value==='1234').length,2);
 assert.match(content(),/Ребро\|1234\|2/);
 assert.match(content(),/Проём\|1234\|1/);
 rows.length=0;
 const large=tent(122);
 large.settings.doorRate=0;large.canopy.cover='film';
 await canopyReport(large,{en:true});
 assert.match(content(),/Film/);
 assert.ok(rows.at(-1).page>=3);
 assert.match(content(),/1510\|1/);
 assert.match(content(),/incomplete/i);
 assert.doesNotMatch(content(),/NaN|undefined|[а-яё]/i);
});
