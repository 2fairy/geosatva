import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTimberFrame} from '../src/timber-model.js';
import {timberRoute,timberURL} from '../src/timber-design.js';
import {roomEdition} from '../src/room-editions.js';
import {timberWalk} from '../src/timber-walk.js';
import {surfaces,clearance,stairStudy} from '../src/timber-checks.js';
import {roomEnvelope} from '../src/timber-mesh.js';

test('court · a continuous furnished terrace and two banks of three sliding lights',()=>{
 for(const i of [0,1]){
  const m=buildTimberFrame(roomEdition('court',i)),l=m.levels,d=l.sunDeck;
  assert.equal(d.opened,!!i);
  assert.equal(2*d.half,12.1);
  assert.ok(Math.abs(d.front-d.back-2.4)<1e-8);
  assert.ok(Math.abs(l.clearLength-5)<1e-8);
  const glass=m.panels.filter(p=>p.name.endsWith('стекло террасы'));
  assert.equal(glass.length,6);
  for(const s of [-1,1]){
   const group=glass.filter(p=>s*p.p[0][0]>0);
   assert.equal(new Set(group.map(p=>p.p[0][2])).size,3);
   const xs=group.flatMap(p=>p.p.map(q=>q[0]));
   assert.ok(i?Math.max(...xs)-Math.min(...xs)<1.1:Math.max(...xs)-Math.min(...xs)>2.9);
  }
  const {clear}=timberWalk(m,'main',true);
  assert.equal(clear(d.exit,d.back),!!i);
  assert.equal(clear(d.half-.36,d.back+1.2),false);
  for(let n=-104;n<=104;n++)assert.ok(clear(n/20,d.back+1.2));
  const exit=l.openings.find(p=>p.name==='Сквозной выход на летнюю террасу');
  assert.equal(!!exit,!!i);
  if(i){
   assert.ok(d.clear>1.92);
   const result=clearance(exit,surfaces(m).concat(roomEnvelope(m)));
   assert.deepEqual(result.hits,[]);
   assert.ok(Math.abs(result.clearWidth-d.clear)<1e-6);
   for(let j=-10;j<=20;j++)assert.ok(clear(d.exit,d.back+j*.05));
  }
 }
});

test('court · the sash override survives sharing, including the shortest and longest wings',()=>{
 for(const length of [3,5])for(const sliders of ['open','closed']){
  const m=buildTimberFrame({...roomEdition('court',0),length,sliders});
  assert.deepEqual(timberRoute(new URL(timberURL(m.config),'http://localhost/')).config,m.config);
  assert.equal(m.levels.sunDeck.opened,sliders==='open');
  assert.deepEqual(m.duplicates,[]);
  const faces=surfaces(m).concat(roomEnvelope(m));
  for(const o of m.levels.openings)assert.deepEqual(clearance(o,faces).hits,[],o.name);
 }
});

test('lookout · the open rail follows three edges and keeps the landing free',()=>{
 for(const height of [2.95,3.2]){
  const m=buildTimberFrame({...roomEdition('lookout',1),height});
  const {roof:y,upperShaft:q}=m.levels;
  const cap=m.beams.filter(r=>r.name==='Поручень проёма в купол');
  assert.equal(cap.length,3);
  assert.ok(cap.every(p=>p.width===.036&&p.depth===.03&&p.a[1]>y+1));
  assert.ok(!m.panels.some(p=>p.name==='Борт студии'));
  assert.ok(!m.beams.some(p=>p.name.includes('борт площадки')&&p.a[1]>=y));
  const rods=m.beams.filter(p=>p.name==='Балясина проёма в купол');
  assert.ok(rods.length>40&&rods.every(p=>p.width===.006&&p.a[1]===y&&
   (p.a[0]<q.x0||p.a[0]>q.x1||p.a[2]>q.front)));
  const faces=surfaces(m).concat(roomEnvelope(m));
  assert.ok(stairStudy(m.levels,faces).minHead>2.2);
  for(const o of m.levels.openings)assert.deepEqual(clearance(o,faces).hits,[],o.name);
 }
});
