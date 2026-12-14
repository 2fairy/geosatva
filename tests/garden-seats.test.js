import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {gardenSeats} from '../src/garden-seats.js';

test('garden seating is centered on grade with a bounded footprint and four or fewer draws',()=>{
 const group=gardenSeats(),box=new Box3().setFromObject(group),size=box.getSize(new Vector3());
 assert.ok(group.isGroup&&group.children.length<=4);
 assert.ok(Math.abs(box.min.y)<1e-6);
 assert.ok(Math.abs(box.min.x+box.max.x)<1e-5&&Math.abs(box.min.z+box.max.z)<1e-5);
 assert.ok(size.x>2.5&&size.x<3.35&&size.y>.8&&size.y<1.02&&size.z<1.7);
 let triangles=0;
 for(const mesh of group.children){
  assert.ok(mesh.castShadow&&mesh.receiveShadow);
  const a=mesh.geometry.attributes;
  triangles+=a.position.count/3;
  for(const att of Object.values(a))assert.ok(att.array.every(Number.isFinite)&&att.count===a.position.count);
  for(let i=0;i<a.normal.count;i+=3)assert.ok(Math.abs(new Vector3().fromBufferAttribute(a.normal,i).length()-1)<1e-4);
 }
 assert.ok(triangles<16000);
});
