import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyScenario} from '../src/room-scenarios.js';
import {spaceSettings} from '../src/space-settings.js';
import {wardrobeWidth} from '../src/space-wardrobe-plan.js';
import {timberForms,timberDesign,timberRoute,timberURL} from '../src/timber-design.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {timberMeshes} from '../src/timber-mesh.js';

test('city cases are independent of resource regions and manual settings',()=>{
 const s=spaceSettings({city:'moscow',climate:'plain',cabinetCm:120,seatCm:65});
 assert.equal(s.climate,'plain');assert.equal(wardrobeWidth(s),1.2);
 assert.equal(supplyScenario(s).watts,330);
 assert.equal(supplyScenario({...s,city:'krasnodar'}).watts,270);
 assert.equal(supplyScenario({...s,season:'summer',city:'krasnodar'}).watts,210);
 assert.equal(supplyScenario(spaceSettings({city:'constructor'})),null);
});
test('new forms share dry wall finishes, desk widths and URL settings',()=>{
 for(const type of Object.keys(timberForms)){
  const c=timberDesign(type,{interior:'work',lining:'fabric',deskCm:120,bedCm:160,cabinetCm:96,city:'moscow'});
  assert.deepEqual(timberRoute(new URL(timberURL(c),'http://localhost/')).config,c);
  const model=buildTimberFrame(c),mesh=timberMeshes(model);
  assert.ok(mesh.layers.interior_lining.userData.interior,type);
  assert.equal(mesh.layers.interior_lining.material.color.getHex(),0xd2cabb);
  const table=model.beams.find(b=>b.name==='Рабочий стол');
  assert.ok(table&&Math.abs(table.length-1.2)<.0001,type);
  mesh.dispose();
 }
});

test('all 18 published configurations round trip and have an album',async()=>{
 const {roomEdition}=await import('../src/room-editions.js');
 const {readFile}=await import('node:fs/promises');
 const {roomPage}=await import('../scripts/room-gallery.mjs');
 const {roomHomes}=await import('../src/house-stories.js');
 assert.ok(!(await readFile('index.html','utf8')).includes('id="room-editions"'));
 for(const id of Object.keys(timberForms)){
  for(const i of [0,1]){
   const c=roomEdition(id,i),href=timberURL(c);
   const home=roomHomes.find(h=>h.type===id),view=home.items[i];
   const front=roomPage(home,view);
   assert.ok(front.includes('data-shots="2"'));
   assert.ok(front.includes('rooms/'+view.id+'-photo.jpg'));
   assert.ok(front.includes('rooms/'+view.id+'-outside-photo.jpg'));
   assert.ok(front.includes('rooms/'+view.id+'-plan.svg'));
   assert.doesNotMatch(front,/rooms\/[\w-]+(?<!-photo)\.jpg/);
   assert.ok(front.includes('ink-'+(i?view.id:home.id)+'-cut.svg'));
   assert.doesNotMatch(front,/series-room-|kit-price|id="materials"|id="systems"/);
   assert.ok(view.name.every(s=>s.trim().length>0));
   assert.equal((front.match(/data-frame="/g)??[]).length,4);
   assert.equal((await readFile('assets/rooms/'+view.id+'.glb')).toString('ascii',0,4),'glTF');
   assert.ok(front.includes(href.replaceAll('&','&amp;')+'#group-space'));
   assert.deepEqual(timberRoute(new URL(href,'http://localhost/')).config,c);
   assert.ok(!buildTimberFrame(c).levels.room.missing);
  }
  assert.equal((await readFile('assets/rooms/'+id+'.pdf')).toString('ascii',0,5),'%PDF-');
 }
});

test('home annex without its own activity layout does not add a duplicate WC camera',async()=>{
 const {programmeViews}=await import('../src/space-program-views.js');
 const result=programmeViews({best:{},annex:{mode:'sleep',regions:[]}});
 assert.equal(result.views['public-wc'],undefined);
});
