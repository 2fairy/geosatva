import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {projectExample} from '../src/space-use.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {sofaBox} from '../src/space-modules.js';
import {sofaStorage} from '../src/space-sofa-storage.js';
import {moduleSheet} from '../src/space-sheet.js';
import {diagram} from '../src/space-diagram.js';
import {zoneAssembly} from '../src/space-model.js';

function example(id){
 const {id:house,settings}=projectExample(id);
 const design=catalogDesign(house),m=buildFrame(design),opts=normalizeAccessories(design.accessories);
 const mat=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const e=buildEntry(deckPlan(m,opts.deck),opts,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 mat.dispose();
 return spaceStudy(m,settings,entry);
}
const draw=(p,mode='plan',en=false)=>diagram(p,mode,null,null,p.settings,(a,b)=>en?b:a,'living');
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const bounds=o=>new T.Box3().setFromObject(o,true);
function checkSolid(o,[l,r,a,b],lo,hi){
 const {min,max}=bounds(o);
 close(min.x,l);close(max.x,r);close(min.z,a);close(max.z,b);
 close(min.y,lo);close(max.y,hi);
}
for(const id of ['15','20'])test('podium #'+id+' uses the same built modules in the sheet, plan, section and Sculta volumes',()=>{
 const p=example(id),c=p.best,s=c.sofa,q=c.podium;
 assert.ok(q);
 const stock=sofaStorage(p,{podium:true});
 const pitch=(s.width-.014)/3;
 const sheet=moduleSheet(p),en=moduleSheet(p,true);
 assert.ok(sheet.includes('Подиум'));
 assert.doesNotMatch(sheet+en,/диван|drawer|sofa|ящик|data-seat|NaN|undefined/i);
 assert.doesNotMatch(en,/[а-яё]/i);
 assert.ok(sheet.includes(Math.round((pitch-.003)*1000)+' × 884 × 158'));
 assert.ok(sheet.includes('750 × 432'));
 assert.ok(sheet.includes('Верх +802')&&sheet.includes('Ось +790'));
 assert.equal((sheet.match(/>\+532<\/text>/g)??[]).length,2);
 const scale=1600/297*1000/Number(sheet.match(/1:(\d+)/)[1]);
 const units=[...sheet.matchAll(/data-(base|leaf)="\d+" points="([^"]+)"/g)];
 assert.equal(units.filter(u=>u[1]==='base').length,3);
 assert.equal(units.filter(u=>u[1]==='leaf').length,2);
 for(const [,kind,points] of units){
  const p=points.split(' ').map(s=>s.split(',').map(Number));
  const size=k=>Math.max(...p.map(v=>v[k]))-Math.min(...p.map(v=>v[k]));
  close(size(0),scale*(kind==='base'?pitch-.003:.75),.012);
  close(size(1),scale*(kind==='base'?.884:.432),.012);
 }
 assert.equal((sheet.match(/data-hatch=/g)??[]).length,stock.boxes.length);
 const plan=draw(p),section=draw(p,'section',true);
 assert.match(plan,/Подиум/);assert.match(section,/Podium/);
 assert.match(plan,/Откидной стол/);assert.doesNotMatch(section,/Living|NaN|undefined/);
 for(const [l,r,a,b] of [q.box,q.sweep,...stock.boxes.map(v=>v.box)])
  assert.ok(plan.includes([[l,a],[r,a],[r,b],[l,b]].join(' ')));
 const assembly=zoneAssembly(p);
 try{
  const parts=assembly.layers.living.children;
  const get=kind=>parts.filter(o=>o.name===kind);
  assert.equal(get('podium · base').length,3);
  assert.equal(get('podium · cell').length,2);
  assert.equal((sheet.match(/data-cell=/g)??[]).length,2);
  assert.equal(get('podium · leaf').length,2);
  assert.equal(get('podium · hatch').length,stock.boxes.length);
  for(const [i,o] of get('podium · base').entries()){
   const x=(i-1)*pitch,w=(pitch-.003)/2;
   checkSolid(o,sofaBox(s,x-w,x+w,-.352,.532),0,.158);
  }
  for(const [i,o] of get('podium · leaf').entries()){
   const d=.552-i*.432;
   checkSolid(o,sofaBox(s,-.375,.375,d-.432,d),.778,.802);
  }
  for(const o of get('podium · cell'))close(bounds(o).max.y,.532);
  for(const o of parts)if(bounds(o).max.y>.803)assert.equal(o.name,'podium · mount');
 }finally{assembly.dispose()}
 if(id==='15'){
  const heat=(boiler,device,underfloor)=>draw({...p,best:{...c,boiler:device,flue:null},
   settings:{...p.settings,boiler},underfloor});
  assert.match(heat('electric',true),/Котёл/);
  assert.match(heat('wood',false),/Техшкаф/);
  const shared=heat('shared-gas',false,{heat:{kind:'underfloor',shape:[[0,1],[1,1],[1,2],[0,2]]}});
  assert.match(shared,/Техшкаф/);assert.match(shared,/Кассета/);assert.match(shared,/газ/);
  assert.doesNotMatch(shared,/Котёл/);
  assert.match(heat('shared-wood',false),/дрова/);
 }
});
