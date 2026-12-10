import test from 'node:test';
import assert from 'node:assert/strict';
import {skinSheets,foundationSheets} from '../src/construction-sheets.js';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {catalogue} from '../src/sheets.js';
import {constructionBase} from '../src/construction-base.js';

function draft(){
 const strings=[],noop=()=>{};
 const api={fit:()=>q=>q,text:s=>strings.push(String(s)),head:s=>strings.push(s),fmt:n=>Number(n.toFixed(2)).toString(),poly:noop,line:noop,doc:{roundedRect:noop,setFillColor:noop}};
 return {api,strings};
}
test('skirt drawings use the project elevation and skip an absent skirt',()=>{
 for(const h of [0,.403,.7]){
  const m=buildFrame({...makeDesign('hd6'),skirtHeight:h});
  const {api,strings}=draft();
  skinSheets(m,catalogue(m),api);
  const strips=strings.filter(s=>s.startsWith('Развёртка юбки'));
  assert.deepEqual(strips,h?['Развёртка юбки · '+h*1000+' мм']:[]);
  assert.ok(strings.includes('Оболочка изнутри · вид снизу'));
 }
});
test('HD6 foundation drawings use actual board amounts and enabled layers',()=>{
 const m=buildFrame(makeDesign('hd6'));
 for(const heatedFloor of [false,true]){
  const {api,strings}=draft();
  foundationSheets(constructionBase(m,{deck:0,heatedFloor}),api);
  assert.ok(strings.includes('Координаты опор'));
  assert.ok(strings.some(s=>s.startsWith('Всего 270 шт.')));
  assert.equal(strings.includes('Слои внутреннего пола'),heatedFloor);
  assert.doesNotMatch(strings.join('\n'),/NaN|undefined|Infinity/);
 }
});
