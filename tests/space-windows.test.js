import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshBasicMaterial} from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {circulation} from '../src/space-circulation.js';
import {spaceStudy} from '../src/space-windows.js';
import {spacePlan,spaceEntry} from '../src/space-plan.js';
import {area,cutBox} from '../src/space-contours.js';
import {clip,section} from '../src/room-envelope.js';
import {overlaps,deckTop} from '../src/space-zones.js';
const design=catalogDesign('hd6'),m=buildFrame(design);
const original=new Set(m.faces.filter(f=>f.referenceWindow).map(f=>f.faceKey));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
function actualEntry(){
 const opt=normalizeAccessories(design.accessories),material=new MeshBasicMaterial();
 const materials=Object.fromEntries(['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
 const door=buildEntry(deckPlan(m,opt.deck),opt,materials,m.faces,m);
 try{return spaceEntry({entryPreview:door,glassCells:new Set()})}
 finally{
  for(const node of [door,door?.userData.portal])node?.traverse(o=>o.geometry?.dispose());
  material.dispose();
 }
}
const withPorch=actualEntry();
const hex=k=>m.faces.find(f=>f.faceKey===k);
function connected(a,b){
 return hex(a).p.filter(p=>hex(b).p.some(q=>p.every((v,i)=>Math.abs(v-q[i])<1e-6))).length===2;
}
test('a seated view through adjacent hexagons can use only the low, unoccupied loft margin',()=>{
 for(const [seed,variant=0] of [[5],[0],[3],[14],[5,1]]){
  const opt={seed,variant};
  const plain=spacePlan(m,opt,withPorch);
  const p=spaceStudy(m,opt,withPorch),c=p.best;
  const low=p.windowPanels.filter(w=>w.y<2.1);
  assert.ok(low.length>=2,'seed '+seed+' variant '+variant+' needs a second low panel');
  const first=low.find(a=>low.some(b=>a!==b&&connected(a.id,b.id)));
  assert.ok(first);
  for(const w of low){
   assert.equal(w.seated,true);
   assert.ok(section(p.shell.triangles.filter(t=>t.key===w.id),1,1.15).length>=2);
  }
  assert.equal(p.glass.size,8);
  assert.equal(c,p.variants[variant]);
  assert.equal(p.rotation,plain.rotation);
  for(const k of ['landing','stair','bed','extraBeds','kitchen','capacity','level','sofaBed'])assert.deepEqual(c[k],plain.best[k]);
  const loss=ring=>c.flue?.hole?area(cutBox(ring,c.flue.hole)):0;
  assert.ok(Math.abs(c.upperArea+loss(c.usable)-plain.best.upperArea)<1e-7);
  assert.ok(Math.abs(c.highArea+loss(c.high)-plain.best.highArea)<1e-7);
  // Compare identical furniture before adding the optional tea return.
  const day=circulation(p,c);
  assert.ok(Math.abs(p.standingArea-day.pockets+c.upperArea+loss(c.usable)-plain.useArea)<1e-7);
  assert.ok(Math.abs(p.useArea-(p.standingArea-c.walk.pockets+c.upperArea))<1e-7);
  assert.ok(area(c.deckShape)<=area(plain.best.deckShape)+1e-7);
  assert.ok(!p.bands.windows.some(w=>overlaps(w,c.deckBox)));
  assert.equal(c.loft.posts.length,plain.best.loft.posts.length);
  for(const part of [...c.loft.posts,...c.loft.beams]){
   const [l,r,a,b]=part.box;
   assert.ok(area(cutBox(c.deckShape,part.box))>=(r-l)*(b-a)-1e-7);
   assert.ok(!p.bands.windows.some(w=>overlaps(w,part.box)));
  }
  for(const post of c.loft.posts)assert.ok(c.occupied.includes(post.box));
  assert.equal(c.walk.unusable,false);
  if(seed===5&&variant===1){
   const sky=p.windows.groups.find(g=>g.kind==='sleep');
   assert.ok(sky?.keys.some(id=>p.windowPanels.some(w=>w.id===id&&w.y>deckTop+.56)));
   assert.ok(c.loft.span<plain.best.loft.span);
   assert.equal(day.reachable,plain.best.walk.reachable);
  }
  assert.ok(p.windows.groups.every(g=>g.keys.every((k,i)=>!i||g.keys.slice(0,i).some(n=>connected(k,n)))));
 }
});
test('a sofa facing the kitchen retains a lateral pair of low hexagons in both glazing modes',()=>{
 const day=spaceStudy(m,{cinema:true},withPorch),wide=spaceStudy(m,{cinema:true,windows:'wide'},withPorch);
 const side=spaceStudy(m,{},withPorch),extra=spaceStudy(m,{windows:'wide'},withPorch);
 assert.equal(day.best.sofa.facing,'kitchen');
 assert.equal(side.best.sofa.facing,'wall');
 assert.deepEqual([side.glass.size,extra.glass.size],[8,13]);
 assert.ok([...side.glass].every(id=>extra.glass.has(id)));
 assert.deepEqual([day.glass.size,wide.glass.size],[8,13]);
 assert.ok([...day.glass].every(id=>wide.glass.has(id)));
 for(const p of [day,wide]){
  const {cinema,deckShape}=p.best;
  assert.ok(cinema?.projector);
  const {center:[x,,z],width,projector:[u,,v]}=cinema,half=width/2+.058;
  const cassette=[x-half,x+half,z-.017,z+.037],mount=[u-.15,u+.15,v-.12,v+.12];
  for(const [l,r,a,b] of [cassette,mount])
   assert.ok(area(cutBox(deckShape,[l,r,a,b]))>=(r-l)*(b-a)-1e-7);
 }
 const {seatBox:[l,r,a],livingSide:s}=day.best;
 const low=day.windowPanels.filter(w=>w.seated&&w.y<2.1);
 assert.ok(low.length>=2&&connected(low[0].id,low[1].id));
 for(const w of low){
  assert.ok(day.windows.groups.find(g=>g.kind==='living').keys.includes(w.id));
  assert.ok(s*(w.x-(l+r)/2)>0);
  const sight=section(day.shell.triangles.filter(t=>t.key===w.id),1,1.15);
  assert.ok([.2,.5,.8].some(t=>sight.some(([x,,z])=>Math.hypot(x-l-t*(r-l),z-a-.28)<=3)));
 }
});
test('service centres remain on visible solid panels, clear of the wet room, stove, stair and wardrobe',()=>{
 for(const seed of [0,2,9]){
  const p=spaceStudy(m,{seed,windows:'wide'},withPorch),c=p.best;
  assert.ok(p.cells.length>=2);
  const blocks=[c.bathBox,c.stair,c.stove?.box,...c.wardrobe.sections.map(q=>q.box),c.tech,c.kitchenBox].filter(Boolean);
  for(const {key,p:[x,z],y} of p.cells){
   assert.ok(!p.glass.has(key)&&!withPorch.entryCells.has(key));
   const center=[x-.12,x+.12,z-.12,z+.12];
   if(y<2.1)assert.ok(!blocks.some(box=>overlaps(box,center)),key);
   if(y>2)assert.ok(!overlaps(c.deckBox,center),key);
   const points=[...new Set(p.shell.triangles.filter(t=>t.key===key).flatMap(t=>t.p))];
   const mean=points.reduce((s,v)=>s+v[1]/points.length,0);
   assert.ok(Math.abs(mean-y)<1e-6);
  }
 }
});
test('a pantry conflict keeps the extra pane opaque, and a user-selected service point survives wider glazing',()=>{
 const tight=spaceStudy(m,{seed:2},withPorch);
 const [l,r,a,b]=tight.best.bays.find(b=>b.name==='pantry').box;
 const blocked=tight.shell.triangles.filter(t=>{
  const strip=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  return clip(strip,1,2.1,-1).length;
 });
 assert.ok(blocked.some(t=>hex(t.key)?.kind==='hex'));
 assert.ok(blocked.every(t=>!tight.glass.has(t.key)));
 assert.ok(tight.windowPanels.some(w=>w.seated));
 // On this layout the wider group normally takes a real, visible
 // service centre. Other seeds can legitimately have no such conflict.
 const day=tight,wide=spaceStudy(m,{seed:2,windows:'wide'},withPorch);
 assert.equal(wide.glass.size,13);
 const supply='1/0/15';
 assert.ok(day.cells.some(o=>o.key===supply)&&wide.glass.has(supply));
 const next=spaceStudy(m,{seed:2,windows:'wide',supply},withPorch);
 assert.ok(!next.glass.has(supply)&&next.cells.some(o=>o.key===supply));
 assert.ok([...day.glass].every(k=>wide.glass.has(k)));
});
test('daylight is grouped on actual six-sided cassettes with no entry, roof slab or panel service conflicts',()=>{
 for(const seed of [0,1,3,7,9]){
  const p=spaceStudy(m,{seed},entry);
  assert.ok(p.best);
  assert.ok(p.glass.size>=5&&p.glass.size<=12,String(p.glass.size));
  assert.ok([...p.glass].every(k=>m.faces.some(f=>f.faceKey===k&&f.kind==='hex'&&f.p.length===6)));
  assert.ok(!p.best.upper||!p.bands.windows.some(w=>overlaps(w,p.best.deckBox)));
  assert.ok(p.cells.every(c=>!p.glass.has(c.key)));
  const [first,second,third]=p.glass;
  const changed=spaceStudy(m,{seed,supply:first,heat:second},{...entry,entryCells:new Set([third])});
  for(const key of [first,second,third])assert.ok(!changed.glass.has(key));
 }
});
test('a wider view preserves geometry, generated selections are reproducible, manual and original modes win',()=>{
 const day=spaceStudy(m,{},entry),wide=spaceStudy(m,{windows:'wide'},entry);
 assert.deepEqual(day.glass,spaceStudy(m,{},entry).glass);
 assert.deepEqual(day.best.bed,wide.best.bed);
 assert.ok(wide.glass.size>day.glass.size);
 assert.ok([...day.glass].every(k=>wide.glass.has(k)));
 assert.ok(day.windows.groups.some(g=>g.keys.length>=3));
 assert.deepEqual(spaceStudy(m,{windows:'reference'},entry).glass,original);
 for(const glass of [new Set(),new Set(['1/0/1']),original]){
  const p=spaceStudy(m,{windows:'wide'},{...entry,manual:true,glass});
  assert.deepEqual(p.glass,glass);
 }
 assert.deepEqual(original,new Set(m.faces.filter(f=>f.referenceWindow).map(f=>f.faceKey)));
});
