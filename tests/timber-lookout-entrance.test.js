import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTimberFrame} from '../src/timber-model.js';
import {surfaces,clearance} from '../src/timber-checks.js';
import {timberWalk} from '../src/timber-walk.js';
import {timberDesign,timberRoute,timberURL} from '../src/timber-design.js';

for(const profile of ['core','radial'])test('Lookout '+profile+' · raised gate, rendered walls and open entrance',()=>{
 for(const height of [2.95,3,3.2]){
  const model=buildTimberFrame({type:'lookout',profile,height});
  const all=surfaces(model),[approach,park,entry]=model.levels.openings;
  assert.ok(model.panels.some(p=>p.name==='Стена гаража'&&p.kind==='plaster'));
  assert.equal(model.panels.filter(p=>p.name==='Поднятая секция ворот').length,5);
  assert.ok(model.panels.some(p=>p.name==='Открытая входная дверь'));
  assert.deepEqual(clearance({...park,from:[park.from[0],.005,approach.from[2]]},all).hits,[]);
  assert.deepEqual(clearance(entry,all).hits,[]);
  assert.ok(clearance(entry,all).clearWidth>=1);
  assert.deepEqual(clearance(approach,all).hits,[]);
 }
});

test('Lookout core · walkable ribbon and guard wrap the entire living level',()=>{
 for(const height of [2.95,3,3.2]){
  const model=buildTimberFrame({type:'lookout',profile:'core',height,balcony:'ribbon'});
  const {balcony,openings}=model.levels;
  const approach=openings.find(path=>path.name==='На террасу гостиной');
  const walk=timberWalk(model,'lower',true);
  assert.equal(walk.y,height);
  assert.deepEqual(clearance(approach,surfaces(model)).hits,[]);
  for(const name of ['Кольцевой настил балкона','Лента балкона','Стеклянное ограждение балкона','Поручень балкона']){
   assert.equal(model.panels.filter(p=>p.name===name).length,balcony.outer.length,name);
  }
  for(const [i,[x,z]] of balcony.inner.entries()){
   const j=(i+1)%balcony.inner.length,[u,v]=balcony.inner[j];
   const [a,c]=balcony.outer[i],[d,e]=balcony.outer[j];
   for(const t of [.1,.5,.9]){
    const mix=(p,q)=>p+(q-p)*t;
    const center=[(mix(x,u)+mix(a,d))/2,(mix(z,v)+mix(c,e))/2];
    assert.ok(walk.clear(...center),String(center));
   }
  }
  assert.ok(walk.clear(2.81,4.7));
  assert.ok(!walk.clear(6.1,0));
 }
});

test('Lookout · existing links keep the front balcony, scope and share the ribbon separately',()=>{
 const origin='https://example.com/';
 const config=timberRoute(new URL('./editor.html?lab=lookout&h=3&room=library',origin)).config;
 assert.equal(config.balcony,'original');
 const original=buildTimberFrame(config);
 assert.ok(original.panels.some(p=>p.name==='Балкон гостиной'));
 assert.ok(original.panels.some(p=>p.name==='Вертикальная доска'));
 assert.equal(original.dim.w,9);
 assert.equal(original.levels.balcony,undefined);
 const ribbon=timberDesign('lookout',{...config,balcony:'ribbon'});
 assert.deepEqual(timberRoute(new URL(timberURL(ribbon),origin)).config,ribbon);
 const modern=buildTimberFrame(ribbon);
 assert.ok(modern.levels.balcony.width>1);
 assert.equal(modern.levels.domeWidth,original.levels.domeWidth);
 assert.equal(modern.levels.domeHeight,original.levels.domeHeight);
 assert.equal(modern.levels.domeLength,original.levels.domeLength);
 assert.deepEqual(modern.levels.rooms,original.levels.rooms);
 assert.equal(timberDesign('lookout',{profile:'radial',balcony:'ribbon'}).balcony,undefined);
 assert.equal(timberDesign('wing',{balcony:'ribbon'}).balcony,undefined);
});
