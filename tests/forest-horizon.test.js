import test from 'node:test';
import assert from 'node:assert/strict';
import {horizon} from '../src/forest-horizon.js';

function panorama(key){
 const stamps=[],inks=new Set();
 const original=globalThis.document;
 const sky={};
 globalThis.document={createElement(){
  const ctx={
   beginPath(){},moveTo(){},lineTo(){},stroke(){},closePath(){},ellipse(){},fill(){inks.add(this.fillStyle)},
   drawImage(source,...args){if(source!==sky)stamps.push(args)}
  };
  return {getContext:()=>ctx};
 }};
 try{
  const sheet=horizon(sky,key);
  return {sheet,stamps,inks};
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original}
}

test('distant pine and birch crowns stay in place across light changes and wrap at the panorama seam',()=>{
 const {sheet,stamps,inks}=panorama('day');
 assert.equal(sheet.width,4096);assert.equal(sheet.height,2048);
 assert.ok(stamps.length>0);
 const night=panorama('night');
 assert.deepEqual(stamps,night.stamps);
 assert.notDeepEqual(inks,night.inks);
 const layers=new Set(stamps.map(s=>s[1]));
 assert.equal(layers.size,3);
 for(const layer of layers){
  const row=stamps.filter(s=>s[1]===layer);
  assert.ok(new Set(row.map(s=>s[0])).size>=6);
  const wrapped=row.filter(s=>s[4]<0);
  assert.ok(wrapped.length>0);
  for(const [sx,,,,x,y,w,h] of wrapped){
   assert.ok(row.some(t=>t[0]===sx&&Math.abs(t[4]-x-sheet.width)<1e-8&&t[5]===y&&t[6]===w&&t[7]===h));
  }
 }
});
