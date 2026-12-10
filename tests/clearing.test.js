import test from 'node:test';
import assert from 'node:assert/strict';
import {HemisphereLight,DirectionalLight,PointLight} from 'three';
import {lightScene,lighting,clearingGeometry} from '../src/clearing.js';
import {cladding} from '../src/exterior-materials.js';
import {crownFootprint,crownWeight} from '../src/forest-cover.js';

test('time of day changes shadows and interior light and restores frame lighting',()=>{
 const stage={sky:new HemisphereLight(),sun:new DirectionalLight(),windowLight:new PointLight(),fills:cladding(),r:{shadowMap:{}}};
 for(const key of ['day','evening','night','frame']){
  stage.r.shadowMap.needsUpdate=false;
  lightScene(stage,key);
  assert.equal(stage.r.shadowMap.needsUpdate,true);
  assert.deepEqual(stage.sun.position.toArray(),lighting[key].position);
  assert.equal(stage.sky.intensity,lighting[key].ambient);
  assert.equal(stage.windowLight.intensity>0,['evening','night'].includes(key));
  for(const mat of stage.fills.slice(0,2))assert.equal(mat.userData.interior.value,lighting[key].inside);
 }
});

import {relief} from '../src/terrain.js';
test('ground follows the pile datum',()=>{
 const g=clearingGeometry(),p=g.attributes.position;
 for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-relief(p.getX(i),p.getZ(i)))<1e-5);
 g.dispose();
});

test('occasional crown marks are stable and have a soft irregular footprint',()=>{
 const ids=Array.from({length:30},(_,i)=>`forest-tree-${i}`);
 const marked=ids.map(crownFootprint).filter(Boolean);
 assert.ok(marked.length>0&&marked.length<ids.length);
 const id=ids.find(id=>crownFootprint(id));
 assert.deepEqual(crownFootprint(id),crownFootprint(id));
 const lobe=crownFootprint(id)[0];
 assert.ok(crownWeight(lobe.x,lobe.z,crownFootprint(id))>.5);
 assert.equal(crownWeight(3,3,crownFootprint(id)),0);
});
