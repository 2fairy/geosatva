import {test} from 'node:test';
import assert from 'node:assert/strict';
import {houseStories,storyPath,storyHome,storyKey,currentPhotoOrder,rooms} from '../src/house-stories.js';
import {houses,interiors} from '../src/showcase.js';
import {projectPage} from '../scripts/project-page.mjs';
import {projectKey} from '../scripts/project-models.mjs';

test('Each photograph belongs to one house, retaining its original active variant',()=>{
 const stories=[...houses,...interiors],keys=new Map();
 assert.equal(houseStories.length,14);
 assert.deepEqual(houseStories.flatMap(h=>h.items.map(x=>x.id)).sort(),stories.map(x=>x.id).sort());
 for(const item of stories){
  const home=storyHome(item.id);
  assert.ok(home.items.includes(item));
  assert.equal(rooms[item.id].length,3);
  assert.equal(storyKey(item),projectKey(item));
  assert.equal(keys.get(storyKey(item))??home.id,home.id);
  keys.set(storyKey(item),home.id);
  const album=currentPhotoOrder(item.id);
  assert.equal(album[0],item);
  assert.deepEqual(new Set(album),new Set(home.items));
  assert.equal(storyPath(item.id),home.id+'/'+(home.id===item.id?'':item.id+'.html'));
 }
 assert.equal(keys.size,26);
 assert.throws(()=>storyPath('toString'));
 assert.equal(storyPath('yoga'),'glade/yoga.html');
 assert.equal(storyPath('kids'),'pair/kids.html');
});

test('All room routes lead with the selected photograph, show the full house, and offer files for that variant only',()=>{
 const stats={width:6,depth:6,height:4,floorArea:30,cover:'canvas',purpose:'empty',ribLength:31,coverArea:70};
 for(const home of houseStories)for(const item of home.items){
  const files=new Proxy({},{get:()=>3040});
  const html=projectPage({item,stats,plans:null,sheets:[{title:['Устройство','Assembly'],kind:'assembly',note:['План','Plan'],paths:[],labels:[]}],panelPages:{},files});
  const roomPhotos=[...html.matchAll(/data-photo="([\w-]+)"/g)].map(m=>m[1]);
  assert.deepEqual(roomPhotos,currentPhotoOrder(item.id).map(x=>x.id));
  const targets=[...html.matchAll(/<a class="opening-image" data-photo="([\w-]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]);
  assert.ok(html.includes(`<div class="opening-image" data-photo="${item.id}">`));
  assert.deepEqual(targets,currentPhotoOrder(item.id).slice(1).map(entry=>[entry.id,'../'+storyPath(entry.id)]));
  assert.equal((html.match(/sites\/duo-(?:wc|shower|hammock)\.jpg/g)??[]).length,home.id==='pair'?3:0);
  assert.equal(html.includes('data-path="../'+storyPath(item.id)+'"'),true);
  assert.equal(/data-zoom="(?:model|photo)"|Кадр из редактора|-model\.jpg/.test(html),false);
  assert.ok(html.includes('href="../files/'+storyKey(item)+'/project.json"'));
  for(const other of home.items){
   if(home.items.length>1)assert.ok(html.includes('href="../'+storyPath(other.id)+'"'));
   assert.ok(html.includes('sites/'+storyKey(other)+'.jpg'));
  }
  assert.equal(/оконных граней|рабочих мест|мест для работы|на шестерых|на двоих/i.test(html.split('<main>')[1].split('id="structure"')[0]),false);
 }
});
