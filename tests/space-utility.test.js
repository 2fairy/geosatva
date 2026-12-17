import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {perimeterParts} from '../src/space-utility.js';
import {cutBox} from '../src/space-contours.js';
import {overlaps} from '../src/space-zones.js';

const plan=spacePlan(buildFrame(catalogDesign('hd6')),{seed:0,boiler:'wood'},{x:-.209198373933257,z:3.454984288639912,width:.926});
const c=plan.best;
const build=changes=>perimeterParts({...plan,best:{...c,...changes}});
const status=(g,name)=>g.userData.bays.find(row=>row.name===name);
test('HD6 counts the actual hatch and leaves the space behind stove and stairs alone',()=>{
 const g=build({tank:null});
 const wet=status(g,'utility');
 assert.equal(wet.access,'hatch');
 assert.ok(wet.storageLitres>0&&wet.storageLitres<60);
 assert.ok(g.userData.bays.every(v=>v.name!=='pantry'));
 for(const name of ['laundry','return']){
  const bay=status(g,name);
  if(!bay)continue;
  if(bay.access!=='none'){
   assert.ok(!overlaps(c.stair,bay.clear)&&!overlaps(c.stove.clear,bay.clear));
  }else assert.equal(bay.storageLitres,0);
 }
 assert.equal(status(build({tech:null}),'utility').storageLitres,0);
});
test('a water reservation replaces the hatch shelves and keeps its envelope',()=>{
 const wet=c.bays.find(b=>b.name==='utility');
 const tank={box:wet.box,height:.63,litres:500};
 const group=build({tank}),data=status(group,'utility');
 assert.equal(data.kind,'tank');
 assert.equal(data.storageLitres,0);
 assert.equal(data.access,'hatch');
 const mesh=group.getObjectByName('Габарит запаса воды');
 mesh.geometry.computeBoundingBox();
 assert.ok(Math.abs(mesh.geometry.boundingBox.max.y-.69)<1e-6);
});
test('open storage requires a reachable apron and respects glazed facets',()=>{
 const box=[-.62,.62,-2.14,-1.47];
 const bay={name:'laundry',box,shape:cutBox(plan.bands.counter,box)};
 const sample={bays:[bay],stove:null,wardrobe:null,stair:null,walk:{strips:[]},occupied:[box]};
 const g=build(sample);
 const rack=status(g,'laundry');
 assert.equal(rack.access,'aisle');
 assert.ok(rack.storageLitres>0);
 assert.equal(status(build({...sample,occupied:[box,[-1.3,1.3,-1.47,0]]}),'laundry').access,'none');
 assert.equal(status(build({...sample,walk:{strips:[[-2,-1.16,4]],step:.05}}),'laundry').access,'none');
 const bounds=new T.Box3().setFromObject(g);
 assert.ok(bounds.min.z>=box[2]-1e-6&&bounds.max.z<=box[3]+1e-6);
 const key='window';
 const glass={key,p:[[-.5,.25,-2],[.5,.25,-2],[0,2,-2]]};
 const withWindow=perimeterParts({...plan,glass:new Set([key]),shell:{...plan.shell,triangles:[...plan.shell.triangles,glass]},best:sample});
 assert.equal(status(withWindow,'laundry').storageLitres,0);
 assert.ok(new T.Box3().setFromObject(withWindow).max.y<.25);
});
