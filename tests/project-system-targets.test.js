import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {catalogue} from '../scripts/project-models.mjs';
import {engineeringSheets,technologySvg} from '../scripts/project-systems.mjs';
import {chart,strokesSvg} from '../scripts/project-ink.mjs';
import {area} from '../src/space-contours.js';

const attr=(tag,name)=>tag.match(new RegExp(' '+name+'="([^"]*)"'))?.[1];
const forPart=(tags,key)=>tags.filter(t=>attr(t,'data-part')?.split(' ').includes(key));
function targets(sheet){
 const svg=technologySvg(sheet);
 const tags=svg.match(/<(?:text|path) [^>]+data-part="[^"]+"[^>]*>/g)??[];
 const keys=sheet.webFacts.map(f=>f[2]);
 assert.equal(keys.length,new Set(keys).size);
 for(const tag of tags){
  for(const key of attr(tag,'data-part').split(' '))assert.ok(keys.includes(key),'unknown '+key);
  if(tag.startsWith('<path'))assert.match(attr(tag,'data-ink'),/^(area|line|leader|detail|pane)$/);
 }
 const selections=new Set();
 for(const [name,value,key] of sheet.webFacts){
  for(const pair of [name,value]){
   assert.equal(pair.length,2);
   for(const s of pair)assert.ok(typeof s==='string'&&s.trim()&&!/NaN|undefined|Infinity/.test(s));
  }
  assert.match(key,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const hits=forPart(tags,key);
  const paths=hits.filter(p=>/data-ink="(?:area|line|pane)"/.test(p));
  assert.ok(paths.length,sheet.kind+' '+key+' needs more than a caption, leader or hatch');
  assert.ok(hits.some(p=>p.startsWith('<text ')),sheet.kind+' '+key+' needs a caption');
  const signature=paths.map(p=>attr(p,'d')).join('/');
  assert.ok(!selections.has(signature),sheet.kind+' '+key+' needs a distinct selection');
  selections.add(signature);
 }
 const en=technologySvg(sheet,true);
 assert.deepEqual([...svg.matchAll(/data-part="[^"]+"/g)].map(m=>m[0]),
  [...en.matchAll(/data-part="[^"]+"/g)].map(m=>m[0]));
 return svg;
}

test('stroke batching preserves selections, masks, and multi-part strokes of identical weight',()=>{
 const pen=chart('isolated');
 const stroke=x=>pen.line([[x,0],[x,1]],2);
 pen.part('a',()=>{stroke(1);stroke(2)});
 pen.part('b',()=>stroke(3));
 pen.part('a b',()=>stroke(4));
 pen.overlay([[4,0],[5,1]],'b');
 stroke(6);
 const paths=strokesSvg(pen.sheet.paths).match(/<path [^>]*>/g);
 assert.equal(paths.length,5);
 assert.deepEqual(paths.map(t=>attr(t,'data-part')),['a','b','a b','b',undefined]);
 assert.equal(attr(paths[0],'d'),'M1,0 1,1M2,0 2,1');
 assert.equal(attr(paths[3],'stroke'),'none');
 assert.equal(attr(paths[3],'fill'),'none');
});

for(const id of ['glade','library','kids','water','tent','seedlings'])test(id+' links every fact to its actual projected part in both languages',async t=>{
 const source=await projectSource(catalogue.find(x=>x.id===id));
 t.after(source.dispose);
 const sheets=engineeringSheets(source),{stats,plan}=source;
 const byKind=kind=>sheets.find(s=>s.kind===kind);
 const facts=kind=>Object.fromEntries(byKind(kind).webFacts.map(([,value,key])=>[key,value[0]]));
 const value=(n,d=1,unit='м²')=>n.toFixed(d).replace('.',',')+' '+unit;
 for(const sheet of sheets)targets(sheet);
 const assembly=facts('assembly');
 assert.equal(assembly.ribs,String(stats.ribCount));
 assert.equal(assembly.cover,value(stats.coverArea));
 assert.equal(byKind('assembly').paths.filter(p=>p.kind==='rib'&&p.part==='ribs').length,stats.ribCount);
 const facade=byKind('facades'),drawing=technologySvg(facade);
 if(plan.canopy){
  assert.ok(!('panels' in assembly));
  assert.equal(assembly.flap,value(plan.canopy.flap,2));
  assert.equal(facts('facades').zip,plan.canopy.seal.toFixed(2).replace('.',',')+' м');
  const zip=facade.paths.filter(p=>p.kind==='front'&&p.part==='zip');
  assert.ok(zip.length>=3&&zip.every(p=>p.overlays?.some(m=>m.p===p.p&&m.part==='zip'&&!m.closed)));
  assert.ok(facade.paths.every(q=>q.kind==='front'||!q.overlays));
  assert.doesNotMatch(drawing,/data-module=|data-ink="pane"/);
  return;
 }
 assert.equal(assembly.panels,String(stats.opaqueCount+stats.glassCount));
 assert.equal(facts('facades').windows,String(stats.glassCount));
 assert.equal(facts('facades').glass,value(stats.daylight.area,2));
 assert.notEqual(facts('facades').glass,value(stats.glassArea,2));
 const panels=facade.paths.filter(p=>p.module);
 assert.equal((drawing.match(/data-module=/g)??[]).length,panels.length);
 let panes=0;
 for(const panel of panels){
  assert.equal(panel.part,panel.kind==='glazed-panel'?'windows':'solid');
  for(const mask of panel.overlays??[]){
   panes++;
   assert.equal(panel.kind,'glazed-panel');
   assert.equal(mask.part,'glass');
   assert.equal(mask.ink,'pane');
   assert.ok(area(mask.p)>0&&area(mask.p)<area(panel.p),'glass mask stays inside cassette');
  }
 }
 assert.ok(panes>0);
 assert.equal((drawing.match(/data-ink="pane"/g)??[]).length,panes);
 assert.doesNotMatch(drawing,/<path [^>]*data-module=[^>]+data-ink="pane"/);
 assert.ok(!drawing.match(/<text [^>]*data-part="[^"]*glass[^"]*"[^>]*>[^<]*с рамами/));
 const joint=byKind('joint');
 assert.deepEqual(joint.webFacts.map(q=>q[2]),['lining','frame','outer','joint']);
 assert.ok(joint.paths.some(p=>p.kind==='joint-edge'&&p.part==='joint'));
 assert.ok(joint.paths.every(p=>p.kind!=='panel-rib'||p.part==='frame'));
 const base=projectDetails(source).base;
 for(const [key,n] of [['house-supports',base.piles.length],['deck-supports',base.terrace.piles.length]]){
  assert.equal(byKind('foundation').paths.filter(p=>p.part===key&&p.kind==='support-point').length,n);
  assert.equal(facts('foundation')[key],n?String(n):undefined);
 }
 const waste=byKind('wastewater');
 if(waste){
  for(const [kind,key] of [['branch','drains'],['wc-outlet','exit'],['tank','tank'],['sewer','sewer']])
   assert.ok(waste.paths.some(p=>p.kind===kind&&p.part===key),kind);
  assert.deepEqual(waste.paths.filter(p=>p.kind==='outside-pipe').map(p=>p.part),['sewer','tank']);
 }
 if(byKind('routes')){
  const map=byKind('routes');
  for(const [kind,key] of [['service-lane','pipe-route'],['allowance','access']]){
   assert.ok(map.paths.some(p=>p.kind===kind&&p.part===key));
   assert.ok(map.webLegend.some(p=>p.kind===kind&&p.part===key));
  }
 }
 if(byKind('basin')){
  assert.equal(facts('basin').depth,value(stats.waterDepth,2,'м'));
  assert.equal(facts('basin').volume,value(stats.waterLitres/1000,1,'м³'));
  assert.equal(byKind('basin').paths.filter(p=>p.kind==='wet-step'&&p.part==='pool-steps').length,plan.best.pool.inside.length);
 }
 if(byKind('socket')){
  assert.equal(byKind('socket').paths.find(p=>p.kind==='cap').part,'flue-top');
  assert.equal(byKind('socket').paths.find(p=>p.kind==='section').part,'flue-panel');
 }
});
