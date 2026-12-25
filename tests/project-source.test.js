import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {houses,interiors} from '../src/showcase.js';
import {readProject} from '../src/project-file.js';
import {standingVolume} from '../src/volume-fit.js';
import {engineeringSheets} from '../scripts/project-systems.mjs';
import {projectPage} from '../scripts/project-page.mjs';
import {projectKey} from '../scripts/project-models.mjs';
import {planSvg,planFacts} from '../scripts/project-plans.mjs';
import {projectSource,projectFiles} from '../scripts/project-source.mjs';

const items=[...houses,...interiors];
const meta=node=>node.attributeDictionaries?.['Грань'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
async function load(t,id){
 const item=items.find(v=>v.id===id),source=await projectSource(item);
 t.after(source.dispose);
 const {model,design,stats}=source;
 assert.equal(source.item,item);
 assert.deepEqual(JSON.parse(JSON.stringify(stats)),stats);
 assert.deepEqual([stats.system,stats.parts,stats.cover],[model.system,model.parts.length,design.space.cover]);
 assert.equal(stats.floorArea,model.footprint);
 assert.equal(stats.volume,model.volume);
 assert.equal(stats.standingHeight,2.2);
 near(stats.standingArea,standingVolume(model.faces,2.2).area);
 return source;
}

async function exported(source){
 const files=await projectFiles(source);
 assert.equal(await projectFiles(source),files);
 const {project,skp,pdf}=files,restored=readProject(project);
 assert.equal(restored.active,source.design.nodes[0].id);
 assert.deepEqual(restored.c.space,source.design.space);
 assert.deepEqual(restored.c.stock,source.design.stock);
 assert.equal(restored.c.design,source.design.design);
 assert.ok(writer.checkIntegrity(skp));
 const text=Buffer.from(pdf).toString('latin1');
 assert.match(text,/^%PDF-/);
 assert.match(text,/%%EOF\s*$/);
 const pages=text.match(/\/Type \/Page\b/g)?.length;
 const refs=Object.entries(files.panelPages);
 assert.equal(refs.length===0,!!source.plan.canopy);
 assert.ok(refs.every(([label,page])=>/^М\d+$/.test(label)&&page>2&&page<=pages));
 assert.ok(pages>=(source.plan.canopy?1:20),`PDF pages: ${pages}`);
 // Publish only module marks targeting pages that exist in this exact
 // shell report. All file links must survive Pages' commit suffix.
 const {item,stats,model}=source,key=projectKey(item),version='123456abcdea';
 const sheets=engineeringSheets(source);
 const entries=['brief-'+item.id+'.pdf','frame.pdf','systems.pdf','interior.pdf','frame.skp','geosatva-'+key+'.glb','project.json'];
 const layout=planFacts(source);
 const page=projectPage({item,stats,model,plans:[planSvg(source),planSvg(source,true)],sheets,layout,
  panelPages:files.panelPages,files:Object.fromEntries(entries.map(n=>[n,1024])),version});
 for(const name of entries)assert.ok(page.includes('../files/'+key+'/'+name+'?v='+version+'"'),name);
 assert.ok(!/undefined|Infinity|NaN/.test(page));
 assert.equal(/data-zoom="(?:model|photo)"|-model\.jpg|Кадр из редактора|Визуализация ИИ/.test(page),false);
 if(interiors.includes(item))assert.ok(page.includes('../../assets/sites/series-'));
 else{
  assert.ok(page.includes('../../assets/forms/'+item.id));
  assert.ok(page.includes('room=empty'));
  assert.ok(page.includes('class="page form-facts"'));
 }
 assert.doesNotMatch(page,/data-zoom=|id="enlarge"|Увеличить|room-links/);
 assert.ok(page.includes('../files/'+key+'/shell.svg?v='+version+'"'));
 assert.ok(page.includes('href="#contact"'));
 assert.ok(page.includes('id="reset-rates" hidden'));
 assert.ok(page.includes('id="freight-route"')&&page.includes('id="shipping-cost"'));
 assert.ok(page.includes('id="subtotal"')&&page.includes('id="delivered"'));
 const billGroups=[...page.matchAll(/data-inspect="([^"]+)" aria-controls="worksheet"/g)].map(m=>m[1]);
 assert.ok(billGroups.includes('freight'));
 const items=[...page.matchAll(/class="bill-row"[^>]+data-part="([^"]+)"/g)];
 assert.ok(items.length>0&&items.every(([,part])=>billGroups.includes(part)));
 assert.equal(items.some(([,part])=>part==='base'),!source.plan.canopy);
 assert.equal(items.some(([,part])=>part==='deck'),stats.deckArea>0);
 assert.ok(page.indexOf('id="sheet"')<page.indexOf('id="reset-rates"'));
 assert.doesNotMatch(page,/Окна показаны чёрным|>Оболочка<|Вернуть ставки/);
 if(stats.daylight?.count)assert.ok(page.includes('Площадь стекла без рам'));
 assert.ok(page.includes('class="sheet-notes"'));
 // Reusing a part name on a different plate must never activate that hidden plate.
 for(const [id,facts] of [['plan-view',layout],...sheets.map(s=>['plate-'+s.kind,s.webFacts])]){
  assert.ok(page.includes('id="'+id+'"'),id);
  for(const [, ,key] of facts??[]){
   assert.equal(page.split('data-inspect="'+key+'" aria-controls="'+id+'"').length-1,1,id+' '+key);
  }
 }
 assert.ok(page.includes('href="https://t.me/Bearlove_Gregory"'));
 assert.ok(page.includes('@Bearlove_Gregory</a>'));
 assert.ok(page.includes('../files/'+key+'/section.svg?v='+version+'"'));
 assert.deepEqual([...page.matchAll(/data-system-plate="(\w+)"/g)].map(m=>m[1]),sheets.map(s=>s.kind));
 const modules=[...page.matchAll(/<option value="(М\d+)" data-page="(\d+)"/g)];
 for(const [,label,n] of modules)assert.equal(Number(n),files.panelPages[label]);
 assert.deepEqual(new Set(modules.map(m=>m[1])),new Set([...page.matchAll(/data-module="(М\d+)"/g)].map(m=>m[1])));
 assert.equal(!!modules.length,!source.plan.canopy);
 return writer.parseSkp(skp);
}

test('panel download uses one fitted opening, pane selection and editable house',async t=>{
 const source=await load(t,'glade');
 const {model,plan,stats}=source;
 assert.equal(stats.beforeOpening,true);
 assert.equal(stats.places,2);
 assert.equal(stats.useArea,plan.useArea);
 assert.ok(stats.coverArea<model.area);
 near(stats.coverArea,stats.glassArea+stats.opaqueArea);
 near(stats.glassArea,plan.windows.area);
 near(stats.timberMass,stats.timberDensity*stats.timberVolume);
 const file=await exported(source);
 const parts=file.root.instances.map(meta).filter(Boolean);
 const panels=parts.filter(p=>p.type==='panel'),ribs=parts.filter(p=>p.type==='rail');
 assert.equal(panels.length,stats.opaqueCount+stats.glassCount);
 assert.deepEqual(new Set(panels.filter(p=>+p.glazed).map(p=>p.faceKey)),plan.windows.cells);
 assert.equal(plan.windows.cells.size,stats.glassCount);
 assert.equal(parts.filter(p=>p.type==='entry').length,stats.entryCount);
 assert.ok(stats.entryCount>0);
 assert.equal(ribs.length,stats.ribCount);
 near(ribs.reduce((n,r)=>n+Number(r.axisLengthMM)/1000,0),stats.ribLength);
 source.dispose();
 await assert.rejects(projectFiles(source),/disposed/);
});

test('joined house includes the annex in the totals and keeps the off-centre door',async t=>{
 const {plan,stats,design}=await load(t,'pair');
 assert.equal(design.accessories.position,.9);
 assert.equal(stats.parts,2);
 assert.equal(stats.places,4);
 assert.equal(stats.useArea,plan.totals.use);
 assert.ok(stats.useArea>plan.useArea);
 assert.equal(stats.glassCount,plan.windows.cells.size);
});

test('a shape link keeps editor glazing but does not publish an invented household',async t=>{
 const {plan,stats,design}=await load(t,'td6');
 assert.equal(design.system,'tria');
 assert.equal(design.space.windows,'wide');
 assert.equal(stats.glassCount,20);
 assert.equal(stats.glassCount,plan.windows.cells.size);
 assert.equal(stats.hasLayout,false);
 assert.equal(stats.useArea,null);
 assert.equal(stats.places,null);
 assert.equal(stats.purpose,null);
});

for(const [id,cover] of [['tent','canvas'],['film','film']])test(cover+' files use shelter ribs, flap and cover instead of the hidden timber frame',async t=>{
 const source=await load(t,id);
 const {stats,plan}=source,c=plan.canopy;
 assert.equal(stats.cover,cover);
 assert.equal(stats.timberVolume,null);
 assert.equal(stats.timberMass,null);
 assert.equal(stats.opaqueCount+stats.glassCount,0);
 assert.equal(stats.places,null);
 assert.equal(stats.gardenIslands,cover==='film'?plan.best.places:null);
 const m=meta(await exported(source));
 assert.equal(m.cover,cover);
 assert.equal(stats.ribCount,c.bars.length);
 near(stats.ribLength,m.axisLengthMM/1000);
 near(stats.coverArea,m.areaM2);
 near(stats.flapArea,m.flapAreaM2);
 near(stats.zipLength,m.sealLengthMM/1000);
});

test('pool and sauna use fitted dimensions, not the requested depth or rounded caption',async t=>{
 const {stats,plan}=await load(t,'water');
 assert.equal(stats.waterDepth,plan.best.pool.waterDepth);
 assert.equal(stats.waterLitres,plan.best.pool.litres);
 assert.ok(stats.saunaArea>8&&stats.saunaArea<8.2);
});

test('unknown or ambiguous catalogue keys cannot silently become a default house',async()=>{
 for(const item of [{shape:'missing'},{example:999},{example:11,shape:'td6'},{}]){
  await assert.rejects(projectSource(item),/project/i);
 }
});

test('The sloping HD6 wardrobe head remains one closed blank beneath the window',async t=>{
 const {wallStorage}=await import('../src/space-wall.js');
 const {plan}=await load(t,'glade');
 const room=wallStorage(plan);
 t.after(()=>room.traverse(o=>{o.geometry?.dispose();o.material?.dispose()}));
 const p=room.getObjectByName('Добор над шкафом').geometry.attributes.position;
 const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e6)).join('/');
 const edges=new Map();
 for(let i=0;i<p.count;i+=3)for(let k=0;k<3;k++){
  const a=vertex(i+k),b=vertex(i+(k+1)%3);
  assert.notEqual(a,b);
  const key=[a,b].sort().join(':');
  if(!edges.has(key))edges.set(key,[]);
  edges.get(key).push(a<b?1:-1);
 }
 const open=[...edges.values()].filter(v=>v.length!==2||v[0]+v[1]!==0);
 assert.equal(open.length,0,'The scribed top must meet each edge of both returns');
});
