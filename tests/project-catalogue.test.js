import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectResults,projectCards,projectFilters} from '../src/project-catalogue.js';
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
