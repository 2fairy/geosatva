import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {liningFaces} from '../src/panel-lining.js';
import {standingVolume} from '../src/volume-fit.js';
import {splitPair} from '../src/space-pair.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,cutBox} from '../src/space-contours.js';

const duo=buildFrame(catalogDesign('twins'));
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);

test('Twins seed 4 fits the actual catalogue doorway and keeps both sides of the link clear',t=>{
 const opt=normalizeAccessories(catalogDesign('twins').accessories);
 const door=buildEntry(deckPlan(duo,opt.deck),opt,{},duo.faces,duo);
 t.after(()=>{for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose())});
 const glassCells=new Set(duo.faces.filter(f=>f.referenceWindow&&!door.userData.entryCells.has(f.faceKey)).map(f=>f.faceKey));
 const entry=spaceEntry({entryPreview:door,glassCells});
 const p=spaceStudy(duo,{seed:4},entry);
 assert.ok(p.best,p.error+' / '+p.reason);
 assert.equal(p.seed,4);assert.equal(p.settings.seed,4);
 assert.equal(p.totals.unplaced,0);
 const {seam}=p.pair;
 close(seam.routeWidth,1.2);
 close(p.link.width,seam.routeWidth);
 const [x,z]=p.shell.world(...p.threshold),c=Math.cos(entry.yaw),s=Math.sin(entry.yaw);
 close(x,entry.x*c+entry.z*s);close(z,entry.z*c-entry.x*s);
 for(const v of p.variants){
  assert.ok(!v.walk.unusable);
  for(const box of [...v.occupied,v.sofaBed].filter(Boolean))close(area(cutBox(p.link.strip,box)),0);
 }
 close(p.annex.aisles[0][1]-p.annex.aisles[0][0],seam.routeWidth);
 assert.ok(p.annex.shell.ceiling(p.annex.aisles[0])>=2);
});

function checkPartition(model,entry){
 const {rooms,seam,error,reason}=splitPair(model,entry);
 assert.ok(!error,reason);assert.equal(rooms.length,2);
 const total=standingVolume(liningFaces(model.faces.filter(f=>!f.bottom)),0);
 let area=0,volume=0;
 for(const [i,room] of rooms.entries()){
  const {origin:[x,z],model:part,portal:p}=room;
  const measures=standingVolume(part.liningFaces,0);
  assert.ok(measures.area>0&&measures.volume>0);
  area+=measures.area;volume+=measures.volume;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  close(x+p.x*c+p.z*s,seam.center[0]);
  close(z+p.z*c-p.x*s,seam.center[1]);
  assert.ok(!part.faces.some(f=>f.virtual));
  assert.ok(part.liningFaces.some(f=>f.virtual));
  for(const f of part.liningFaces)for(const [u,,v] of f.p){
   const d=(x+u-seam.center[0])*seam.normal[0]+(z+v-seam.center[1])*seam.normal[1];
   assert.ok(i?d>=-1e-7:d<=1e-7);
   if(f.virtual)close(d,0);
  }
 }
 close(area,total.area);close(volume,total.volume);
 return {rooms,seam};
}
test('HD6 Duo clips the shared lining once and preserves the actual open passage',()=>{
 const {seam,rooms}=checkPartition(duo);
 close(seam.center[0],2.5261903154);close(seam.center[1],0);
 close(seam.routeWidth,1.2);close(seam.height,3.08124,1e-4);
 close(seam.width,4.13686683);
 close(seam.width,seam.clear[1]-seam.clear[0]);
 close(seam.section[0][1],0);close(seam.section.at(-1)[1],0);
 assert.ok(seam.section.length>=11);
 for(const room of rooms)close(standingVolume(room.model.liningFaces,0).area,32.01708518);
 assert.deepEqual([...rooms[0].entry.glass].sort(),['1/0/14','1/0/29']);
 assert.deepEqual([...rooms[1].portal.glass],['2/0/29']);
});

test('a rotated entrance on the second dome becomes local without changing its orientation',()=>{
 const {x,z}=duo.parts[1],yaw=.38,c=Math.cos(yaw),s=Math.sin(yaw);
 const entry={yaw,x:x*c-z*s-.209,z:x*s+z*c+3.455,width:.926,
  entryCells:new Set(['2/0/29']),glass:new Set(['1/0/5','2/0/7'])};
 const {rooms,seam}=checkPartition(duo,entry);
 assert.equal(rooms[0].id,2);assert.equal(rooms[1].id,1);
 close(rooms[0].entry.x,-.209);close(rooms[0].entry.z,3.455);
 close(rooms[0].entry.yaw,yaw);
 assert.deepEqual([...rooms[0].entry.glass],['2/0/7']);
 assert.ok(rooms[0].entry.blocked.has('2/0/29'));
 assert.ok(rooms[1].portal.blocked.has('1/0/5'));
 assert.ok(seam.normal[0]<0);
});

test('unequal adjoining shells divide at their lining chord without rounding or shared floor',()=>{
 const model=buildFrame(catalogDesign('duet'));
 const {rooms,seam}=checkPartition(model);
 assert.ok(Math.abs(seam.center[0]-model.parts[1].x/2)>.05);
 assert.ok(Math.abs(rooms[0].portal.x)>.001);
});
test('incomplete, unconnected or obstructed shells have no usable split',()=>{
 const x=duo.parts[1].x/2;
 const obstacle={solid:{valid:true,surfaces:[[[x,1,-1],[x,1,1],[x,1.3,1],[x,1.3,-1]]]}};
 assert.equal(splitPair({...duo,rails:{rails:[obstacle]}}).reason,'passage');
 for(const bad of [{parts:[duo.parts[0]]},{joints:[]},{strictPanels:{complete:false}},
  {postStudy:{posts:[{}]}},{faces:duo.faces.slice(1)},{faces:[...duo.faces,duo.faces[0]]},
  {joints:[{...duo.joints[0],kind:'open'}]},
  {joints:[{...duo.joints[0],passageClearance:{ok:false}}]}]){
  assert.equal(splitPair({...duo,...bad}).error,'pair');
 }
});
