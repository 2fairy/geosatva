import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';
import {assemblePages} from '../scripts/assemble-pages.mjs';
import {exampleProjects,projectExample} from '../src/space-use.js';
import {houses,interiors,exampleLink,fitLink} from '../src/showcase.js';
import {collection} from '../src/house-catalog.js';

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
 assert.ok(!front.includes('src/entry.js')&&!front.includes('modulepreload')&&!front.includes('<canvas'));
 assert.ok(front.includes('id="houses"')&&front.includes('id="interiors"'));
 assert.ok(page.includes('./src/space-controls.css'+query));
 assert.ok(page.includes('./src/project-catalogue.css'+query));
 assert.ok(page.includes('./src/entry.js'+query));
 assert.ok(!page.includes('type="importmap"'));
 assert.ok(preload.length>0);
 const sources=Object.keys(metafile.inputs),output=Object.entries(metafile.outputs);
 const welcome=output.find(([,info])=>info.entryPoint==='src/welcome.js')?.[1];
 assert.deepEqual(Object.keys(welcome.inputs).sort(),['src/showcase.js','src/welcome.js']);
 // Only the tiny launch hand-off and bundler helpers may be shared with the editor.
 for(const item of welcome.imports){
  const runtime=metafile.outputs[item.path];
  assert.ok(Object.keys(runtime.inputs).every(file=>file==='src/project-intent.js'));
  assert.equal(runtime.imports.length,0);
 }
 for(const item of [...houses,...interiors]){
  for(const suffix of ['','-s','-model']){
   const image=await readFile(join(root,'assets','stories',item.id+suffix+'.jpg'));
   assert.equal(image.readUInt16BE(),0xffd8);
  }
  const link=exampleLink(item,interiors.includes(item));
  if(item.shape)assert.ok(['tria','zome'].some(k=>collection(k).some(([v])=>v===item.shape)));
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
