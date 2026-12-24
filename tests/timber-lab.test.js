import test from 'node:test';
import assert from 'node:assert/strict';
import {timberForms,profilesFor,timberLimits,timberDesign,fromReference,timberRoute,timberURL} from '../src/timber-design.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {partTriangles} from '../src/timber-mesh.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
import {clearance,surfaces,wingStudy,standingStudy,stairStudy} from '../src/timber-checks.js';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {dot,cross,sub} from '../src/geometry.js';

const url=path=>new URL(path,'http://localhost/editor.html');
const forms=Object.keys(timberForms);
const pairs=m=>otherRailIntersections(m.beams,m.beams.map(r=>{
 const s=partTriangles(r);
 return r.solid??{valid:true,pieces:[s],surfaces:s};
})).map(pair=>pair.map(i=>m.beams[i].id+' '+m.beams[i].name));

test('lab addresses restore only model inputs, without claiming normal or shared projects',()=>{
 assert.equal(timberRoute(url('?lab=toString')),null);
 assert.equal(timberRoute(url('?lab=lookout#project=v1.bad')),null);
 assert.equal(timberRoute(url('?shape=hd6')),null);
 const ref=buildFrame(catalogDesign('hd6')).dim.h;
 assert.equal(timberDesign('saucer').height,ref);
 assert.equal(fromReference('saucer',5.1827).height,5.1827);
 assert.equal(fromReference('lookout',ref).height,3);
 assert.equal(timberRoute(url('?lab=lookout&h=8')).config.height,3.2);
 for(const type of forms)for(const profile of profilesFor(type)){
  const c=timberDesign(type,{profile,split:true,length:4.15,diameter:8.6,height:4.4145});
  assert.deepEqual(timberRoute(url(timberURL(c,ref))),{config:c,reference:ref});
 }
});
for(const type of forms)test(type+' · real passages, face normals, duplicates, trimmed members and deck heights',()=>{
 for(const profile of profilesFor(type)){
  const m=buildTimberFrame({type,profile}),l=m.levels,s=surfaces(m);
  assert.deepEqual(m.duplicates,[]);
  assert.deepEqual(pairs(m),[]);
  assert.ok(m.bounds.flat().every(Number.isFinite));
  if(type==='lookout'){
   // The service pipes continue below the garage slab.
   assert.ok(Math.abs(m.bounds[1][0]+.445)<1e-6);
   assert.ok(m.beams.some(r=>r.kind==='concrete'&&r.a[1]===0));
  }else assert.ok(Math.abs(m.bounds[1][0])<1e-6);
  assert.ok(m.beams.length>20);
  assert.ok(l.openings.length);
  for(const path of l.openings)assert.deepEqual(clearance(path,s).hits,[],path.name);
  const keys=new Set();
  for(const p of m.panels){
   const key=p.p.map(v=>v.map(q=>Math.round(q*1e6)).join('/')).sort().join(';');
   assert.ok(!keys.has(key),p.id+' '+p.name);keys.add(key);
   const triangles=partTriangles({...p,thickness:0});
   let area=0;
   for(const [a,b,c] of triangles){
    const signed=dot(cross(sub(b,a),sub(c,a)),p.n)*.5;
    assert.ok(signed>1e-12,p.id+' '+p.name);
    area+=signed;
   }
   assert.ok(Math.abs(area-p.area)<1e-7&&p.error<1e-7,p.id);
  }
  if(l.accessPaths||l.stairPaths){
   assert.ok(m.steelProfiles.count>0&&m.steelProfiles.maxWidth<250);
   assert.deepEqual(m.steelProfiles.scenarios.map(s=>s.over),[0,0,0]);
   const stairs=stairStudy(l,s);
   assert.ok(stairs.samples>=48&&stairs.minHead>2.2&&stairs.maxError<1e-6);
  }
  if(type==='saucer'){
   assert.equal(l.shellBottom,2);
   assert.ok(Math.abs(l.shellTop-l.shellBottom-m.config.height)<1e-8);
   assert.equal(l.floor,l.threshold);
   const glass=m.panels.filter(f=>f.kind==='glass');
   assert.equal(glass.length,profile==='fine'?50:30);
   assert.ok(glass.every(f=>f.p.length===3));
   assert.deepEqual(m.stock.scenarios.map(h=>h.over),{crown:[30,22,22],radial:[30,14,14],fine:[0,0,0]}[profile]);
   assert.equal(m.stock.unknown,m.panels.filter(p=>p.kind==='metal'&&p.sheet.folded===null).length);
   const guards=m.panels.filter(p=>p.name==='Глухой борт лестницы');
   assert.ok(guards.length>=l.stairCount*2&&guards.every(p=>p.kind==='metal'&&Math.max(p.sheet.width,p.sheet.folded??0)<1200));
   assert.ok(l.clearWidth>1.06&&l.innerGoing>.25&&l.servicePath.length>=3);
   if(profile==='crown'){
    const courses=['Плечо TRIA','Переход к вершине TRIA','Вершина TRIA'].map(name=>m.panels.filter(p=>p.name===name));
    assert.deepEqual(courses.map(c=>c.length),[15,5,5]);
    const avg=c=>c.reduce((sum,p)=>sum+p.area,0)/c.length;
    assert.ok(avg(courses[0])<avg(courses[1])&&avg(courses[1])<avg(courses[2]));
   }
  }
  if(type==='wing'&&profile==='radial'){
   const {standing,joint,extension}=wingStudy(m,s);
   assert.ok(standing>14.7&&standing<15&&Math.abs(standing+extension-20)<1e-6);
   assert.ok(joint.clearWidth>2.4&&joint.clearHeight>2.1);
  }
  if(type==='garden')assert.equal(clearance(l.transition,s).hits.length>0,l.closed);
  if(type==='lookout'){
   if(l.closedRoof){
    const ref=buildFrame(catalogDesign('hd6'));
    assert.equal(l.domeWidth,ref.dim.w);
    assert.equal(l.domeLength,ref.dim.l);
    assert.equal(l.domeHeight,ref.dim.h);
    assert.ok(m.stock.count>0);
   }else assert.equal(m.stock.count,0);
   assert.ok(!m.panels.some(p=>p.kind==='glass'&&/поруч|бортик|ограж|перил|лестниц/i.test(p.name)));
   assert.ok(m.beams.concat(m.panels).some(r=>r.service));
   assert.ok(Math.abs(l.plan-69.2)<1e-7&&l.garden>l.plan/2);
   assert.ok(l.terrace<l.deckArea&&Math.abs(l.terrace-l.freeArea-l.furnitureArea)<1e-6);
   assert.ok(l.roof===2*l.floor&&Math.abs(l.rise*l.lowerSteps+l.upperRise*l.upperSteps-l.roof)<1e-8);
   const park=l.openings[1];
   assert.deepEqual(clearance({...park,from:[park.from[0],.005,5.4]},s.filter(t=>t.part.kind!=='door')).hits,[]);
  }
  if(type==='bridge'){
   const study=standingStudy(m,s);
   assert.ok(study.standing>61&&study.standing<65);
   assert.ok(study.standing<standingStudy(m,s.filter(t=>t.part.p)).standing);
   assert.ok(l.openings.slice(0,2).every(o=>clearance(o,s).clearWidth>=1.8));
  }
 }
});

test('split metal keeps cells, area and clear portal. Each seam is supported',()=>{
 for(const type of ['saucer','wing','bay','wings','court']){
  const a=buildTimberFrame({type}),b=buildTimberFrame({type,split:true});
  assert.ok(b.divided.length>0&&b.stock.scenarios[0].over===0);
  assert.equal(b.beams.filter(r=>r.batten).length,b.stock.count-a.stock.count);
  assert.deepEqual(pairs(b),[]);
  for(const id of b.divided){
   const p=a.panels.find(q=>q.id===id);
   const pieces=b.panels.filter(q=>q.cell===p.cell);
   assert.ok(Math.abs(p.area-pieces.reduce((v,q)=>v+q.area,0))<1e-7);
   assert.ok(pieces.every(q=>Math.abs(p.cellSpan-q.cellSpan)<1e-7));
  }
  const s=surfaces(b);
  for(const path of b.levels.openings)assert.deepEqual(clearance(path,s).hits,[]);
 }
});

test('parameter bounds keep entrances clear and bodies supported',()=>{
 for(const type of forms)for(const i of [0,1]){
  const values=Object.fromEntries(Object.entries(timberLimits(type)).map(([key,v])=>[key,v[i]]));
  for(const profile of profilesFor(type)){
   const m=buildTimberFrame({type,profile,...values}),s=surfaces(m);
   for(const o of m.levels.openings)assert.deepEqual(clearance(o,s).hits,[],[type,profile,o.name].join('/'));
   assert.deepEqual(m.duplicates,[]);
   assert.deepEqual(pairs(m),[],[type,profile,i].join('/'));
  }
 }
});

test('largest split lens · seam battens stay beneath the threshold',()=>{
 for(const profile of profilesFor('saucer')){
  const m=buildTimberFrame({type:'saucer',profile,diameter:12,height:6.4,split:true});
  const s=surfaces(m);
  assert.deepEqual(clearance(m.levels.openings[0],s).hits,[]);
  assert.deepEqual(pairs(m),[]);
  assert.ok(m.beams.some(r=>r.ceiling!==undefined));
  for(const r of m.beams)if(Number.isFinite(r.ceiling))
   assert.ok(partTriangles(r).flat().every(p=>p[1]<=m.levels.floor-.04+1e-7));
 }
});

test('steep split half shell · seam battens are scribed to the edge rib',()=>{
 for(const [diameter,height] of [[6,6.4],[10,5.18],[10,6.4]]){
  const m=buildTimberFrame({type:'wing',diameter,height,split:true});
  assert.deepEqual(pairs(m),[]);
  assert.equal(m.stock.scenarios[0].over,0);
  for(const path of m.levels.openings)assert.deepEqual(clearance(path,surfaces(m)).hits,[]);
 }
});
