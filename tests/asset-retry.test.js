import test from 'node:test';
import assert from 'node:assert/strict';
import {retryAsset} from '../src/asset-retry.js';
import {pdfTools} from '../src/pdf-runtime.js';

test('a transient lazy import is retried once, without re-running an export',async()=>{
 const network=new TypeError('Failed to fetch dynamically imported module: report.js');
 let count=0,downloads=0,waits=0;
 const attempt=()=>retryAsset(async()=>{
  if(++count===1)throw network;
  return {download(){downloads++}};
 },async()=>{waits++});
 const report=await attempt();
 report.download();
 assert.deepEqual([count,waits,downloads],[2,1,1]);
 count=0;
 await assert.rejects(retryAsset(()=>{count++;throw network},async()=>{}),network);
 assert.equal(count,2);
});
test('syntax and application errors surface immediately',async()=>{
 for(const error of [new TypeError('bad geometry'),new SyntaxError('unexpected token'),new Error('invalid project')]){
  let count=0;
  await assert.rejects(retryAsset(()=>{count++;throw error},()=>assert.fail()),error);
  assert.equal(count,1);
 }
});
test('PDF tools share a font download, tolerate a 503, and allow another attempt after a permanent failure',async t=>{
 const initial=globalThis.window;
 const jsPDF=class{};
 globalThis.window={jspdf:{jsPDF}};
 t.after(()=>{if(initial===undefined)delete globalThis.window;else globalThis.window=initial});
 let count=0;
 t.mock.method(globalThis,'fetch',async()=>{
  ++count;
  if(count===1)return new Response('missing',{status:404});
  if(count===2)return new Response('busy',{status:503});
  return new Response('sample');
 });
 await assert.rejects(pdfTools(),/404/);
 assert.equal(count,1);
 const [one,two]=await Promise.all([pdfTools(),pdfTools()]);
 assert.equal(one,two);
 assert.deepEqual(one,[jsPDF,btoa('sample')]);
 assert.equal(count,3);
});
