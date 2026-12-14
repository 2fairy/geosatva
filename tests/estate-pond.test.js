import test from 'node:test';
import assert from 'node:assert/strict';
import {ShaderLib,Vector3} from 'three';
import {estatePond,pondRadius} from '../src/estate-pond.js';

test('forest pond has upward water normals, submerged edges, accessible dock and finite plant geometry',()=>{
 const pond=estatePond(),[water,dock]=pond.children;
 assert.equal(pond.children.length,3);
 assert.equal(pondRadius(0,0),0);
 for(const m of pond.children){
  const p=m.geometry.attributes.position;
  assert.ok(p.count>0);
  assert.equal(p.count,m.geometry.attributes.color.count);
  assert.ok(p.array.every(Number.isFinite));
  const n=m.geometry.attributes.normal;
  for(let i=0;i<n.count;i++){
   assert.ok(new Vector3().fromBufferAttribute(n,i).lengthSq()>.99);
   if(m===water){assert.equal(p.getY(i),0);assert.ok(n.getY(i)>.99)}
  }
 }
 const edge=water.geometry.attributes.position;
 for(let i=0;i<96;i++){
  const j=i*21+20;
  assert.ok(Math.abs(pondRadius(edge.getX(j),edge.getZ(j))-1.08)<1e-5);
 }
 dock.geometry.computeBoundingBox();
 const {min,max}=dock.geometry.boundingBox;
 assert.ok(pondRadius(0,max.z)>1.12&&pondRadius(0,min.z)<.7);
 assert.ok(max.y>.36&&min.y<-.6);
});

test('night scene keeps pond geometry and uses environment reflection with ripple normals',()=>{
 const day=estatePond(),night=estatePond(true);
 day.children.forEach((m,i)=>assert.deepEqual(m.geometry.attributes.position.array,night.children[i].geometry.attributes.position.array));
 const shader={...ShaderLib.standard};
 night.children[0].material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/lakeXZ=position.xz/);
 assert.match(shader.fragmentShader,/fwidth\(lakeP\)/);
 assert.ok(day.children[0].material.envMapIntensity>night.children[0].material.envMapIntensity);
});
