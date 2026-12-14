import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {gardenCar} from '../src/garden-car.js';

test('parked wagon stays inside its bay and all four tyres rest on the ground',()=>{
 const car=gardenCar();
 const bounds=new Box3().setFromObject(car),size=bounds.getSize(new Vector3());
 assert.ok(Math.abs(bounds.min.y)<1e-5);
 assert.ok(size.x>1.85&&size.x<=2.2&&size.y>1.65&&size.y<=1.95&&size.z>4.5&&size.z<=4.75);
 const contact=new Set();
 let triangles=0;
 for(const mesh of car.children){
  const {position,normal,color}=mesh.geometry.attributes;
  assert.ok(mesh.isMesh&&position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
  assert.equal(position.count,normal.count);assert.equal(position.count,color.count);
  triangles+=position.count/3;
  for(let i=0;i<position.count;i++){
   if(position.getY(i)<.001)contact.add(Math.sign(position.getX(i))+','+Math.sign(position.getZ(i)));
   assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<.001);
  }
  mesh.geometry.dispose();mesh.material.dispose();
 }
 assert.equal(contact.size,4);
 assert.ok(triangles<18000);
 assert.ok(car.children.length<=6);
});
