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
