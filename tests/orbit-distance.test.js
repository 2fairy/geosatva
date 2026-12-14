import test from 'node:test';
import assert from 'node:assert/strict';
import {orbitLimit,trackOverview} from '../src/exterior-stage.js';
import {borderBlend} from '../src/clearing.js';
import {MeshStandardMaterial,ShaderLib,Texture,Vector3} from 'three';

test('orbit stops before leaving the forest and retains full-size layouts and overview presets',()=>{
 const normal=orbitLimit(18);
 assert.ok(normal>=30&&normal<=40);
 assert.ok(orbitLimit(23)>normal);
 assert.ok(orbitLimit(18,44)>44);
 assert.ok(orbitLimit(18,75)>=75);
 assert.ok(orbitLimit(105)>=105);
 assert.ok(orbitLimit(105)<130);
});

test('both ground materials blend to the surrounding horizon without duplicating hooks',()=>{
 const mat=new MeshStandardMaterial(),sky=new Texture();
 let calls=0;
 mat.onBeforeCompile=()=>calls++;
 const patch=borderBlend(sky);
 patch(null,null,null,null,mat);
 patch(null,null,null,null,mat);
 const shader={...ShaderLib.standard,uniforms:{}};
 mat.onBeforeCompile(shader);
 assert.equal(calls,1);
 assert.equal(shader.uniforms.horizonMap.value,sky);
 assert.match(shader.fragmentShader,/smoothstep\(55\.,69\./);
 assert.equal(shader.fragmentShader.match(/uniform sampler2D horizonMap/g).length,1);
});


test('camp zoom leaves the second row, keeps the orbit angle and reverses without drift',()=>{
 const wide=new Vector3(0,0,-13.58),home=new Vector3(0,.8,0);
 const orbit={wide,home,distance:61};
 const target=wide.clone(),dir=new Vector3(8,20,57).normalize(),eye=new Vector3();
 for(const d of [61,48,35,19,6,35,61]){
  eye.copy(target).addScaledVector(dir,d);
  trackOverview(orbit,target,eye);
  assert.ok(eye.clone().sub(target).distanceTo(dir.clone().multiplyScalar(d))<1e-8);
  if(d<=35)assert.ok(target.distanceTo(home)<1e-8);
  if(d===61)assert.ok(target.distanceTo(wide)<1e-8);
 }
});
