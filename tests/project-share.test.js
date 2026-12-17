import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateSync} from 'node:zlib';
import {readFile} from 'node:fs/promises';
import {exampleDesign} from '../src/house-catalog.js';
import {projectExample} from '../src/space-use.js';
import {spaceSettings} from '../src/space-settings.js';
import {projectFile,readProject} from '../src/project-file.js';
import {materialDefaults} from '../src/timber.js';
import {projectSession,createProjectShare,isProjectLink,readProjectLink,readProjectDocument} from '../src/project-share.js';

const page='https://example.test/geo/editor.html?example=16&fit=2#group-space';
function scene(){
 const sample=projectExample('11'),c=exampleDesign(sample);
 c.space=spaceSettings({...sample.settings,seed:27,water:85});
 c.stock={width:95,depth:60,compensate:true,proportional:false};
 c.glazing={cells:['1/18','2/5'],layout:'[[[1,"4/2"],[2,"4/2"]],96,null]'};
 c.accessories.deck=0;
 return {c,active:2,material:{...materialDefaults,finish:'gold',species:'larch',density:575}};
}
const encode=text=>'#project=v1.'+deflateSync(text).toString('base64url');

test('a project URL shares the native editor state including the active dome, windows and entry only',async()=>{
 const state=scene(),expected=readProject(projectFile(state));
 const {url}=await createProjectShare({...state,preferences:{token:'unrelated'}},page);
 assert.match(url,/^https:\/\/example\.test\/geo\/editor\.html#project=v1\.[A-Za-z0-9_-]+$/);
 assert.ok(url.length<=4096);
 const hash=new URL(url).hash;
 assert.ok(isProjectLink(hash));
 assert.deepEqual(await readProjectLink(hash),expected);
 state.c.nodes[0].w=99;
 assert.deepEqual(await readProjectLink(hash),expected);
 for(const anchor of ['','#share','#group-house','#group-space','#projectGallery']){
  assert.equal(isProjectLink(anchor),false);
 }
});

test('long links fall back to a portable, isolated JSON copy, ordinary saves keep their normal behaviour',async()=>{
 const state=scene();
 state.c.glazing.cells=Array.from({length:2600},(_,i)=>'1/'+i);
 const result=await createProjectShare(state,page);
 assert.equal(result.url,undefined);
 assert.equal(result.reason,'size');
 const normal=projectFile(state);
 assert.deepEqual(readProjectDocument(normal),{copy:false,project:readProject(normal)});
 assert.deepEqual(readProjectDocument(result.file),{copy:true,project:readProject(normal)});
 assert.deepEqual(readProject(result.file),readProject(normal));
});

test('a local file path never goes into a share link',async()=>{
 const state=scene();
 const result=await createProjectShare(state,'file:///Users/private/user/editor.html');
 assert.equal(result.reason,'browser');
 assert.equal(result.url,undefined);
 assert.deepEqual(readProjectDocument(result.file),{copy:true,project:readProject(projectFile(state))});
});

test('linked projects, broken links and JSON copies preserve the local draft through later edits and imports',()=>{
 const writes=[],storage={setItem:(key,data)=>writes.push([key,data])};
 const search='?example=16&fit=2&shape=zd8';
 for(const hash of ['#project=v1.abc','#project=']){
  const session=projectSession({hash,search});
  assert.equal(session.linkedCopy,true);
  assert.equal(session.launch.size,0);
  session.store(storage,'draft',()=>assert.fail('never serialize into a local draft'));
  session.state='error';
  session.store(storage,'draft',()=>assert.fail('errors must stay isolated'));
  session.openFile(false);
  assert.equal(session.state,'copy');
  session.store(storage,'draft',()=>assert.fail('a second import must not unlock autosave'));
 }
 assert.deepEqual(writes,[]);
 const local=projectSession({hash:'#share',search});
 assert.equal(local.linkedCopy,false);
 assert.deepEqual(Object.fromEntries(local.launch),{example:'16',fit:'2',shape:'zd8'});
 local.openFile(false);
 local.store(storage,'draft',()=>'local');
 local.openFile(true);
 local.store(storage,'draft',()=>'copy');
 assert.deepEqual(writes,[['draft','local']]);
});

test('malformed, truncated and oversized compressed projects cannot be opened',async()=>{
 const {url}=await createProjectShare(scene(),page);
 const good=new URL(url).hash;
 const bomb=encode(' '.repeat(70000)+projectFile(scene()));
 assert.ok(bomb.length<4096);
 for(const hash of ['#project=','#project=v2.any','#project=v1.%%%','#project=v1.'+'A'.repeat(5000),
  good.slice(0,-3),good+'~',encode('{}'),bomb]){
  assert.ok(isProjectLink(hash));
  await assert.rejects(readProjectLink(hash));
 }
});

test('external projects reject markup, nested or nonfinite parameters and invalid root geometry before construction',async()=>{
 for(const edit of [
  x=>x.c.design='<svg onload="bad()">',
  x=>x.c.nodes[0].h=1e40,
  x=>x.c.nodes[0].w='8',
  x=>x.c.nodes[0].offset=1e40,
  x=>x.c.nodes[0].size='1',
  x=>x.c.glassBySystem={unknown:{}},
  x=>x.c.nodes[0].parent=2,
  x=>x.c.accessories.constructor={},
  x=>x.c.glazing.cells=[{name:'bad'}],
  x=>x.c.nodes[0].name='&lt;img&gt;',
  x=>x.c.nodes[0].bad=Array.from({length:30}).reduce(v=>[v],0)
 ]){
  const state=scene();edit(state);
  const text=projectFile(state);
  assert.throws(()=>readProjectDocument(text));
  await assert.rejects(readProjectLink(encode(text)));
 }
});

test('the editor keeps sharing next to Save and exposes the manual copy field if clipboard access fails',async()=>{
 const html=await readFile(new URL('../editor.html',import.meta.url),'utf8');
 assert.match(html,/id="saveProject"[^>]*>[^<]+<\/button>\s*<button id="shareProject" type="button"[^>]*disabled>Поделиться проектом<\/button>/);
 assert.match(html,/id="projectLink"[^>]*readonly/);
 assert.match(html,/id="projectCopyNote"[^>]*role="status"[^>]*hidden>.*href="\.\/editor\.html"/);
});
