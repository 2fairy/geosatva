import test from 'node:test';
import assert from 'node:assert/strict';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {projectExample} from '../src/space-use.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {houses,interiors} from '../src/showcase.js';
import {diagram} from '../src/space-diagram.js';
import {planSvg,planPdf} from '../scripts/project-plans.mjs';
import {drawing} from '../scripts/project-plan-drawing.mjs';

function example(id){
 const item=[...houses,...interiors].find(q=>q.id===id);
 const sample=projectExample(String(item.example)),design=exampleDesign(sample);
 const model=buildFrame(design),opt=normalizeAccessories(design.accessories);
 const portal=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 try{
  const entry=spaceEntry({entryPreview:portal,glassCells:new Set()});
  const plan=spaceStudy(model,sample.settings,entry);
  assert.ok(plan.best);
  return {item,plan,model};
 }finally{
  for(const root of [portal,portal?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 }
}

async function vectorPdf(input,pages){
 const bytes=await planPdf(input);
 assert.ok(bytes instanceof Uint8Array);
 const data=Buffer.from(bytes).toString('latin1');
 assert.match(data,/^%PDF-/);
 assert.equal(data.match(/\/Type \/Page\b/g)?.length,pages);
 assert.match(data,/\/FontFile2/);
 assert.doesNotMatch(data,/\/Subtype \/Image\b|\bNaN\b|\bInfinity\b/);
}
test('Catalogue uses the editor footprint and real loft, with safe bilingual inline markup',async()=>{
 const q=example('glade'),{plan}=q;
 const ground=drawing(plan),loft=drawing(plan,'loft');
 const source=diagram(plan,'plan',null,null,plan.settings,ru=>ru,'living');
 assert.ok(source.includes(plan.shell.floor.join(' ')));
 assert.deepEqual(ground.floors[0],plan.shell.floor);
 assert.deepEqual(loft.measure,plan.best.deckShape);
 assert.equal(ground.door.width,plan.opening.width);
 assert.ok(ground.marks.some(m=>m.key==='stair'));
 for(const mark of ground.marks)assert.ok(Math.hypot(...mark.p)<4,mark.key+' label outside the room');
 assert.ok(loft.marks.some(m=>m.key==='bed'));
 const item={...q.item,title:['Дом <script> & "тест"','Home & "garden"']};
 const ru=planSvg({...q,item}),en=planSvg({...q,item},true);
 assert.match(ru,/Антресоль/);
 assert.match(ru,/data-kind="etch"/);
 assert.match(ru,/font-family="Manrope, sans-serif"/);
 assert.doesNotMatch(ru+en,/Caveat|Helvetica|Arial/);
 assert.match(ru,/&lt;script&gt; &amp; /);
 assert.match(en,/Loft/);
 assert.doesNotMatch(en,/[а-яё]/i);
 assert.doesNotMatch(ru+en,/\s(?:id|class|href|on\w+)=|<script|NaN|undefined|Infinity|url\(/);
 await vectorPdf(q,2);
});
test('Joined homes use the same second-room coordinates, furniture and passage as spaceStudy',()=>{
 const {plan}=example('pair'),view=drawing(plan);
 assert.deepEqual(view.floors[1],plan.annex.shell.floor.map(plan.annexTransform.toMain));
 assert.deepEqual(view.marks.find(m=>m.key==='link').p,plan.link.end);
 assert.equal(view.marks.find(m=>m.key==='annex-bed').count,plan.annex.beds.length);
 assert.ok(view.shapes.some(s=>s.kind==='passage'));
 const f=plan.best.familyBath;
 assert.ok(f);
 const svg=diagram(plan,'plan',null,null,plan.settings,ru=>ru,'bath');
 for(const [key,centre] of [['wc',f.wcCenter],['shower',f.showerHead],['basin',f.basinCenter]]){
  assert.deepEqual(view.marks.find(m=>m.key===key)?.p,centre);
  assert.ok(svg.includes('data-wet="'+key+'"'));
 }
 assert.equal(view.shapes.filter(s=>s.kind==='wet-door').length,2);
 const loft=drawing(plan,'loft');
 assert.equal(loft.marks.find(m=>m.key==='net')?.detail,'2,28 × 1,15 м');
 const web=loft.shapes.filter(s=>s.kind==='web');
 assert.ok(web.length>150);
 const [l,r,a,b]=plan.best.hammock.nets[0].box;
 assert.ok(web.every(({p})=>p.every(([x,z])=>x>=l&&x<=r&&z>=a&&z<=b)));
 assert.ok(web.some(({p:[[x,z],[u,v]]})=>Math.abs(x-u)>.01&&Math.abs(z-v)>.01));
 assert.equal(view.marks.some(m=>m.key==='bath'),false);
});
test('Pool drawing follows the two hexagons, water steps and actual sauna outline',async()=>{
 const q=example('water'),p=q.plan.best.items[0].pool,view=drawing(q.plan);
 assert.deepEqual(view.shapes.find(s=>s.kind==='water').p,p.inner);
 assert.equal(view.shapes.filter(s=>s.kind==='water-step').length,p.inside.length);
 assert.ok(view.marks.some(m=>m.key==='sauna'));
 assert.ok(view.marks.some(m=>m.key==='lounger'));
 await vectorPdf(q,1);
});
test('Studio and reading room distinguish special equipment from seats and perimeter storage',()=>{
 const studio=drawing(example('music').plan);
 for(const key of ['console','drums','vocal'])assert.ok(studio.marks.some(m=>m.key===key));
 const room=drawing(example('library').plan);
 for(const [key,n] of [['atlas',1],['library',4],['wall-library',8]])
  assert.equal(room.marks.find(m=>m.key===key).count,n);
});
test('Suspended trays get a separate sheet and a fabric shelter has no invented furniture',async()=>{
 const q=example('film'),over=drawing(q.plan,'garden');
 assert.equal(over.shapes.filter(s=>s.kind==='tray').length,q.plan.best.gantry.trays.length);
 await vectorPdf(q,2);
 const tent=example('tent'),view=drawing(tent.plan);
 assert.equal(view.door.width,tent.plan.canopy.hi-tent.plan.canopy.lo);
 assert.equal(view.shapes.filter(s=>s.kind==='rib').length,tent.plan.canopy.bars.length);
 assert.deepEqual(view.marks.map(m=>m.key),['flap']);
 assert.doesNotMatch(planSvg(tent),/Кухня|Мебель|Кровать/);
});
