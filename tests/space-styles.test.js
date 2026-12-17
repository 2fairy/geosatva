import test from 'node:test';
import assert from 'node:assert/strict';
import {projectExample,withFinishes} from '../src/space-use.js';
import {spaceSettings,changeStyle,layoutKey} from '../src/space-settings.js';
import {catalogDesign} from '../src/house-catalog.js';
import {readProject,projectFile} from '../src/project-file.js';
import {materialDefaults} from '../src/timber.js';

test('living room editions are editable, saved independently and retain the same project numbers',()=>{
 for(const [number,style,loungeMode] of [[2,'capsule','sofa'],[14,'capsule','sofa'],[15,'honeycomb','podium'],[16,'capsule','sofa'],[17,'timber','sofa'],[21,'timber','classic']]){
  const {id,settings}=projectExample(String(number));
  const c={...catalogDesign(id,'hexa'),space:spaceSettings(settings)};
  assert.equal(c.space.style,style);assert.equal(c.space.loungeMode,loungeMode);
  if(number===16)assert.equal(c.space.sofaTone,'blue');
  const stored=projectFile({c,active:c.nodes[0].id,material:materialDefaults});
  assert.deepEqual(readProject(stored).c.space,c.space);
 }
});
test('switch style and back without losing deliberate furniture, people or seed choices',()=>{
 const original=spaceSettings({seed:3810,people:3,style:'timber',railMode:'net',loungeMode:'classic',sofaTone:'blue',storageMode:'full',fittings:'zinc',mix:['work']});
 const cells=spaceSettings(changeStyle(original,'honeycomb'));
 assert.equal(cells.loungeMode,'podium');assert.equal(cells.railMode,'net');
 assert.equal(cells.storageMode,'compact');
 for(const k of ['seed','people','mix','fittings','boiler'])assert.deepEqual(cells[k],original[k]);
 const old=spaceSettings(changeStyle({...cells,railMode:'slats'},'timber'));
 for(const k of ['loungeMode','railMode','storageMode','sofaTone','fittings'])assert.equal(old[k],original[k]);
 assert.equal(spaceSettings(changeStyle(old,'honeycomb')).railMode,'slats');
 assert.notEqual(layoutKey(cells),layoutKey(old));
 assert.equal(layoutKey(cells),layoutKey({...cells,fittings:'warm'}));
 assert.equal(layoutKey(cells),layoutKey({...cells,editions:{}}));
});
test('old projects keep their sofa and migrated floor projects keep the folding mechanism',()=>{
 const old=spaceSettings({style:'timber'}),previous=spaceSettings({style:'timber',loungeMode:'tatami'});
 assert.equal(old.loungeMode,'sofa');assert.equal(old.railMode,'slats');
 assert.equal(previous.loungeMode,'podium');
 assert.equal(spaceSettings({style:'honeycomb'}).railMode,'net');
 assert.equal(spaceSettings({style:'constructor',editions:{prototype:true}}).style,'capsule');
 const room={settings:old,best:{},annex:{settings:old,best:{}}};
 const painted=withFinishes(room,{...old,fittings:'warm',sofaTone:'blue'});
 assert.equal(painted.best,room.best);assert.equal(painted.annex.best,room.annex.best);
 assert.equal(painted.annex.settings.fittings,'warm');assert.equal(painted.settings.sofaTone,'blue');
 assert.equal(withFinishes(painted,painted.settings),painted);
});
