import test from 'node:test';
import assert from 'node:assert/strict';
import {exampleDesign,linkedShape} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {projectExample} from '../src/space-use.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy,referenceCells} from '../src/space-windows.js';
import {mean,dist} from '../src/geometry.js';
import {intersects} from '../src/space-footprint.js';
import {overlaps} from '../src/space-zones.js';

function fixture(key){
 const linked=linkedShape(key),sample=projectExample(linked?'16':String(key));
 const design=linked??exampleDesign(sample),model=buildFrame(design);
 const opt=normalizeAccessories(design.accessories),portal=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 try{
  const entry=spaceEntry({entryPreview:portal,glassCells:new Set()});
  const solve=(settings={},door={})=>spaceStudy(model,{...sample.settings,...settings},{...entry,...door});
  return {model,entry,solve,opt,seat:portal.userData.seat};
 }finally{
  for(const root of [portal,portal?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 }
}

function checkGroups(model,entry,plan){
 const {cells,area,groups}=plan.windows;
 const faces=new Map(model.faces.map(f=>[f.faceKey,f]));
 const glazed=[...cells].map(id=>faces.get(id));
 assert.ok(area>0&&Number.isFinite(area));
 assert.ok(glazed.every(f=>!f.trimmed&&!f.bottom&&!f.skirt&&!entry.entryCells.has(f.faceKey)));
 assert.ok(glazed.every(f=>f.kind===({zome:'diamond',tria:'triangle',hexa:'hex'})[model.system]));
 assert.deepEqual(new Set(groups.flatMap(g=>g.keys)),cells);
 for(const {keys} of groups)for(const [i,id] of keys.entries()){
  const p=faces.get(id).p;
  assert.ok(!i||keys.slice(0,i).some(k=>faces.get(k).p.filter(q=>p.some(v=>dist(q,v)<1e-5)).length===2),id);
 }
 if(plan.best){
  assert.ok(plan.cells.length>=2&&plan.cells.every(q=>!cells.has(q.key)));
  if(plan.best.upper)assert.ok(!plan.bands.windows.some(w=>overlaps(w,plan.best.deckBox)));
 }
 return glazed;
}
for(const id of [24,26,27])test('automatic glazing respects the actual entrance and use · #'+id,()=>{
 const {model,entry,solve}=fixture(id),wide=solve();
 assert.ok(wide.best&&wide.windows.auto);
 const faces=checkGroups(model,entry,wide),panes=faces.map(f=>mean(f.p));
 assert.ok(wide.windows.area>14);
 assert.ok(wide.windows.groups.filter(g=>g.keys.length>=3).length>=2);
 assert.ok(panes.some(([x])=>x<-2)&&panes.some(([x])=>x>2));
 if(id===27){
  assert.ok(panes.reduce((v,p)=>v+p[1],0)/panes.length>2.1);
  assert.ok(panes.some(([,y])=>y>3));
 }
 const day=solve({windows:'day'});
 assert.ok([...day.glass].every(k=>wide.glass.has(k)));
 assert.ok(day.windows.area<wide.windows.area);
 const [supply,heat]=wide.glass,held=solve({supply,heat});
 assert.ok(!held.glass.has(supply)&&!held.glass.has(heat));
 const reference=solve({windows:'reference'});
 assert.deepEqual(reference.glass,referenceCells(model,entry));
 const manual=new Set([supply,...entry.entryCells]);
 assert.deepEqual(solve({},{manual:true,glass:manual}).glass,new Set([supply]));
 assert.deepEqual(solve({},{manual:true,glass:new Set()}).glass,new Set());
});
for(const key of ['zd7','td6','tria-wings','zome-duet'])test('gallery facade remains glazed with or without a fitted interior · '+key,()=>{
 const {model,entry,solve}=fixture(key),plan=solve();
 assert.ok(plan.windows?.auto);
 const glazed=checkGroups(model,entry,plan);
 assert.ok(plan.windows.area>10);
 for(const part of model.parts)assert.ok(glazed.filter(f=>f.id===part.id).length>=4);
 assert.ok(glazed.filter(f=>f.n[2]>.2).length>=4);
});
test('kids and main room have matching linked groups around the Duo entrance',()=>{
 const {model,entry,solve,opt,seat}=fixture(11),plan=solve();
 assert.equal(opt.approach,'stairs');
 assert.ok(Math.abs(entry.yaw)<.6 && seat<.13,'Door rests on the visible front bay with a shallow reveal');
 assert.equal(opt.openingWidth,1.10);
 assert.equal(plan.best.unplaced,0);
 assert.equal(plan.annex.mode,'kids');
 const faces=checkGroups(model,entry,plan);
 const [a,b]=model.parts,front=faces.map(f=>mean(f.p)).filter(([,,z])=>z>1.8);
 assert.ok(front.length>=8);
 for(const [x,y,z] of front)assert.ok(front.some(p=>dist(p,[a.x+b.x-x,y,z])<1e-4),[x,y,z].join(','));
 assert.ok(plan.annex.windowPanels.some(q=>q.z<-.5));
});
test('Duo mirrors a blocked entrance pane around the loft and keeps explicit services clear',()=>{
 const {model,entry,solve}=fixture(11);
 const [left,right]=model.parts;
 const positions=new Map(model.faces.map(f=>[f.faceKey,mean(f.p)]));
 const original=solve();
 const groups=plan=>plan.windows.groups.filter(g=>g.kind==='entrance');
 const [main,kids]=groups(original);
 assert.ok(original.best.loft.extension);
 for(const settings of [{supply:main.keys.at(-1)},{heat:kids.keys.at(-1)},{seed:1},{seed:6}]){
  const plan=solve(settings),[a,b]=groups(plan);
  checkGroups(model,entry,plan);
  assert.ok(a.keys.length>=4);
  assert.equal(a.keys.length,b.keys.length);
  assert.ok(plan.best.hammock.area>2);
  assert.ok(!plan.windows.cells.has(settings.heat)&&!plan.windows.cells.has(settings.supply));
  for(const [i,key] of a.keys.entries()){
   const [x,y,z]=positions.get(key);
   assert.ok(dist(positions.get(b.keys[i]),[left.x+right.x-x,y,z])<1e-4);
  }
  if(settings.heat||settings.supply)assert.equal(plan.best.hammock.area,original.best.hammock.area);
 }
});
test('office cabinets flank the approach, leaving the central rear bay clear',()=>{
 const {model,entry,solve}=fixture(25),plan=solve();
 checkGroups(model,entry,plan);
 const cabinets=plan.best.items.filter(q=>q.kind==='wall');
 assert.equal(plan.best.places,2);
 assert.equal(cabinets.length,2);
 for(const side of [-1,1])assert.ok(cabinets.some(q=>side*q.x>1&&q.z>0));
 assert.ok(plan.windowPanels.some(q=>Math.abs(q.x)<.4&&q.z<-2&&q.y<1.6));
});
test('hanging plants receive one linked roof opening above the trays',()=>{
 const {model,entry,solve}=fixture(28),plan=solve();
 checkGroups(model,entry,plan);
 const sky=plan.windows.groups.filter(q=>q.kind==='skylight');
 assert.equal(sky.length,1);
 assert.ok(plan.best.gantry.daylight.fraction>=.6);
});
for(const id of [18,22,23])test('pool bands respect the built entrance and the private sauna · #'+id,()=>{
 const {model,entry,solve}=fixture(id),plan=solve();
 checkGroups(model,entry,plan);
 assert.ok(plan.windows.groups.some(g=>g.kind==='skylight'&&g.keys.length));
 assert.ok(plan.windowPanels.some(q=>q.y>=2.1&&q.y<plan.bands.profile.peak*.7));
 const sauna=plan.best.sauna;
 for(const {key,p} of sauna?.section?.patches??[])if(p.some(q=>q[2]<sauna.h))assert.ok(!plan.glass.has(key));
});
test('reading room uses the inner ring for a shared reference island and keeps four seats',()=>{
 const {model,entry,solve}=fixture(26),plan=solve(),c=plan.best;
 checkGroups(model,entry,plan);
 assert.equal(c.places,4);assert.equal(c.unplaced,0);
 const index=c.items.find(i=>i.role==='atlas');
 assert.ok(index&&Math.hypot(index.x,index.z)<2.1,'central browsing island');
 assert.ok(index.w>2&&index.d>.93&&index.h<1.6&&!index.seats);
 assert.ok(c.items.filter(i=>i.kind==='wall'&&!i.role).length>=6);
 checkRoutes(plan);
});
test('TD7 sound studio has three distinct stations with clear approaches',()=>{
 const {model,entry,solve}=fixture(24),plan=solve(),c=plan.best;
 checkGroups(model,entry,plan);
 assert.equal(c.places,3);assert.equal(c.unplaced,0);
 assert.deepEqual(c.items.filter(i=>i.kind==='station').map(i=>i.role).sort(),['console','drums','vocal']);
 const desk=c.items.find(i=>i.role==='console');
 assert.ok(Math.hypot(desk.x,desk.z)<2.15);
 assert.ok(desk.w>=2.36&&desk.d>=1.94);
 checkRoutes(plan);
});
function checkRoutes(plan){
 const c=plan.best;
 assert.equal(c.walk.unusable,false);
 for(const q of c.items){
  if(q.kind==='divider')continue;
  assert.ok(q.approach&&q.route);
  for(const other of c.items)if(q!==other){
   assert.equal(intersects(q,other,.02),false);
   assert.equal(intersects(q.route,other,.015),false);
   if(q.turn)assert.equal(intersects(q.turn,other,.015),false);
  }
 }
}

import {programmeModel} from '../src/space-program-model.js';
import {programmeViews} from '../src/space-program-views.js';
for(const [id,views] of [[24,['music','drums','vocal']],[26,['atlas']]]){
 test('light suspension lands on six opaque nodes and each station has a view · #'+id,()=>{
  const plan=fixture(id).solve(),root=programmeModel(plan);
  try{
   const rig=root.children.find(q=>q.userData.suspension)?.userData.suspension;
   assert.ok(rig&&rig.height>2.5);
   assert.equal(new Set(rig.supports.map(p=>p.join(','))).size,6);
   for(const p of rig.supports){
    assert.ok(p[1]>rig.height+.35);
    assert.ok(plan.shell.triangles.some(t=>!t.virtual&&!t.fragment&&!plan.glass.has(t.key)&&t.p.includes(p)));
   }
   const cameras=programmeViews(plan).views;
   for(const name of views)assert.ok(cameras['use-'+name]?.eye.every(Number.isFinite),name);
  }finally{root.traverse(o=>o.geometry?.dispose())}
 });
}

test('studio and library keep their horizontal framing when the panel narrows the stage',async()=>{
 const {roomPerspective}=await import('../src/editor-flow.js');
 for(const id of [24,26]){
  const pose=programmeViews(fixture(id).solve()).views.entry;
  const scale=degree=>Math.tan(degree*Math.PI/360);
  assert.equal(pose.aspect,1.5);
  assert.equal(roomPerspective(pose.fov,1.5,pose.aspect),pose.fov);
  const target=scale(pose.fov)*1.5;
  for(const ratio of [1.32,1.1]){
   const fov=roomPerspective(pose.fov,ratio,pose.aspect);
   assert.ok(Math.abs(scale(fov)*ratio-target)<.00001);
  }
  assert.ok(roomPerspective(pose.fov,.44,pose.aspect)<=108);
 }
 assert.equal(roomPerspective(77,1.12),77);
});

test('studio honours explicit dividers without replacing instruments with chairs',()=>{
 const plan=fixture(24).solve({screens:'private'});
 assert.ok(plan.best.dividers>=1);
 assert.ok(plan.best.items.some(q=>q.role==='vocal'));
 checkRoutes(plan);
});
