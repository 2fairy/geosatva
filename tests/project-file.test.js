import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {materialDefaults} from '../src/timber.js';
import {readProject,projectFile} from '../src/project-file.js';

test('a project round-trips the selected dome, stock, material and spacing',()=>{
 const c=makeDesign('duet');
 c.stock={width:120,depth:60,proportional:false,compensate:true};
 c.nodes[1].depth=1.85;
 const state={c,active:2,material:{...materialDefaults,species:'larch',density:575}};
 assert.deepEqual(readProject(projectFile(state)),state);
});
test('reject unrelated, corrupt and unsupported files',()=>{
 for(const text of ['{','{}','null','{"format":"gran","version":99}'])assert.throws(()=>readProject(text));
 const c=makeDesign('duet');
 c.nodes[1].id=1;
 assert.throws(()=>readProject(projectFile({c})));
});

test('project restores system, glass and entrance, rejecting incompatible combinations',()=>{
 const c=makeDesign('home');
 c.system='zome';
 c.glazing={layout:'zome/5',cells:[1,3]};
 c.accessories={deck:1.7,entry:'round',side:'left',canopy:true,ramp:true,rampLength:6,rampWidth:1.2,heatedFloor:false};
 const read=()=>readProject(projectFile({c,active:1,material:materialDefaults})).c;
 assert.deepEqual(read().accessories,c.accessories);
 assert.deepEqual(read().glazing,c.glazing);
 assert.equal(read().system,'zome');
 c.accessories.deck=-8;
 assert.equal(read().accessories.deck,0);
 c.nodes=makeDesign('duet').nodes;
 assert.equal(read().nodes.length,2);
 c.system='unknown';
 assert.throws(read,/Invalid dome system/);
});

test('facade finish survives the project round trip and rejects unknown keys',()=>{
 for(const finish of ['silver','gray','gold','constructor', ['gray']]){
  const state={c:makeDesign('home'),active:1,material:{...materialDefaults,finish}};
  const restored=readProject(projectFile(state));
  assert.equal(restored.material.finish,['silver','gray','gold'].includes(finish)?finish:undefined);
 }
});
