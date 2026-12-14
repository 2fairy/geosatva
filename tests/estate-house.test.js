import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {estateHouse} from '../src/estate-house.js';

test('estate stays centred on its pad, with daylight and night sharing one envelope',()=>{
 const day=estateHouse(),night=estateHouse(true);
 const bounds=new Box3().setFromObject(day),size=bounds.getSize(new Vector3());
 assert.ok(Math.abs(bounds.min.y)<1e-5&&size.y>7&&size.y<8.5);
 assert.ok(size.x<=19&&size.z<=11);
 assert.ok(Math.abs(bounds.min.x+bounds.max.x)+Math.abs(bounds.min.z+bounds.max.z)<1e-5);
 assert.ok(day.children.length<=5);
 let triangles=0;
 for(const mesh of day.children){
  const g=mesh.geometry;
  triangles+=g.attributes.position.count/3;
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
  assert.deepEqual(g.attributes.position.array,night.getObjectByName(mesh.name).geometry.attributes.position.array);
 }
 assert.ok(triangles<12000);
 assert.ok(night.getObjectByName('lantern').material.emissiveIntensity>day.getObjectByName('lantern').material.emissiveIntensity);
});
