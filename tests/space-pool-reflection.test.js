import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {poolReflections} from '../src/space-pool-reflections.js';
import {wetFinish} from '../src/space-thermal-surfaces.js';

test('water borrows one perspective reflection, respects the site budget, and restores the original material',()=>{
 const scene=new T.Scene(),group=new T.Group();
 scene.add(group);
 const cabin=new T.Group();cabin.name='Парная';
 const water=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({transparent:true}));
 water.name='Ватерлиния';water.userData.poolWater=true;
 group.add(water,cabin);
 const cam=new T.PerspectiveCamera(62,1.3,.018,100);
 cam.position.set(1,1.5,2);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);
 const stage={renderTier:0,walk:false,settingKind:'forest',timeOfDay:'day'};
 const pool={waterY:-.07},m=water.material;
 const old=[m.customProgramCacheKey,m.onBeforeCompile,water.onBeforeRender];
 const reflection=poolReflections(stage,group,pool);
 const shader={...T.ShaderLib.standard,uniforms:{}};
 m.onBeforeCompile(shader);
 const {poolFresh,poolMirror}=shader.uniforms;
 let count=0,current=null;
 const r={
  autoClear:true,state:{buffers:{depth:{setMask(){}}}},xr:{enabled:true},shadowMap:{autoUpdate:true},
  getRenderTarget:()=>current,setRenderTarget:t=>{current=t},
  render(s,c){
   count++;
   assert.equal(s,scene);
   assert.ok(!water.visible&&current&&c!==cam);
   assert.ok(!r.shadowMap.autoUpdate&&!r.xr.enabled);
   assert.ok(Math.abs(c.position.y-(pool.waterY*2-cam.position.y))<1e-6);
  }
 };
 const draw=(num,active=true)=>{
  water.onBeforeRender(r,scene,cam);
  assert.equal(num,count);
  assert.equal(poolFresh.value,Number(active));
  assert.ok(water.visible&&r.xr.enabled&&r.shadowMap.autoUpdate);
  assert.equal(current,null);
 };
 draw(0,false);
 assert.equal(poolMirror.value,null);
 stage.renderTier=1;draw(1);draw(1);
 assert.equal(poolMirror.value.image.width,384);
 stage.renderTier=3;draw(2);draw(2);
 assert.equal(poolMirror.value.image.width,640);
 cabin.userData.open=.5;draw(3);
 stage.walk=true;draw(3,false);
 stage.walk=false;draw(4);
 stage.snapshotActive=true;draw(5);
 assert.equal(poolMirror.value.image.width,1024);
 stage.snapshotActive=false;draw(6);
 assert.equal(poolMirror.value.image.width,640);
 stage.timeOfDay='night';draw(7);draw(7);
 stage.cutaway=true;draw(7,false);
 reflection.dispose();
 assert.deepEqual([m.customProgramCacheKey,m.onBeforeCompile,water.onBeforeRender],old);
 water.geometry.dispose();m.dispose();
});

test('thermal finishes compose with the existing shader and leave a dry room unchanged',()=>{
 for(const role of ['wall','floor','plinth','frame']){
  const m=new T.MeshStandardMaterial(),key=m.customProgramCacheKey();
  wetFinish(m,role,null);
  assert.equal(m.customProgramCacheKey(),key);
  const p={center:[1.1,.2],across:4.7};
  wetFinish(m,role,p);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  m.onBeforeCompile(shader);
  if(role==='frame')assert.equal(m.customProgramCacheKey(),key);
  else{
   assert.deepEqual(shader.uniforms.wetCenter.value,[...p.center,p.across/2]);
   assert.match(shader.fragmentShader,role==='floor'?/roughnessFactor=clamp\(mix/:/flicker/);
  }
  m.dispose();
 }
});
