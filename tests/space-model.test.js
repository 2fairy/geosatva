import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {zoneAssembly} from '../src/space-model.js';
import {area} from '../src/space-contours.js';
const m=buildFrame(catalogDesign('hd6'));
for(const seed of [0,5,1098])for(const level of ['auto','ground'])test('analytical layers follow HD6 sections '+seed+' '+level,()=>{
 const plan=spacePlan(m,{seed,level},{x:-.209,z:3.455,width:.926});
 const {root,layers,dispose}=zoneAssembly(plan);
 assert.ok(layers.kitchen&&layers.bath&&layers.sleep&&layers.living);
 assert.equal(!!layers.loft,plan.best.upper);
 const releases=new Set(),geometries=new Set();
 root.traverse(o=>{
  if(!o.geometry)return;
  geometries.add(o.geometry);
  o.geometry.addEventListener('dispose',()=>releases.add(o.geometry));
  const attr=o.geometry.getAttribute('position');
  assert.ok(attr.count>0);
  for(let i=0;i<attr.count;i++){
   const p=new T.Vector3().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
   assert.ok(p.toArray().every(Number.isFinite));
   assert.ok(p.y>=-1e-6&&p.y<plan.bands.profile.peak);
  }
 });
 if(layers.loft){
  const pos=layers.loft.children[0].geometry.attributes.position;
  let cap=0;
  for(let i=0;i<pos.count;i+=3){
   const pts=[i,i+1,i+2].map(j=>new T.Vector3().fromBufferAttribute(pos,j));
   if(pts.every(p=>Math.abs(p.y-2.28)<1e-6))cap+=new T.Triangle(...pts).getArea();
  }
  assert.ok(Math.abs(cap-area(plan.best.deckShape))<1e-5);
 }
 dispose();assert.deepEqual(geometries,releases);
});
