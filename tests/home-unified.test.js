import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueShape,sketchFacts,planFacts} from '../src/home-picker.js';
import {timberForms,timberDesign,timberRoute,timberURL} from '../src/timber-design.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {surfaces,clearance,stairStudy} from '../src/timber-checks.js';
import {catalogDesign} from '../src/house-catalog.js';
import {hd6Size} from '../src/house-shell.js';

test('HD6 reference and household observations',()=>{
 const {id,system}=catalogueShape('hd6'),root=catalogDesign(id,system).nodes[0];
 for(const k of ['w','l','h'])assert.equal(root[k],hd6Size[k]);
 const facts=planFacts({best:{upper:true,permanent:3,storageLitres:0}},{people:3,guests:1,bath:'tub'});
 assert.equal(facts.length,8);assert.match(facts[6],/шкаф/);assert.match(facts[7],/душ/);
});
for(const type in timberForms)test(type+' · furniture, paths and address',()=>{
 for(const interior of ['family','rest','work']){
  const c=timberDesign(type,{interior}),m=buildTimberFrame(c),room=m.levels.room;
  assert.deepEqual(timberRoute(new URL(timberURL(c),'http://localhost/')).config,c);
  assert.equal(sketchFacts(m).length,8);
  assert.ok(room&&!room.missing);assert.deepEqual(m.duplicates,[]);
  assert.deepEqual(m.joints.unresolved,[]);
  const faces=surfaces(m);
  for(const path of m.levels.openings)assert.deepEqual(clearance(path,faces).hits,[],path.name);
  for(const [i,a] of room.zones.entries())for(const b of room.zones.slice(i+1)){
   assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.z-b.z)>=(a.d+b.d)/2);
  }
 }
});
test('garage, second floor terrace and enclosed crown across glazing options',()=>{
 for(const [diameter,height] of [[4.3,2.95],[4.8,3.2]]){
  let fraction=0;
  for(const glass of ['private','balanced','open']){
   const m=buildTimberFrame({type:'lookout',diameter,height,glass,interior:'work'});
   const l=m.levels,s=surfaces(m);
   assert.ok(l.closedRoof&&l.room.y===l.roof);
   assert.deepEqual(l.studioCenter,[0,0]);
   const xs=l.domeOutline.map(([x])=>x);
   assert.ok(Math.abs(Math.max(...xs)+Math.min(...xs))<1e-8);
   assert.equal(l.openings.find(p=>p.name==='На террасу гостиной').from[1],height);
   assert.ok(l.glazingFraction>fraction);fraction=l.glazingFraction;
   assert.deepEqual(m.joints.unresolved,[]);
   assert.ok(stairStudy(l,s).minHead>2.2);
   for(const path of l.openings)assert.deepEqual(clearance(path,s).hits,[],path.name);
  }
 }
});
test('compact loft, balcony and convertible second room',()=>{
 const c=timberDesign('lookout',{interior:'library',extra:'yoga',study:true});
 const m=buildTimberFrame(c),l=m.levels;
 assert.deepEqual(timberRoute(new URL(timberURL(c),'http://localhost/')).config,c);
 assert.equal(l.sleepingPlaces,2);
 assert.ok(l.deckArea>18&&l.stairArea<6.3);
 assert.equal(l.upperSteps,14);
 assert.ok((l.upperShaft.x1-l.upperShaft.x0)*(l.upperShaft.front-l.upperShaft.back)<2);
 assert.ok(l.room.added.includes('Йога'));
 assert.ok(l.domeOutline.every(([x,z])=>Math.abs(x)<=4.5&&Math.abs(z)<=3.9));
 const faces=surfaces(m);
 for(const path of l.openings)assert.deepEqual(clearance(path,faces).hits,[],path.name);
});
test('new activities leave the passages free',()=>{
 for(const type in timberForms)for(const interior of ['library','art','yoga','tea','music','garden']){
  const m=buildTimberFrame({type,interior,extra:'family',places:2,pack:false});
  assert.ok(!m.levels.room.missing,type+' '+interior);
  assert.deepEqual(m.duplicates,[]);
  const faces=surfaces(m);
  for(const path of m.levels.openings)assert.deepEqual(clearance(path,faces).hits,[],type+' '+path.name);
 }
});

test('fitted wardrobes use real wall limits, clear approaches and sliding leaves',async()=>{
 const {fittedWardrobe,openWardrobe,disposeWardrobe}=await import('../src/timber-wardrobe.js');
 for(const type in timberForms){
  const m=buildTimberFrame({type,interior:'family'}),room=m.levels.room;
  const {wardrobe:w,y}=room;
  assert.ok(w&&w.gap<=.018,type);
  const [l,r,a,b]=w.box,[nx,nz]=w.face;
  const path={from:[(l+r)/2-nx*.33,y,(a+b)/2-nz*.33],to:[(l+r)/2+nx*1.13,y,(a+b)/2+nz*1.13],width:w.width,height:w.height};
  assert.deepEqual(clearance(path,surfaces(m)).hits,[],type);
  const root=fittedWardrobe(room),leaves=[];
  root.traverse(o=>{if(o.userData.slide)leaves.push(o)});
  assert.equal(leaves.length,2);
  for(const amount of [1,-1,0]){
   openWardrobe(root,amount);
   assert.equal(leaves.filter(o=>o.position.x!==o.userData.slide.home).length,Math.abs(amount));
  }
  disposeWardrobe(root);
 }
});

test('walk starts on a supported floor, with or without the furniture',async()=>{
 const {timberWalk}=await import('../src/timber-walk.js');
 for(const type in timberForms){
  const m=buildTimberFrame({type,interior:'family'});
  for(const floor of m.levels.closedRoof?['main','upper']:['main'])for(const interior of [false,true]){
   const site=timberWalk(m,floor,interior);
   assert.ok(site,type+' '+floor);
   const {x,z,eye}=site.pose;
   assert.equal(eye,site.y+1.62);assert.ok(site.clear(x,z));
   assert.ok(!site.clear(100,100));
   assert.ok([[.06,0],[-.06,0],[0,.06],[0,-.06]].some(([u,v])=>site.clear(x+u,z+v)),type);
  }
  if(m.levels.fixedBed)assert.equal(m.beams.filter(p=>p.name==='Матрас').length,1);
 }
});
test('independent furniture switches and extra zones survive a shared sketch URL',()=>{
 const c=timberDesign('wing',{interior:'family',extra:'rest',extra2:'library',style:'timber',variant:2,bed:false,kitchen:false,storage:false});
 assert.deepEqual(timberRoute(new URL(timberURL(c),'http://localhost/')).config,c);
 const r=buildTimberFrame(c).levels.room;
 assert.ok(!r.wardrobe&&!r.added.includes('кровать')&&!r.added.includes('кухонный модуль'));
});
