import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectResults,projectCards,projectFilters,interiorSettings,placementProblem} from '../src/project-catalogue.js';
import {exampleProjects,projectExample} from '../src/space-use.js';
import {spaceSettings} from '../src/space-settings.js';

const current={design:'hd6',plan:{},opt:spaceSettings({style:'honeycomb'})};
const choose=(query='',filter='all')=>projectResults(current,query,filter);
const ids=items=>items.map(q=>q.number);

test('the same project chooser works before a layout exists, keeping share IDs and relevance',()=>{
 const rows=choose();
 assert.equal(rows.length,exampleProjects.length);
 assert.equal(rows[0].number,15);
 assert.equal(new Set(ids(rows)).size,rows.length);
 for(const q of rows){
  const example=projectExample(String(q.number));
  assert.equal(q.design,example.id);
  assert.deepEqual(q.settings,example.settings);
  const bytes=readFileSync(new URL('../assets/projects/'+String(q.number).padStart(2,'0')+'.jpg',import.meta.url));
  assert.equal(bytes.readUInt16BE(),0xffd8);
  assert.ok(bytes.length<80000);
 }
 for(const t of [(ru,en)=>ru,(ru,en)=>en]){
  const html=projectCards(rows,t);
  assert.deepEqual([...html.matchAll(/data-template="(\d+)"/g)].map(m=>Number(m[1])+1),ids(rows));
  assert.equal([...html.matchAll(/loading="lazy"/g)].length,rows.length);
  assert.doesNotMatch(html,/undefined|null|\[object Object\]/);
 }
});
test('bilingual multiword search handles HD number, category, accents and empty results',()=>{
 assert.deepEqual(ids(choose('   HD8  БАНЯ  ')),[22]);
 assert.deepEqual(ids(choose('TRIA TD 7 звук')), [24]);
 assert.deepEqual(ids(choose('ZOME читальня')), [26]);
 assert.deepEqual(ids(choose('сауна')),[22]);
 assert.deepEqual(ids(choose('sauna')),[22]);
 assert.deepEqual(ids(choose('№ 22')),[22]);
 assert.deepEqual(ids(choose('  пленкой  ')),[10]);
 assert.deepEqual(ids(choose('синий','home')),[16]);
 assert.deepEqual(ids(choose('blue sofa')),[16]);
 assert.deepEqual(ids(choose('HD6','pool')),[]);
 assert.deepEqual(ids(choose('невозможный запрос')),[]);
 assert.deepEqual(ids(choose('','twins')).sort((a,b)=>a-b),[5,11,12,13]);
 assert.deepEqual(ids(choose('','pool')).sort((a,b)=>a-b),[18,22,23]);
 assert.deepEqual(ids(choose('','tent')).sort((a,b)=>a-b),[9,10]);
 for(const key of Object.keys(projectFilters))assert.ok(choose('',key).length>0,key);
 assert.deepEqual(ids(choose('')),ids(choose()));
});

test('placement filters by the actual shell, never by the nominal example diameter',()=>{
 const actual={...current,fit:true,parts:1,design:'custom'};
 const one=ids(projectResults(actual));
 assert.ok([1,3,6,16,22].every(n=>one.includes(n)));
 assert.ok([5,9,10,11,12,13].every(n=>!one.includes(n)));
 assert.deepEqual(ids(projectResults({...actual,parts:2},'','twins')).sort((a,b)=>a-b),[5,11,12,13]);
 const film={...actual,opt:spaceSettings({cover:'film'})};
 assert.deepEqual(ids(projectResults(film)).sort((a,b)=>a-b),[6,7,8,10,19,24,25,26,27,28]);
 assert.equal(projectResults({...film,fit:false}).length,exampleProjects.length);
 assert.equal(projectResults({...actual,parts:3}).length,0);
 const html=projectCards(projectResults(actual,'blue sofa'),ru=>ru,true);
 assert.match(html,/Синий диван/);
 assert.doesNotMatch(html,/HD6/);
});

test('applying an interior copies room choices and keeps shell, equipment and personal constraints',()=>{
 const original=spaceSettings({style:'timber',storageMode:'full',seed:86,variant:4,windows:'reference',waterSource:'tank',
  climate:'plain',days:6,width:1,supply:'4/7',heat:'4/2',boiler:'shared-gas',delta:17,side:-1,level:'ground',flow:78});
 const before=structuredClone(original);
 const next=interiorSettings(original,projectExample('16').settings);
 assert.equal(next.sofaTone,'blue');
 assert.equal(next.style,'capsule');
 assert.equal(next.variant,0);
 assert.equal(next.editions.timber.storageMode,'full');
 for(const k of ['cover','windows','waterSource','climate','days','width','supply','heat','boiler','delta','side','level','flow'])
  assert.deepEqual(next[k],before[k],k);
 assert.deepEqual(original,before);
 const studio=interiorSettings({...original,cover:'canvas'},projectExample('8').settings);
 assert.equal(studio.cover,'canvas');
 assert.equal(studio.purpose,'art');
 assert.deepEqual(studio.mix,['music','work']);
 assert.equal(interiorSettings(studio,projectExample('22').settings),null);
 assert.equal(interiorSettings(studio,projectExample('16').settings),null);
 assert.equal(interiorSettings(original,projectExample('10').settings),null);
});

test('a solver result with missing facilities is never a successful placement',()=>{
 const home=spaceSettings({people:2,guests:1});
 assert.equal(placementProblem({error:'door'},home),'door');
 assert.equal(placementProblem({best:{permanent:2}},home),'beds');
 assert.equal(placementProblem({best:{permanent:2,sofaBed:true}},home),null);
 assert.equal(placementProblem({best:{permanent:2},annex:{capacity:2}},home),null);
 const cells=interiorSettings(home,projectExample('15').settings);
 const room={permanent:2,sofaBed:true};
 assert.equal(placementProblem({best:room},cells),'table');
 assert.equal(placementProblem({best:{...room,podium:{}}},cells),null);
 const wet=spaceSettings({purpose:'pool',poolMode:'sauna'});
 assert.equal(placementProblem({best:{pool:null,unplaced:2}},wet),'pool');
 assert.equal(placementProblem({best:{pool:{}}},wet),'sauna');
 assert.equal(placementProblem({best:{pool:{},sauna:{}}},wet),null);
 const day=spaceSettings({purpose:'art',places:4});
 assert.equal(placementProblem({best:{places:3,unplaced:1}},day),'places');
 assert.equal(placementProblem({best:{places:4},annex:{best:{unplaced:1}}},day),'places');
 assert.equal(placementProblem({best:{places:4,absent:['work']}},day),'zones');
 const wcLoss={best:{places:4,wcStatus:'no-fit'}};
 assert.equal(placementProblem(wcLoss,day),'wc');
 assert.equal(placementProblem({best:{pool:{},wcStatus:'no-fit'}},{...wet,poolMode:'basin'}),null);
 assert.equal(placementProblem({best:{pool:{},wcStatus:'no-fit'}},{...wet,poolMode:'basin',sewage:'wc'}),'wc');
});

test('a garden transfers its plants and overhead supports only when a garden is requested',()=>{
 const original=spaceSettings({trellis:'off',planting:'reed'});
 const garden=interiorSettings(original,projectExample('28').settings);
 assert.equal(garden.planting,'tropical');
 assert.equal(garden.trellis,'auto');
 const studio=interiorSettings(original,projectExample('24').settings);
 assert.equal(studio.planting,'reed');
 assert.equal(studio.trellis,'off');
});

test('the landing page only offers to fit rooms also available for that shell in the editor',async()=>{
 const {interiors,canOfferFit}=await import('../src/showcase.js');
 for(const parts of [1,2,3])for(const cover of ['panels','canvas','film']){
  const eligible=ids(projectResults({...current,parts,opt:spaceSettings({cover}),fit:true}));
  for(const entry of interiors)
   assert.equal(canOfferFit(entry,parts,cover),eligible.includes(entry.example),[entry.id,parts,cover].join(' '));
 }
});
