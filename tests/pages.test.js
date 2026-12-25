import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';
import {assemblePages} from '../scripts/assemble-pages.mjs';
import {exampleProjects,projectExample} from '../src/space-use.js';
import {houses,interiors,exampleLink,fitLink,filtersFor,chaptersFor,otherView} from '../src/showcase.js';
import {houseStories} from '../src/house-stories.js';
import {linkedShape} from '../src/house-catalog.js';

test('published runtime includes the interior, worker graph, preview images and exports',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'geosatva-pages-'));
 t.after(()=>rm(tmp,{recursive:true,force:true}));
 const root=join(tmp,'geosatva');
 const {metafile,preload}=await assemblePages(root,'123456abcdef7890');
 const read=name=>readFile(join(root,name),'utf8');
 const front=await read('index.html'),page=await read('editor.html');
 const query='?v=123456abcdef';
 assert.ok(front.includes('./src/welcome.js'+query));
 assert.ok(front.includes('./src/welcome.css'+query));
 // Both the masthead and the signature use the versioned vector master.
 const logo=await read('assets/geosatva.svg');
 for(const id of ['wordmark','wordmark-latin']){
  assert.ok(logo.includes('id="'+id+'"'));
  assert.equal(front.split('./assets/geosatva.svg'+query+'#'+id+'"').length-1,2);
 }
 const triangle=(await read('icon.svg')).match(/fill="#fff" d="([^"]+)"/)[1];
 assert.ok(logo.includes('d="'+triangle+'"'));
 assert.ok((await read('assets/geosatva-horizontal.svg')).includes('d="'+triangle+'"'));
 assert.ok(!front.includes('src/entry.js')&&!front.includes('modulepreload')&&!front.includes('<canvas'));
 assert.ok(front.includes('id="houses"')&&front.includes('id="interiors"'));
 assert.equal((front.match(/class="specimen"/g)||[]).length,6);
 for(const id of ['pair','water','library','glade','longhall','film']){
  assert.ok(front.includes('href="./projects/'+id+'/"'));
  for(const suffix of ['','-cut']){
   const file='assets/plates/ink-'+id+suffix+'.svg';
   assert.ok(front.includes('./'+file+query));
   assert.match(await read(file),/viewBox="0 0 800 800"/);
  }
 }
 assert.doesNotMatch(front,/id="shape-(?:detail|sheet)"|В разрезе|Логотип SVG|В мой купол|Изображения созданы с помощью/);
 for(const name of ['open-frame','open-frame-s']){
  const file='assets/stories/'+name+'.jpg';
  assert.ok(front.includes('./'+file+query));
  const image=await readFile(join(root,file));
  assert.equal(image.readUInt16BE(),0xffd8);
 }
 assert.ok(page.includes('./src/space-controls.css'+query));
 assert.ok(page.includes('./src/project-catalogue.css'+query));
 assert.ok(page.includes('./src/entry.js'+query));
 assert.ok(!page.includes('type="importmap"'));
 assert.ok(preload.length>0);
 const sources=Object.keys(metafile.inputs),output=Object.entries(metafile.outputs);
 for(const file of ['src/project-reader.js','src/project-reader.css','assets/manrope-variable.ttf','assets/geosatva-horizontal.svg',
  'src/project-share.css','src/site-offer.css','src/stay-calculator.css'])
  await access(join(root,file));
 const reader=output.find(([,info])=>info.entryPoint==='src/project-reader.js')?.[1];
 assert.ok(reader);
 assert.ok(!Object.keys(reader.inputs).some(path=>path.includes('three/')||path.includes('jspdf')));
 const welcome=output.find(([,info])=>info.entryPoint==='src/welcome.js')?.[1];
 assert.deepEqual(Object.keys(welcome.inputs).sort(),[
  'src/house-stories.js','src/offer-estimate.js','src/room-life.js','src/room-uses.js','src/showcase.js','src/site-offer.js','src/stay-calculator.js','src/welcome.js'
 ]);
 // Only the tiny launch hand-off and bundler helpers may be shared with the editor.
 for(const item of welcome.imports){
  const runtime=metafile.outputs[item.path];
  assert.ok(Object.keys(runtime.inputs).every(file=>['src/project-intent.js','src/site-dialogs.js'].includes(file)),item.path);
  assert.ok(runtime.imports.every(child=>Object.keys(metafile.outputs[child.path].inputs).every(f=>f==='src/project-intent.js')));
 }
 for(const {id} of houseStories){
  assert.equal((await readFile(join(root,'assets','sites','series-'+id+'.jpg'))).readUInt16BE(),0xffd8);
 }
 assert.equal((await readFile(join(root,'assets','sites','hd8-coast.jpg'))).readUInt16BE(),0xffd8);
 for(const {id} of houseStories)for(const suffix of ['','-cut']){
  assert.ok((await read('assets/plates/ink-'+id+suffix+'.svg')).includes('viewBox="0 0 800 800"'));
 }
 for(const item of [...houses,...interiors]){
  for(const suffix of ['','-s']){
   const image=await readFile(join(root,'assets','stories',item.id+suffix+'.jpg'));
   assert.equal(image.readUInt16BE(),0xffd8);
  }
  const key=item.shape??('example-'+item.example);
  assert.equal((await readFile(join(root,'assets','sites',key+'.jpg'))).readUInt16BE(),0xffd8);
  await assert.rejects(access(join(root,'assets','stories',item.id+'-model.jpg')),/ENOENT/);
  await assert.rejects(access(join(root,'assets','plates',key+'-shell.jpg')),/ENOENT/);
  const link=exampleLink(item,interiors.includes(item));
  if(item.shape)assert.ok(linkedShape(item.shape),item.shape);
  else assert.ok(projectExample(String(item.example)));
  assert.equal(link.split('#')[1],interiors.includes(item)?'group-space':'group-house');
  if(interiors.includes(item))assert.equal(fitLink(item),'./editor.html?fit='+item.example+'#group-space');
 }
 assert.ok(front.includes('location.replace(\'./editor.html\'+location.search+location.hash)'));
 // Packing the shell must not make the furniture, PDF or SKP libraries
 // eager. Static preloads and action-only chunks are intentionally distinct.
 const startup=output.filter(([path,info])=>preload.includes(basename(path))||info.entryPoint==='src/entry.js');
 const bootSources=new Set(startup.flatMap(([,info])=>Object.keys(info.inputs)));
 for(const file of ['src/space-view.js','src/report.js','src/construction-sheets.js',
  'node_modules/openskp/dist/index.mjs','node_modules/three/examples/jsm/objects/Reflector.js']){
  assert.ok(sources.includes(file),file);
  assert.ok(!bootSources.has(file),file);
 }
 assert.equal(sources.filter(x=>x.endsWith('/three.module.js')).length,1);
 for(const name of preload)assert.ok(page.includes('href="./src/'+name+query+'"'));
 assert.ok(output.length<sources.length/2);
 const all=[];
 for(const [path] of output){
  const source=await read('src/'+basename(path));
  all.push(source);
  for(const [,url] of source.matchAll(/['"](\.\/[\w.-]+\.js(?:\?v=\w+)?)['"]/g)){
   assert.ok(url.endsWith(query),url);
   await access(join(root,'src',url.split('?')[0]));
  }
 }
 for(const source of sources.filter(x=>x.endsWith('-worker.js'))){
  const name=basename(source);
  assert.ok(all.some(code=>code.includes('./'+name+query)),name);
  await access(join(root,'src',name));
 }
 await access(join(root,'node_modules/jspdf/dist/jspdf.umd.min.js'));
 for(const pkg of ['three','jspdf','openskp','fflate','flatbuffers','earcut'])await access(join(root,'node_modules',pkg,'LICENSE'));
 for(let i=1;i<=exampleProjects.length;i++){
  const jpg=await readFile(join(root,'assets','projects',String(i).padStart(2,'0')+'.jpg'));
  assert.equal(jpg.readUInt16BE(),0xffd8);
 }
 for(const name of ['.git','server.js','outputs','scripts','tests','node_modules/sculta-3d']){
  await assert.rejects(access(join(root,name)),{code:'ENOENT'});
 }
 await assert.rejects(assemblePages(root,'123456abcdef7890'),{code:'EEXIST'});
});

test('the bilingual catalogue has equal triptychs, real room categories and matching views',()=>{
 const stories=[...houses,...interiors];
 assert.equal(new Set(stories.map(s=>s.id)).size,stories.length);
 assert.ok(houses.length>=9&&interiors.length>=18);
 assert.ok(houses.some(s=>s.shape&&linkedShape(s.shape).nodes.length===3));
 assert.deepEqual(new Set(interiors.map(s=>projectExample(String(s.example)).system)),new Set(['hexa','tria','zome']));
 for(const group of [houses,interiors]){
  const choices=filtersFor(group);
  for(const key of Object.keys(choices)){
   const selection=group.filter(s=>key==='all'||s.kind===key);
   assert.ok(selection.length>=2,key);
   assert.ok(choices[key][0]&&choices[key][1]);
  }
  for(const item of group){
   assert.ok(choices[item.kind]&&item.kind!=='all');
   assert.ok([...item.title,...item.caption].every(s=>s.trim()));
   const counterpart=otherView(item);
   if(counterpart){
    assert.equal(otherView(counterpart),item);
    assert.ok(item.example&&item.example===counterpart.example);
    assert.ok(!group.includes(counterpart));
   }
  }
 }
 assert.ok(houses.filter(otherView).length>=4);
 for(const group of [houses,interiors]){
  const chapters=chaptersFor(group);
  assert.deepEqual(chapters.flatMap(c=>c.items),group);
  for(const {title,items} of chapters){
   assert.ok(title.length===2&&title.every(Boolean));
   assert.equal(items.length,3);
  }
  for(const item of group)assert.ok(item.detail.length===2&&item.detail.every(Boolean),item.id);
 }
 for(const number of [12,13,23]){
  const item=interiors.find(i=>i.example===number);
  assert.equal(!!item.pair,number!==23);
  assert.equal(item.cover,'panels');
 }
});
