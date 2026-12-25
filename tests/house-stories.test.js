import {test} from 'node:test';
import assert from 'node:assert/strict';
import {houseStories,storyPath,storyHome,storyKey,roomPath,separateCover,houseCover,currentPhotoOrder,rooms} from '../src/house-stories.js';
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
  const form=!interiors.includes(item);
  if(form){
   assert.match(html,/id="open-design" href="[^"]*room=empty#group-house"/);
   assert.ok(html.includes('assets/forms/'+home.id));
   assert.ok(html.includes('href="../files/'+storyKey(item)+'/project.json"'));
   assert.ok(!html.split('class="page opening"')[1].split('</section>')[0].includes('stories/'));
   continue;
  }
  const roomPhotos=[...html.matchAll(/data-photo="([\w-]+)"/g)].map(m=>m[1]);
  assert.deepEqual(roomPhotos,currentPhotoOrder(item.id).map(x=>x.id));
  const targets=[...html.matchAll(/<a class="opening-image" data-photo="([\w-]+)" href="([^"]+)"/g)].map(m=>[m[1],m[2]]);
  assert.ok(html.includes(`<div class="opening-image" data-photo="${item.id}">`));
  assert.deepEqual(targets,currentPhotoOrder(item.id).slice(1).map(entry=>[entry.id,'../'+roomPath(entry.id)]));
  assert.equal((html.match(/sites\/duo-(?:wc|shower|hammock)\.jpg/g)??[]).length,storyKey(item)==='example-11'?3:0);
  assert.equal(html.includes('data-path="../'+roomPath(item.id)+'"'),true);
  assert.equal(/data-zoom="(?:model|photo)"|Кадр из редактора|-model\.jpg/.test(html),false);
  assert.ok(html.includes('href="../files/'+storyKey(item)+'/project.json"'));
  assert.ok(!/room-links|data-zoom|id="enlarge"|id="shape-detail"/.test(html));
  assert.ok(html.includes('sites/series-'+home.id+'.jpg'));
  assert.ok(html.includes('files/'+storyKey(item)+'/shell.svg'));
  for(const name of ['wordmark','wordmark-latin'])assert.ok(html.includes('assets/geosatva.svg#'+name+'"'));
  assert.ok(html.indexOf('id="structure"')<html.indexOf('sites/series-'));
  assert.ok(html.indexOf('id="files"')<html.lastIndexOf('id="contact"'));
  assert.ok(html.includes('href="#contact"'));
  assert.match(html,/href="https:\/\/t\.me\/Bearlove_Gregory"[^>]*>[^<]*@Bearlove_Gregory<\/a>/);
  if(separateCover(home)){
   assert.equal((html.match(/data-outside="/g)||[]).length,1);
   assert.ok(html.includes('href="../'+storyPath(home.id)+'"'));
   if(home.id===item.id){
    const landing=projectPage({item,stats,plans:null,sheets:[{title:['Устройство','Assembly'],kind:'assembly',note:['План','Plan'],paths:[],labels:[]}],panelPages:{},files,coverFirst:true});
    assert.ok(landing.includes('data-path="../'+storyPath(item.id)+'"'));
    assert.ok(landing.includes('data-outside="'+home.id+'"'));
    assert.ok(landing.includes('href="../'+roomPath(item.id)+'"'));
    assert.ok(landing.includes('assets/forms/'+home.id));
   }
  }
  assert.equal(/оконных граней|рабочих мест|мест для работы|на шестерых|на двоих/i.test(html.split('<main>')[1].split('id="structure"')[0]),false);
 }
});

test('The HD8 house opens on three exteriors and separates pool choices from living spaces',()=>{
 const home=storyHome('water');
 const html=projectPage({item:home.items[0],stats:{width:8,depth:8,height:5,cover:'canvas',purpose:'pool',hasLayout:true},
  files:new Proxy({},{get:()=>3040}),coverFirst:true,plans:null,sheets:[{title:['Сборка','Assembly'],kind:'assembly',note:['План','Plan'],paths:[],labels:[]}],panelPages:{}});
 const first=html.split('class="page opening"')[1].split('</section>')[0];
 assert.equal((first.match(/<img /g)??[]).length,3);
 assert.doesNotMatch(first,/data-photo|stories\/|href=/);
 assert.match(first,/forms\/water-2/);
 const group=html.split('data-collection="swim"')[1].split('</section>')[0];
 assert.deepEqual([...group.matchAll(/data-photo="(\w+)"/g)].map(m=>m[1]),['water','basin']);
 assert.ok(html.includes('data-collection="living"')&&html.includes('data-collection="work"'));
 assert.doesNotMatch(html,/data-choice=|data-switcher/);
 assert.ok(html.indexOf('section-empty.svg')<html.indexOf('section.svg'));
 assert.equal((html.match(/data-frame=/g)??[]).length,0);
});

test('All catalogue paths are unique and editor plans belong to known forms',async()=>{
 const {homeCatalogue,additionalRooms,roomHomes}=await import('../src/house-stories.js');
 const forms=new Set(homeCatalogue.map(h=>h.id));
 const paths=[...interiors.map(i=>roomPath(i.id)),...roomHomes.flatMap(h=>h.items.map(v=>v.path)),...additionalRooms.map(v=>v.path)];
 assert.equal(forms.size,28);
 assert.equal(paths.length,45);
 assert.equal(new Set([...paths,...Array.from(forms,id=>id+'/')]).size,73);
 for(const path of paths)assert.ok(forms.has(path.split('/')[0]),path);
});
