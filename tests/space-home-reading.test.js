import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {projectExample} from '../src/space-use.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {canOccupy} from '../src/space-site.js';
import {programmeModel} from '../src/space-program-model.js';
import {mid} from '../src/space-zones.js';

test('example 4 with the built portal fits a reading chair and a linen screen alongside five beds',()=>{
 const {id,settings}=projectExample('4'),config=catalogDesign(id),m=buildFrame(config);
 const opt=normalizeAccessories(config.accessories),door=buildEntry(deckPlan(m,opt.deck),opt,{},m.faces,m);
 const glassCells=new Set(m.faces.filter(f=>f.referenceWindow&&!door.userData.entryCells.has(f.faceKey)).map(f=>f.faceKey));
 const entry=spaceEntry({entryPreview:door,glassCells});
 for(const root of [door,door.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 const p=spaceStudy(m,settings,entry),c=p.best;
 assert.equal(c.capacity,5);
 assert.ok(c.upper&&c.secondary?.places===2&&c.sofaBed);
 assert.deepEqual(c.absent,[]);
 const seat=c.items.find(q=>q.purpose==='library'&&q.kind==='station');
 assert.equal(seat?.seats,1);
 assert.equal(seat.route.w,p.width);
 assert.ok(!c.walk.unusable);
 for(const night of [false,true]){
  assert.ok(canOccupy(p,...p.shell.world(...seat.approach),{night}));
  for(const [x,z] of c.secondary.route)assert.ok(canOccupy(p,...p.shell.world(x,z),{night}));
 }
 const model=programmeModel(p);
 try{
  const reader=model.children.find(q=>q.userData.kind==='station');
  const screen=model.children.find(q=>q.userData.kind==='divider');
  model.updateMatrixWorld(true);
  const cloth=screen.children.filter(o=>o.userData.finish==='FABRIC');
  assert.equal(cloth.length,3);
  const eye=new T.Vector3(p.threshold[0],1.5,p.threshold[1]);
  assert.ok([mid(c.sofaBed),[seat.x,seat.z]].some(([x,z])=>{
   const ray=new T.Vector3(x,1.1,z).sub(eye);
   return new T.Raycaster(eye,ray.clone().normalize(),0,ray.length()).intersectObjects(cloth).length>0;
  }));
  // Inspect the actual Sculta chair, book rest and lamp in their local footprint.
  reader.position.set(0,0,0);
  reader.rotation.y=0;
  const box=new T.Box3().setFromObject(reader,true);
  assert.ok(box.min.x>=-seat.w/2&&box.max.x<=seat.w/2);
  assert.ok(box.min.z>=-seat.d/2&&box.max.z<=seat.d/2);
  assert.ok(box.min.y>=-1e-6&&box.max.y>1.45&&box.max.y<=seat.h);
 }finally{
  model.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
});
