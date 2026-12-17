import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {projectExample,exampleProjects} from '../src/space-use.js';
import {spaceEntry,spaceSettings} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {activityCapacity,householdCapacity,withCapacity} from '../src/space-capacity.js';
import {activities,rect} from '../src/space-activities.js';
import {moduleSheet} from '../src/space-sheet.js';
import {nearestExamples,projectResults,projectCards,placementProblem} from '../src/project-catalogue.js';
import {activityDiagram} from '../src/space-activity-diagram.js';
import {assemblyCSV,deckMeasure} from '../src/space-kit.js';
import {area} from '../src/space-contours.js';
import {podiumStock,podiumLayout} from '../src/space-podium-layout.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';

function example(n,more={}){
 const {id,system,settings}=projectExample(String(n));
 const design=catalogDesign(id,system),m=buildFrame(design),opts=normalizeAccessories(design.accessories);
 const mat=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const e=buildEntry(deckPlan(m,opts.deck),opts,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 mat.dispose();
 const plan=spaceStudy(m,{...settings,...more},entry);
 assert.ok(plan.best,n+' : '+plan.error);
 return withCapacity(plan);
}
test('sorted gallery retains every existing URL once and gives priority to the current home size',()=>{
 const opt=spaceSettings({style:'honeycomb'}),plan={};
 const ranked=nearestExamples(plan,opt,'hd6');
 assert.equal(new Set(ranked).size,exampleProjects.length);
 assert.equal(ranked[0],14);
 assert.equal(exampleProjects[ranked[1]][0],'hd6');
 const ui={gallery:projectCards(projectResults({plan,opt,design:'hd6'}),ru=>ru)};
 assert.equal([...ui.gallery.matchAll(/data-template="/g)].length,exampleProjects.length);
});
test('armrest edition uses seat chords, without exporting a modular drawer that does not exist',()=>{
 const p=example(21);
 assert.equal(p.best.sofa.litres,0);
 const sheet=moduleSheet(p);
 assert.match(sheet,/подлокотник/);
 assert.equal([...sheet.matchAll(/data-classic=/g)].length,4);
 assert.doesNotMatch(sheet,/ящик|NaN|undefined|Подиум/i);
 assert.ok(p.best.chestLitres>0);
 assert.deepEqual(p.presets.residents,[1,2]);
 assert.deepEqual(p.presets.guests,[0,1]);
});
test('net, sheet panels and night storage all use the fitted family plan, also after worker transfer',()=>{
 const p=example(20),c=p.best,room=podiumLayout(p);
 assert.ok(c.hammock?.area>2&&c.secondary?.places===2);
 assert.deepEqual(p.presets.residents,[1,2,3,4]);
 assert.ok(deckMeasure(c)+c.hammock.area<=area(c.deckShape)+1e-6);
 assert.equal(room.bases.filter(b=>b.outline.length===5).length,2);
 for(const b of room.bases)assert.ok(Math.abs(area(b.outline)-b.area)<1e-6);
 const stock=podiumStock(p);
 assert.deepEqual(stock.levels.map(q=>Math.round(q*1000)),[158,532,532]);
 assert.ok(Math.abs(stock.rows.filter(q=>['lid','cutLid'].includes(q.key)).reduce((n,r)=>n+r.area,0)-c.podium.area)<1e-5);
 const csv=assemblyCSV(p),restored=restoreStudy(structuredClone(packStudy(p)));
 assert.equal(csv,assemblyCSV(restored));
 assert.match(csv,/Скос/);assert.match(csv,/Шнур сетки/);
 assert.doesNotMatch(csv,/undefined|NaN|Infinity|руб/i);
 assert.doesNotMatch(assemblyCSV(p,true),/[А-Яа-яё]/);
});
test('HD8 keeps the fourth resident selectable when changing from a double to a single downstairs bed',()=>{
 const three=example(20,{people:3}),c=three.best,bed=c.secondary;
 assert.equal(c.permanent,3);
 assert.equal(bed.places,1);
 assert.equal(bed.width,.9);
 assert.ok(c.items.some(item=>item.kind==='divider'));
 const before=c.occupied.slice();
 assert.deepEqual(three.presets.residents,[1,2,3,4]);
 const restored=restoreStudy(structuredClone(packStudy(three)));
 assert.deepEqual(householdCapacity(restored).residents,[1,2,3,4]);
 const [l,r,,front]=bed.bed;
 const obstacle=rect((l+r)/2,front+.18,.42,.18,.22);
 const candidates=changes=>householdCapacity({...three,best:{...c,...changes}}).residents;
 assert.deepEqual(candidates({occupied:[...before,obstacle.box]}),[1,2,3]);
 assert.deepEqual(candidates({items:[...c.items,obstacle]}),[1,2,3]);
 const lane=rect(three.entry[0],front,.42,.18);
 assert.deepEqual(candidates({items:[...c.items,lane]}),[1,2,3]);
 assert.deepEqual(c.occupied,before);
 assert.ok(c.occupied.includes(bed.box)&&c.secondary===bed&&c.permanent===3);
 const four=example(20,{people:4});
 assert.equal(four.best.secondary.places,2);
 assert.equal(four.best.secondary.width,1.4);
 assert.equal(four.best.unplaced,0);
 assert.ok(!four.best.walk.unusable);
});
test('a failed day layout cannot inherit a previous fitted station count',()=>{
 const floor=[[-.4,-.4],[.4,-.4],[.4,.4],[-.4,.4]];
 const settings=spaceSettings({purpose:'yoga',places:4});
 const room={entry:[0,0],width:.85,shell:{floor},standingArea:area(floor),settings,
  bands:{standing:floor,profile:{clear:()=>floor}},tested:0,
  best:{activity:true,places:2,walk:{unusable:false},absent:[]}};
 const failed=activities({...room},{...settings,places:2});
 assert.equal(failed.error,'fit');
 assert.deepEqual(activityCapacity(room),[]);
 assert.deepEqual(activityCapacity({...failed,settings:{...settings,places:2}}),[]);
 assert.equal(room.best.places,2);
});
test('day capacity presets reflect real joined rooms and remain bounded for large old requests',()=>{
 for(const [id,settings] of [[6,{}],[7,{}],[19,{}],[5,{}],[19,{places:16}]]){
  const p=example(id,settings),n=p.presets.places;
  assert.ok(n.length>0&&n.every(k=>k>=1&&k<=6),id+' : '+n);
  assert.ok(!n.includes(16));
  if(!settings.places)assert.ok(n.includes(p.settings.places),id+' : '+n);
  if(id===19)assert.ok(n.every(k=>k%2===0));
  const recovered=example(id,{...settings,places:n.at(-1)});
  assert.equal(recovered.totals?.unplacedPlaces??recovered.best.unplaced,0);
 }
});
test('plunge pool appears once and shows the occupied geometry, not an arbitrary number of chairs',()=>{
 const plan=example(18,{mix:['art'],places:16});
 assert.deepEqual(plan.presets.places,[2]);
 assert.deepEqual(plan.settings.mix,[]);
 const svg=activityDiagram(plan,s=>s);
 assert.ok(svg.includes('data-purpose="pool"')&&svg.includes('Купель'));
 assert.doesNotMatch(svg,/NaN|undefined/);
 assert.equal((svg.match(/data-purpose="pool"/g)??[]).length,1);
});

test('the featured TRIA and ZOME rooms accommodate their whole programme on the linked shell',()=>{
 for(const id of [24,25,26,27,28]){
  const p=example(id);
  assert.equal(placementProblem(p,p.settings),null,String(id));
  assert.equal(p.best.places,projectExample(String(id)).settings.places,String(id));
  assert.ok(p.presets.places.includes(p.settings.places),id+' : '+p.presets.places);
 }
});
