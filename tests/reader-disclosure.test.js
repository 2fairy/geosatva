import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPage} from '../scripts/project-page.mjs';
import {roomPage} from '../scripts/room-gallery.mjs';
import {houseStories,roomHomes} from '../src/house-stories.js';
import {kitExample} from '../src/project-kit.js';

test('priced reader shows the kit estimate once in the controls and once in the full worksheet',()=>{
 const stats={cover:'canvas',purpose:'empty',width:5,depth:5,height:4,floorArea:20,parts:1,
  ribCount:110,entryCount:10,ribLength:115,portalLength:8,coverArea:75,zipLength:4};
 const item=houseStories.find(home=>home.id==='tent').items[0];
 const sheets=[{title:['Устройство','Assembly'],kind:'assembly',note:['План','Plan'],paths:[],labels:[]}];
 const html=projectPage({item,stats,sheets,panelPages:{},files:new Proxy({},{get:()=>3040})});
 const kit=kitExample(stats).kit.toLocaleString('ru-RU')+' ₽';
 assert.ok(html.includes('id="kit-preview">≈ '+kit+'<'));
 assert.ok(html.includes('id="kit-price" aria-live="polite">'+kit+'<'));
 const controls=html.slice(html.indexOf('class="page chapter-choices"'),html.indexOf('id="systems"'));
 assert.deepEqual([...controls.matchAll(/aria-controls="(\w+)" aria-expanded="false"/g)].map(m=>m[1]),['systems','materials']);
 assert.match(controls,/shell\.svg/);
 assert.equal((html.match(/class="chapter-close"/g)??[]).length,2);
 for(const id of ['systems','materials']){
  assert.ok(html.includes('href="#'+id+'"'));
  assert.ok(html.includes('id="'+id+'" aria-labelledby="'+id+'-title"'));
 }
});

test('unpriced reader has neither estimates nor links to technical chapters',()=>{
 const html=roomPage(roomHomes[0]);
 assert.doesNotMatch(html,/chapter-choices|kit-preview|kit-price|href="#(?:systems|materials)"/);
});

test('download summary reflects the selected models and stays closed until requested',()=>{
 const home=roomHomes[0];
 for(const selection of [null,home.items[0]]){
  const html=roomPage(home,selection);
  const panel=html.match(/<details class="page files" id="files">([\s\S]*?)<\/details>/)[1];
  const count=selection?3:2+home.items.length;
  assert.equal((panel.match(/class="file" href=/g)||[]).length,count);
  assert.match(panel,new RegExp('· '+count+'</span>'));
  assert.match(panel,/PDF · GLB/);
  assert.doesNotMatch(panel,/NaN|undefined/);
 }
});
