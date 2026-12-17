import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';

// Node can resolve a package name even when an actual browser worker
// cannot. Check both worker entry points without the page's import map.
function staticImports(name,worker=true){
 const files=new Set([new URL('../src/'+name+'.js',import.meta.url).href]);
 for(const href of files){
  const code=readFileSync(new URL(href),'utf8');
  for(const [,path] of code.matchAll(/^(?:import|export)\s+(?:[^;'"\n]*?\bfrom\s*)?['"]([^'"]+)['"]/gm)){
   if(!worker&&path==='three')continue;
   assert.match(path,/^\.\.?\//,href+' imports '+path);
   files.add(new URL(path,href).href);
  }
 }
 return [...files];
}
test('the layout and search workers require only relative module URLs',()=>{
 for(const name of ['space-layout-worker','space-worker','space-candidate'])staticImports(name);
});

test('window placement and floor plans start without loading the renderer or furniture meshes',()=>{
 const imports=staticImports('space-layout-worker');
 const search=staticImports('space-worker').filter(path=>!path.endsWith('/node_modules/earcut/src/earcut.js'));
 imports.push(...search);
 assert.deepEqual(imports.filter(path=>/\/(node_modules|three-runtime\.js|sculta-parts\.js|kasane-plants\.js)/.test(path)),[]);
});

test('shelter shell and door load without the furnished-room or vegetation generators',()=>{
 const imports=staticImports('space-pavilion',false).map(href=>href.split('/').pop());
 assert.ok(imports.includes('space-tent.js')&&imports.includes('space-pitch.js'));
 assert.deepEqual(imports.filter(name=>['space-details.js','space-kitchen.js','space-garden-model.js',
  'kasane-plants.js','hd6-surfaces.js','meadow-grass.js','meadow-garden.js'].includes(name)),[]);
});

function roundTrip(plan){
 assert.throws(()=>structuredClone(plan),{name:'DataCloneError'});
 const copy=restoreStudy(structuredClone(packStudy(plan)));
 for(const [a,b] of [[plan,copy],[plan.annex,copy.annex]]){
  if(!a)continue;
  for(const p of [[0,0],[.73,-.31],[9,9]]){
   for(const name of ['local','world','inside'])assert.deepEqual(b.shell[name](...p),a.shell[name](...p));
  }
  for(const q of [[-.36,.91,-.27,.83],[8,9,8,9]]){
   assert.equal(b.shell.ceiling(q),a.shell.ceiling(q));
   if(a.link)assert.equal(b.link.blocks(q),a.link.blocks(q));
  }
  if(!a.bands)continue;
  assert.equal(b.bands.profile.clear(0,2),b.bands.standing);
  assert.deepEqual(b.bands.profile.clear(.26,1.48),a.bands.profile.clear(.26,1.48));
  assert.deepEqual(b.bands.profile.vertical(2,.1),a.bands.profile.vertical(2,.1));
  assert.equal(b.best,b.variants[a.variants.indexOf(a.best)]);
  assert.ok(b.glass instanceof Set);
 }
 return copy;
}

test('a rotated study round-trips the chosen variant, room aliases and typed buffers',()=>{
 const plan=spaceStudy(buildFrame(catalogDesign('hd6')),{variant:1},{yaw:.34});
 assert.ok(plan.best,plan.error);
 const buffer=new ArrayBuffer(16);
 plan.samples=[new Int32Array(buffer),new Float32Array(buffer)];
 const copy=roundTrip(plan);
 assert.ok(copy.best.occupied.includes(copy.best.bathBox));
 assert.ok(copy.samples[0] instanceof Int32Array&&copy.samples[1] instanceof Float32Array);
 assert.equal(copy.samples[0].buffer,copy.samples[1].buffer);
 assert.deepEqual(copy.windows.cells,plan.windows.cells);
});

test('both local frames and connecting strips survive a pair transfer',()=>{
 const p=spaceStudy(buildFrame(catalogDesign('twins')),{purpose:'empty'},
  {yaw:-Math.PI*.2,x:3.97454,z:.41196,width:.926,height:2.108});
 assert.ok(p.annex?.link,p.error);
 const q=roundTrip(p);
 assert.equal(q.annex.walk,q.annex.best.walk);
 assert.deepEqual(q.annexTransform.toMain([.43,-.91]),p.annexTransform.toMain([.43,-.91]));
});

test('the module worker returns a canopy, a partial plan or a readable worker error',async t=>{
 let reply;
 const original=globalThis.self;
 t.after(()=>{if(original===undefined)delete globalThis.self;else globalThis.self=original});
 globalThis.self={postMessage:message=>{reply=structuredClone(message)}};
 await import('../src/space-layout-worker.js');
 const model=buildFrame(catalogDesign('hd6'));
 self.onmessage({data:structuredClone({model,settings:{purpose:'empty',cover:'canvas'}})});
 assert.ok(reply.result,reply.error);
 const plan=restoreStudy(reply.result);
 assert.ok(plan.canopy.panels.length&&plan.shell.inside(0,0));
 self.onmessage({data:{model,entry:{width:.2}}});
 const partial=restoreStudy(reply.result);
 assert.equal(partial.error,'door');
 assert.ok(partial.shell.inside(0,0));
 self.onmessage({data:null});
 assert.equal(typeof reply.error,'string');
 assert.deepEqual(restoreStudy(structuredClone(packStudy({error:'fit'}))),{error:'fit'});
});
