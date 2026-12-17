import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {engineeringSheets,technologySvg,systemsPdf} from '../scripts/project-systems.mjs';
import {airDrawing,sectionOf} from '../scripts/project-section.mjs';
import {drawing} from '../scripts/project-plan-drawing.mjs';
import {relief} from '../src/terrain.js';
import {deckGround} from '../src/deck.js';
import {area,cutBox,pointInside} from '../src/space-contours.js';
import {catalogue} from '../scripts/project-models.mjs';

const olive='#8a8818',shade='#56550d',pale='#edecbb';
const repeated=n=>[String(n),String(n)];
const accents=svg=>svg.match(new RegExp(olive,'g'))?.length??0;

async function fixture(t,id){
 const source=await projectSource(catalogue.find(x=>x.id===id));
 t.after(source.dispose);
 const sheets=engineeringSheets(source);
 for(const sheet of sheets){
  for(const words of [sheet.webTitle,sheet.webNote]){
   assert.equal(words?.length,2,sheet.kind+' needs a caption in both languages');
   assert.ok(words.every(s=>s.length>0&&s.length<210));
  }
  assert.ok(sheet.webFacts?.length>=2&&sheet.webFacts.length<=4,sheet.kind+' needs concise interactive facts');
  assert.equal(new Set(sheet.webFacts.map(row=>row[2])).size,sheet.webFacts.length);
  const original=JSON.stringify([sheet.paths,sheet.labels]);
  if(sheet.kind==='wastewater'){
   const margins=sheet.labels.filter(q=>q.p[0]===30||q.p[0]===970);
   for(const a of margins)for(const b of margins)
    if(a!==b&&a.p[0]===b.p[0])assert.ok(Math.abs(a.p[1]-b.p[1])>=36,'drainage captions touch');
   const symbols=sheet.paths.filter(q=>q.p.every(([,y])=>y>700));
   assert.equal(new Set(symbols.map(q=>q.w)).size,1,'outside symbols share one stroke weight');
   assert.ok(symbols.every(({p,w})=>w>=4&&p.every(([x,y],i)=>i===0||x===p[i-1][0]||y===p[i-1][1])));
   const [network,inlet]=symbols.filter(q=>q.kind==='outside-pipe');
   const chamber=symbols.find(q=>q.kind==='sewer'),tank=symbols.find(q=>q.kind==='tank');
   assert.ok(network.p[0][0]<chamber.p[0][0]&&network.p[1][0]>chamber.p[1][0]);
   assert.equal(inlet.p[1][0],tank.p[0][0],'the holding tank has an inlet only');
  }
  for(const en of [true,false]){
   const svg=technologySvg(sheet,en);
   assert.ok(svg.startsWith('<svg'));
   assert.ok(!/undefined|Infinity|NaN|\[object /.test(svg));
   assert.ok(svg.includes('>'+(sheet.webTitle??sheet.title)[+en]+'</title>'));
   assert.ok(accents(svg)>0,sheet.kind+' needs a visible focus');
   assert.ok(svg.includes(shade),sheet.kind+' needs a matching label');
   assert.doesNotMatch(svg,/>На месте<|>Оболочка<|>Подъём<|>Периметр<|>Выпуск<|>Длина оси<|>Сечение резерва</);
   assert.ok(svg.includes('font-family="Manrope, sans-serif"'));
   assert.ok(!/Caveat|Arial|cursive/.test(svg));
   assert.deepEqual(new Set([...svg.matchAll(/font-size="(\d+)" font-weight="(\d+)"/g)].map(m=>m[1]+'/'+m[2])),new Set(['18/500','28/650']));
  }
  assert.equal(JSON.stringify([sheet.paths,sheet.labels]),original,'SVG must not modify the printed paths');
  assert.ok(!sheet.paths.some(q=>[q.fill,q.color].some(c=>[olive,pale,shade].includes(c))));
  for(const {p} of sheet.paths)for(const [x,y] of p){
   assert.ok(Number.isFinite(x)&&x>=0&&x<=1000&&Number.isFinite(y)&&y>=0&&y<=1000,[sheet.kind,x,y].join(' '));
  }
 }
 const pdf=Buffer.from(await systemsPdf(source,sheets));
 assert.equal(pdf.toString('ascii',0,4),'%PDF');
 assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,sheets.length);
 assert.ok(/\/BaseFont\s+\/Manrope/.test(pdf.toString('latin1')));
 assert.ok(!/\/BaseFont\s+\/(Caveat|Arial)/.test(pdf.toString('latin1')));
 return {source,detail:projectDetails(source),sheets};
}

test('the home sheet follows the actual underfloor route and the flue takes a single opaque hexagon',async t=>{
 const {detail,source,sheets}=await fixture(t,'glade');
 const {flue}=source.plan.best;
 assert.ok(flue&&!detail.snapshot.glassCells.has(flue.key));
 assert.equal(detail.services.lanes.length,2);
 const waste=sheets.find(x=>x.kind==='wastewater');
 assert.ok(waste);assert.match(waste.note[0],/уклон/i);
 assert.match(technologySvg(waste),/>Из дома</);
 assert.match(waste.webNote[0],/накопител/);
 const base=sheets.find(x=>x.kind==='foundation');
 const piles=detail.base.piles.length,deck=detail.base.terrace.piles.length;
 assert.deepEqual(base.webFacts.filter(q=>q[2].endsWith('-supports')).map(q=>q[1]),[repeated(piles),repeated(deck)]);
 assert.equal(base.paths.filter(p=>p.kind==='support-point').length,piles+deck);
 assert.ok(base.paths.findIndex(p=>p.kind==='support-point')>base.paths.findLastIndex(p=>p.kind==='step'));
 assert.equal((technologySvg(base).match(/fill="#8a8818"/g)??[]).length,piles+deck);
 for(const tag of ['tank','sewer','branch','wc-drop','wc-outlet','support','floor']){
  assert.ok(waste.paths.some(p=>p.kind===tag),tag);
 }
 assert.equal(waste.paths.filter(p=>p.kind==='floor').length,1);
 const sheet=sheets.find(x=>x.kind==='routes');
 assert.deepEqual(sheet.webFacts.map(q=>q[1][0]),[detail.services.length.toFixed(2).replace('.',',')+' м','24 см']);
 assert.doesNotMatch(technologySvg(sheet),/>Кружки<|>Пунктир<|>Линия</);
 assert.ok(sheet.webLegend.some(path=>path.kind==='service-lane'));
 assert.ok(sheet.webLegend.some(path=>path.kind==='outlet'));
 assert.doesNotMatch(technologySvg(sheet),/120 × 100 мм|240 мм/);
 assert.equal(sheet.paths.filter(p=>p.kind==='service-lane').length,2);
 assert.ok(sheet.paths.some(p=>p.kind==='outlet'));
 assert.ok(sheets.find(x=>x.kind==='socket').note[0].includes(flue.key));
 const socket=sheets.find(x=>x.kind==='socket');
 assert.equal(socket.webFacts[0][1][0],flue.points.at(-1)[1].toFixed(2).replace('.',',')+' м');
 assert.ok(!technologySvg(socket).includes(flue.key));
 const facade=sheets.find(x=>x.kind==='facades');
 assert.ok(facade.paths.some(q=>q.kind==='visible-stack'));
 assert.ok(facade.paths.some(q=>q.kind==='reflection'&&q.color==='#ffffff'));
 assert.ok(facade.paths.some(q=>q.kind==='shade'&&q.w<1));
 assert.ok(facade.paths.some(q=>q.kind==='front'&&q.w>4));
 assert.equal(facade.paths.some(q=>q.module&&!['glazed-panel','cover'].includes(q.kind)),false);
 const modules=new Set(facade.modules.map(m=>m.label));
 const figures=technologySvg(facade);
 for(const {label,glass} of facade.modules){
  const panels=[...figures.matchAll(new RegExp('<path [^>]+data-module="'+label+'"','g'))];
  assert.ok(panels.length&&panels.every(([tag])=>tag.includes('fill="'+(glass?olive:'#ffffff')+'"')),label);
 }
 assert.ok(modules.size>=2);
 for(const label of modules)assert.ok(technologySvg(facade).includes('data-module="'+label+'"'));
 assert.deepEqual(new Set(facade.paths.map(p=>p.module).filter(Boolean)),modules);
 assert.equal(sheets.find(q=>q.kind==='assembly').paths.filter(p=>p.kind==='rib').length,source.stats.ribCount);
});

test('air currents keep the true section, both languages and animated stream selectors',async t=>{
 const source=await projectSource(catalogue.find(x=>x.id==='duet'));
 t.after(source.dispose);
 const section=sectionOf(source.model),svg=airDrawing(source.model);
 assert.ok(section.edges.length>4);
 assert.equal((svg.match(/class="stream"/g)??[]).length,3);
 assert.match(svg,/data-en="Inlet">Приток/);
 assert.match(svg,/data-en="Extract">Вытяжка/);
 assert.match(svg,/font-family="Manrope, sans-serif"/);
 assert.doesNotMatch(svg,/NaN|undefined|Infinity|Caveat|Arial/);
 assert.equal(airDrawing(source.model),svg);
});

test('the short library porch has a WC outlet and never inherits a home gas or water route',async t=>{
 const {detail,sheets}=await fixture(t,'library');
 assert.equal(detail.services,null);
 const layout=sheets.find(s=>s.kind==='facades');
 assert.ok(layout?.paths.some(p=>p.kind==='glazed-panel'));
 assert.ok(layout.labels.some(l=>l.words[0].includes('68')));
 assert.ok(layout.paths.some(p=>p.kind==='front'));
 assert.ok(layout.paths.some(p=>p.kind==='back'));
 assert.equal(detail.base.terrace.width,0);
 const foundation=sheets.find(s=>s.kind==='foundation');
 assert.equal(detail.base.terrace.piles.length,0);
 assert.deepEqual(foundation.webFacts.filter(q=>q[2].endsWith('-supports')).map(q=>q[2]),['house-supports']);
 assert.ok(!technologySvg(foundation).includes('deck-supports'));
 assert.ok(foundation.webFacts.some(q=>q[2]==='stairs'));
 assert.ok(sheets.some(s=>s.paths.some(p=>p.kind==='step')));
 assert.ok(!sheets.some(s=>['routes','socket'].includes(s.kind)));
 assert.ok(sheets.find(q=>q.kind==='wastewater')?.paths.some(p=>p.kind==='wc-outlet'));
});

test('ground tent diagrams follow the actual cut membrane and no invented foundation',async t=>{
 const {detail,sheets,source}=await fixture(t,'tent');
 assert.equal(detail.base,null);
 assert.deepEqual(sheets.map(s=>s.kind),['assembly','facades']);
 assert.ok(sheets[1].paths.some(p=>p.kind==='flap'));
 assert.match(technologySvg(sheets[1]),/>Молния</);
 assert.doesNotMatch(sheets[1].webNote[0],/окн/);
 assert.equal(sheets[0].paths.filter(q=>q.kind==='rib').length,source.plan.canopy.bars.length);
 assert.ok(!sheets[0].paths.some(q=>q.kind==='pile'));
});

for(const example of [11,12,13])test('the split house '+example+' clears the perimeter beam, ground, and joists on both levels',async t=>{
 const source=await projectSource(catalogue.find(x=>x.example===example));
 t.after(source.dispose);
 const {base,services:q,plans}=projectDetails(source);
 assert.equal(q.reason,null);
 assert.equal(q.lanes.length,2);
 const sheet=engineeringSheets(source).find(s=>s.kind==='routes');
 assert.equal(sheet.paths.filter(p=>p.kind==='service-lane').length,2);
 const walls=sheet.paths.filter(p=>p.kind==='perimeter');
 assert.equal(walls.length,drawing(source.plan).shapes.filter(p=>p.kind==='wall').length);
 assert.ok(walls.every(p=>!p.closed),'the threshold and the connection must remain open');
 assert.ok(sheet.paths.some(p=>p.kind==='level-change'));
 const {shell}=source.plan,r=q.reserveWidth/2;
 const [x,,z]=q.lanes[0][0];
 assert.ok(plans.every(p=>!pointInside(p.ring.map(v=>[v.x,v.y]),...shell.world(x,z))));
 assert.equal(q.lanes[0][0][1]<q.y,true);
 assert.deepEqual(q.lanes[0].at(-2),q.lanes[1][0]);
 const members=base.parts.filter(p=>!['board','layer'].includes(p.kind)).map(p=>({
  ...p,local:p.p.map(([x,,z])=>shell.local(x,z))
 }));
 let length=0;
 for(const lane of q.lanes)for(let i=1;i<lane.length;i++){
  const [x,y,z]=lane[i-1],[u,v,w]=lane[i],rise=i===lane.length-1;
  length+=Math.hypot(u-x,v-y,w-z);
  if(rise)assert.equal(v,q.soffit);
  else if(y!==v)assert.ok(x===u&&z===w);
  const low=Math.min(y,v)-q.height/2,high=rise?v:Math.max(y,v)+q.height/2+.04;
  const obstacles=members.filter(p=>p.top>low+1e-8&&p.bottom<high-1e-8);
  for(let k=0;k<=32;k++){
   const a=x+(u-x)*k/32,b=z+(w-z)*k/32;
   for(const dx of [-r,0,r])for(const dz of [-r,0,r]){
    const terrain=deckGround+relief(...shell.world(a+dx,b+dz));
    assert.ok(terrain+.05<=low+1e-7,'terrain and allowance');
   }
   for(const p of obstacles)assert.ok(area(cutBox(p.local,[a-r,a+r,b-r,b+r]))<1e-8,p.id);
  }
 }
 assert.ok(Math.abs(q.length-length)<1e-8);
 assert.ok(q.clearHeight>=q.height+.04+.05-1e-8);
});


for(const id of ['water','basin','plunge'])test('the '+id+' section follows water, steps and the floor datum',async t=>{
 const source=await projectSource(catalogue.find(x=>x.id===id));
 t.after(source.dispose);
 const section=engineeringSheets(source).find(s=>s.kind==='basin');
 const {pool}=source.plan.best;
 assert.ok(section);
 const by=kind=>section.paths.filter(p=>p.kind===kind);
 assert.equal(by('dry-step').length,pool.steps.length);
 assert.equal(by('wet-step').length,pool.inside.length);
 assert.ok(by('waterline')[0].p[0][1] > by('datum')[0].p[0][1] === pool.sunken);
 assert.equal(!!by('sauna-outline').length,!!source.plan.best.sauna);
 assert.ok(section.labels.some(l=>l.words[0]===pool.waterDepth.toFixed(2).replace('.',',')+' м'));
 assert.ok(technologySvg(section).includes(pale));
 assert.ok(!technologySvg(section).includes(pool.waterDepth.toFixed(2).replace('.',',')+' м'));
 if(pool.sunken)assert.match(section.note[0],/основани/);
});

for(const id of ['glade','water','pair','td6','library'])test('the '+id+' joint is a pair of finished, adjacent modules from the plan',async t=>{
 const source=await projectSource(catalogue.find(x=>x.id===id));
 t.after(source.dispose);
 const {snapshot}=projectDetails(source);
 const sheets=engineeringSheets(source);
 const detail=sheets.find(sheet=>sheet.kind==='joint');
 assert.equal(sheets[0],detail);
 assert.ok(detail,'show the installed panels independently of the layer breakdown');
 const {fixed,moving,seam,marks}=detail.joint;
 assert.ok(snapshot.edges.some(e=>[fixed,moving].every(k=>e.signature.split(',').includes(k))&&
  Math.abs(Math.hypot(...e.a.map((x,i)=>x-e.b[i]))-seam)<1e-7));
 assert.ok(!snapshot.glassCells.has(moving));
 for(const mark of marks)assert.ok(detail.labels.some(row=>row.words.includes(mark)));
 assert.equal(detail.paths.filter(p=>p.kind==='closed-panel'&&p.closed&&p.fill).length,2);
 assert.ok(detail.paths.some(p=>p.kind==='joint-edge'));
 assert.ok(detail.paths.some(p=>p.kind==='installed'));
 const svg=technologySvg(detail);
 const mm=Math.round(seam*1000);
 assert.ok(detail.labels.some(row=>row.words.includes(mm+' мм')));
 assert.doesNotMatch(svg,/\d+ (мм|mm)/);
 assert.match(svg,/>Снаружи</);
 assert.equal((svg.match(/fill="#edecbb"/g)??[]).length,2);
 assert.doesNotMatch(svg,/undefined|NaN|Infinity|<image/);
 if(id==='glade')assert.equal(snapshot.faces.find(f=>f.faceKey===moving).kind,'hex');
});
