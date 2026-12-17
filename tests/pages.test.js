import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,access,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {assemblePages} from '../scripts/assemble-pages.mjs';
import {exampleProjects} from '../src/space-use.js';

test('published runtime includes the interior, worker graph, preview images and exports',async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'geosatva-pages-'));
 t.after(()=>rm(tmp,{recursive:true,force:true}));
 const root=join(tmp,'geosatva');
 await assemblePages(root,'123456abcdef7890');
 const read=name=>readFile(join(root,name),'utf8');
 const page=await read('index.html');
 const query='?v=123456abcdef';
 assert.ok(page.includes('./src/project-catalogue.css'+query));
 const three=JSON.parse(page.match(/<script type="importmap">(.+?)<\/script>/)[1]).imports.three;
 assert.ok(three.endsWith(query));
 assert.ok((await read('src/three-runtime.js')).includes('.'+three));
 assert.ok((await read('src/space-view.js')).includes('Reflector.js'+query));
 assert.ok((await read('src/space-ui.js')).includes('./space-view.js'+query));
 assert.ok((await read('src/editor-flow.js')).includes('./space-layout-worker.js'+query));
 for(const name of ['three/examples/jsm/objects/Reflector.js','three/build/three.core.js',
  'openskp/dist/index.mjs','flatbuffers/mjs/flatbuffers.js','jspdf/dist/jspdf.umd.min.js']){
  await access(join(root,'node_modules',name));
 }
 for(let i=1;i<=exampleProjects.length;i++){
  const jpg=await readFile(join(root,'assets','projects',String(i).padStart(2,'0')+'.jpg'));
  assert.equal(jpg.readUInt16BE(),0xffd8);
 }
 for(const name of ['.git','server.js','outputs','scripts','tests','node_modules/sculta-3d']){
  await assert.rejects(access(join(root,name)),{code:'ENOENT'});
 }
 await assert.rejects(assemblePages(root,'123456abcdef7890'),{code:'EEXIST'});
});
