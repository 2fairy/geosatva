import {roomPhotos} from '../src/room-life.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {homeCatalogue,nextHome,roomHomes} from '../src/house-stories.js';
import {roomPage} from '../scripts/room-gallery.mjs';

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

test('reject a stale facade or export before copying the pavilion images',async()=>{
 const {checkRoomSource}=await import('../scripts/room-gallery.mjs');
 const {roomEdition}=await import('../src/room-editions.js');
 const {timberURL}=await import('../src/timber-design.js');
 const music=roomEdition('saucer',0),tea=roomEdition('saucer',1);
 checkRoomSource('saucer',0,timberURL(music),music);
 assert.throws(()=>checkRoomSource('saucer',0,timberURL(tea),music),/Stale/);
 assert.throws(()=>checkRoomSource('saucer',0,timberURL(music),tea),/Stale/);
});
