import {roomPhotos} from '../src/room-life.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {homeCatalogue,nextHome,roomHomes} from '../src/house-stories.js';
import {roomPage,roomRoutes} from '../scripts/room-gallery.mjs';
import {timberRoute} from '../src/timber-design.js';

test('one continuous catalogue keeps the original six at the front',()=>{
 assert.deepEqual(homeCatalogue.slice(0,6).map(h=>h.id),['pair','water','library','glade','longhall','film']);
 const seen=new Set();
 let h=homeCatalogue[0];
 while(!seen.has(h.id)){seen.add(h.id);h=nextHome(h)}
 assert.equal(seen.size,homeCatalogue.length);
 assert.equal(h,homeCatalogue[0]);
 assert.equal(new Set(roomHomes.flatMap(h=>h.items.map(v=>v.path))).size,18);
});

test('each empty concept links to both versions and each interior leads with its own matching pair',async()=>{
 const checked=new Set();
 for(const h of roomHomes)for(const v of [null,...h.items]){
  const page=roomPage(h,v,'abcdef123456');
  const lead=page.split('class="house-photos"')[1].split('</section>')[0];
  const shots=[...lead.matchAll(/src="[^"]*rooms\/([^"?]+)/g)].map(m=>m[1]);
  const view=v??h.items[0];
  const photos=roomPhotos[view.id];
  const pair=photos?[photos.outside+'.jpg',photos.inside+'.jpg']:[(view.i?view.id+'-outside':h.id)+'.jpg',view.id+'.jpg'];
  assert.deepEqual(shots,v?pair.reverse():[]);
  if(!v){
   assert.ok(lead.includes('forms/'+h.id));
   assert.match(page,/id="open-design" href="[^"]*room=empty/);
  }
  for(const item of h.items){
   assert.ok(page.includes('room='+item.mode));
   assert.ok(page.includes(item.name[0]));
  }
  for(const [,file] of page.matchAll(/(?:src|href)="\.\.\/\.\.\/(assets\/(?:rooms|plates)\/[^"?]+)\?/g)){
   if(checked.has(file))continue;
   checked.add(file);
   assert.ok((await stat(file)).size>500,file);
   if(file.endsWith('.svg'))assert.doesNotMatch(await readFile(file,'utf8'),/NaN|undefined|Infinity/);
  }
  assert.ok(page.includes('#group-space'));
  assert.ok(!page.includes('series-room-'));
 }
 assert.ok(checked.size>=100);
});

test('the saucer is a public pavilion and its reader omits residential copy',()=>{
 const h=roomHomes.find(h=>h.type==='saucer');
 assert.deepEqual(h.items.map(v=>[v.kind,v.mode]),[['public','music'],['public','tea']]);
 assert.match(roomPage(h),/Общественный павильон/);
 for(const v of h.items)assert.doesNotMatch(roomPage(h,v),/Вечер вдвоём|Чай на двоих|room-saucer-rest|room=rest/);
});

test('lookout variants have shareable pages with matching facades, drawings, downloads and editor links',async()=>{
 const home=roomHomes.find(h=>h.type==='lookout'),routes=roomRoutes(home);
 assert.deepEqual(routes.map(r=>r.path),[
  'room-lookout/','room-lookout/library.html','room-lookout/rest.html',
  'room-lookout/wood.html','room-lookout/library-wood.html','room-lookout/rest-wood.html'
 ]);
 for(const {path,view,balcony} of routes){
  const page=roomPage(home,view,'abcdef123456',balcony),wood=balcony==='original';
  const url=page.match(/id="open-design" href="([^"]+)"/)[1].replaceAll('&amp;','&');
  const editor=timberRoute(new URL(url,'https://example.com/projects/'+path)).config;
  assert.equal(editor.balcony,balcony);
  assert.equal(editor.interior,view?.mode??'empty');
  const choices=page.match(/<nav class="facade-choice"[^>]*>(.*?)<\/nav>/s)[1];
  assert.equal((choices.match(/aria-current="page"/g)??[]).length,1);
  assert.ok(choices.includes(`href="../${path}" aria-current="page"`));
  assert.ok(page.includes(wood?'lookout-original.pdf':'lookout.pdf'));
  if(view){
   assert.ok(page.includes(view.id+(wood?'-wood-outside-photo.jpg':'-outside-photo.jpg')));
   assert.ok(page.includes(view.id+(wood?'-wood-plan.svg':'-plan.svg')));
   assert.ok(page.includes(view.id+(wood?'-wood.glb':'.glb')));
  }else{
   assert.ok(page.includes('room-lookout'+(wood?'-wood':'')+'-photo.jpg'));
   assert.ok(page.includes(wood?'10,02':'10,6'));
  }
  for(const [,asset] of page.matchAll(/(?:src|href)="\.\.\/\.\.\/(assets\/[^"?]*-wood[^"?]+)\?/g)){
   assert.ok((await stat(asset)).size>500,asset);
  }
 }
});

test('reject a stale facade or export before copying the pavilion images',async()=>{
 const {checkRoomSource}=await import('../scripts/room-gallery.mjs');
 const {roomEdition}=await import('../src/room-editions.js');
 const {timberURL}=await import('../src/timber-design.js');
 const music=roomEdition('saucer',0),tea=roomEdition('saucer',1);
 checkRoomSource('saucer',0,timberURL(music),music);
 assert.throws(()=>checkRoomSource('saucer',0,timberURL(tea),music),/Stale/);
 assert.throws(()=>checkRoomSource('saucer',0,timberURL(music),tea),/Stale/);
});
