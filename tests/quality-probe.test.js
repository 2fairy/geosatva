import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {QualityMode,MaterialOverrides} from '../src/quality-mode.js';

function fixture(t){
 const queue=new Map();
 let id=0;
 const {requestAnimationFrame,cancelAnimationFrame}=globalThis;
 globalThis.requestAnimationFrame=cb=>{queue.set(++id,cb);return id};
 globalThis.cancelAnimationFrame=slot=>queue.delete(slot);
 t.after(()=>{
  for(const [key,value] of Object.entries({requestAnimationFrame,cancelAnimationFrame})){
   if(value===undefined)delete globalThis[key];else globalThis[key]=value;
  }
 });
 function tick(){
  const slots=[...queue.values()];queue.clear();
  for(const cb of slots)cb();
 }
 const scene=new T.Scene(),sky=new T.HemisphereLight(),sun=new T.DirectionalLight();
 const landscape=new T.Group(),house=new T.Group(),inactive=new T.Group(),group=new T.Group();
 const dome=new T.Mesh(),ground=new T.Mesh(),portrait=new T.Group(),nature=new T.InstancedMesh();
 nature.userData.nature=true;inactive.visible=portrait.visible=false;
 landscape.position.set(1,-.8,2);dome.position.set(2,7,5);dome.material.map=new T.Texture();
 landscape.add(dome,ground,nature);group.add(portrait);scene.add(sky,sun,landscape,house,inactive,group);
 const original=ground.material,soil=new T.MeshStandardMaterial(),maps=[];
 const setting={reflect:map=>maps.push(map),water:new T.MeshStandardMaterial()};
 const clearing={dome,ground,reflection:new T.Texture(),setting,fog:new T.Fog(0,20,69)};
 const initial={},calls=[];
 let rt=initial,side=3,mip=2;
 const r={shadowMap:{enabled:true},xr:{enabled:true},coordinateSystem:T.WebGLCoordinateSystem,
  getRenderTarget:()=>rt,getActiveCubeFace:()=>side,getActiveMipmapLevel:()=>mip,
  setRenderTarget(target,face,level){rt=target;side=face;mip=level},
  render(world,cam){
   assert.equal(world,scene);
   assert.equal(r.xr.enabled||r.shadowMap.enabled||house.visible||inactive.visible||nature.visible,false);
   assert.ok(portrait.visible&&group.visible&&forest.allTrees&&landscape.visible&&sky.visible&&sun.visible);
   assert.equal(ground.material,soil);
   assert.ok(dome.position.distanceTo(new T.Vector3(-1,2.9,-2))<1e-8);
   calls.push({rt,side,mip,matrix:cam.matrixWorld.clone(),projection:cam.projectionMatrix.clone()});
  }};
 const forest={complete:true,group,portraits:[portrait],layoutKey:'trees',
  ground(mat){assert.equal(mat,original);return soil},placeTrees(all=false){this.allTrees=all},dispose(){}};
 const metal=new T.MeshStandardMaterial(),overrides=new MaterialOverrides();
 overrides.set(metal,{envMap:clearing.reflection});
 const stage={r,scene,landscape,sky,sun,filled:true,activeLight:'day',clearing,fills:[metal],entryGlass:new T.MeshStandardMaterial(),
  draws:0,draw(){this.draws++;mode.updateEnvironment()}};
 const pass={dispose(){}};
 const mode=Object.assign(Object.create(QualityMode.prototype),{stage,forest,overrides,
  textures:[],coat:pass,beauty:pass,ao:pass,output:pass,fxaa:pass,composer:pass,saved:{shadowSize:sun.shadow.mapSize.clone()}});
 function restored(){
  assert.equal(rt,initial);assert.equal(side,3);assert.equal(mip,2);
  assert.ok(r.shadowMap.enabled&&r.xr.enabled&&house.visible&&nature.visible);
  assert.ok(!inactive.visible&&!portrait.visible&&!forest.allTrees);
  assert.equal(ground.material,original);assert.deepEqual(dome.position.toArray(),[2,7,5]);
 }
 return {mode,stage,forest,r,metal,maps,calls,tick,queue,restored};
}

test('one face per frame matches native Three CubeCamera and publishes the cube only when complete',t=>{
 const {mode,stage,r,calls,metal,maps,restored,tick,queue}=fixture(t);
 const reference=[],target=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType});
 const camera=new T.CubeCamera(.1,160,target);
 camera.position.set(0,2.1,0);
 camera.update({...r,render(_,cam){reference.push([cam.matrixWorld.clone(),cam.projectionMatrix.clone()])}},stage.scene);
 target.dispose();
 mode.updateEnvironment();
 assert.equal(calls.length,0);
 for(let i=0;i<6;i++){
  mode.updateEnvironment();
  assert.equal(queue.size,1);
  tick();restored();
  assert.equal(calls.length,i+1);
  const {rt,side,mip,matrix,projection}=calls[i];
  assert.equal(rt,calls[0].rt);assert.equal(side,i);assert.equal(mip,0);
  assert.deepEqual([matrix,projection],reference[i]);
  assert.equal(metal.envMap,stage.clearing.reflection);assert.deepEqual(maps,[]);
  assert.equal(stage.draws,0);
 }
 tick();
 assert.equal(queue.size,0);assert.equal(stage.draws,1);
 assert.equal(mode.probe,calls[0].rt);assert.equal(mode.probe.width,256);assert.equal(mode.probe.texture.type,T.HalfFloatType);
 assert.equal(mode.houseMap,mode.probe.texture);assert.equal(metal.envMap,mode.houseMap);
 assert.equal(stage.clearing.setting.water.envMap,mode.houseMap);
 assert.deepEqual(maps,[mode.houseMap]);assert.equal(mode.source,stage.clearing);
 assert.equal(mode.setting,stage.clearing.setting);
 mode.dispose();
});

test('a moving tray pauses a partial capture, walking resumes it without restarting or spinning',t=>{
 const {mode,stage,tick,queue,calls}=fixture(t);
 mode.updateEnvironment();tick();
 stage.gardenMotion=true;tick();mode.updateEnvironment();
 assert.equal(calls.length,1);assert.equal(queue.size,0);
 stage.walk=true;stage.gardenMotion=false;mode.updateEnvironment();
 for(let i=0;i<6;i++)tick();
 assert.equal(calls.length,6);assert.equal(calls[0].rt,mode.probe);
 assert.equal(queue.size,0);mode.dispose();
});

test('stale light, landscape, site, trees, frame and dispose each release a pending cube exactly once',t=>{
 const {mode,stage,forest,calls,queue,tick}=fixture(t);
 let released=0;
 for(const change of [()=>stage.activeLight='night',()=>stage.clearing={...stage.clearing},
  ()=>stage.clearing.setting={},()=>forest.layoutKey='changed',()=>stage.filled=false,()=>mode.dispose()]){
  stage.filled=true;
  mode.updateEnvironment();tick();
  const count=calls.length;
  calls.at(-1).rt.addEventListener('dispose',()=>released++);
  change();tick();
  assert.equal(calls.length,count);assert.equal(released,count);assert.equal(queue.size,0);
 }
 assert.equal(stage.draws,0);
});

test('failure restores render state, retains the complete map and cannot cause an endless capture loop',t=>{
 const {mode,stage,metal,r,restored,queue,tick,calls}=fixture(t);
 mode.updateEnvironment();
 for(let i=0;i<7;i++)tick();
 const previous=mode.probe;
 let released=0;
 previous.addEventListener('dispose',()=>released++);
 const render=r.render;
 t.mock.method(console,'warn',()=>{});
 r.render=(...args)=>{render(...args);throw new Error('test render failure')};
 stage.activeLight='evening';mode.updateEnvironment();tick();restored();
 mode.updateEnvironment();tick();
 assert.equal(calls.length,7);assert.equal(queue.size,0);assert.equal(released,0);
 assert.equal(metal.envMap,previous.texture);assert.equal(mode.probe,previous);
 r.render=render;stage.activeLight='night';mode.updateEnvironment();
 for(let i=0;i<6;i++){tick();assert.equal(metal.envMap,previous.texture)}
 tick();assert.equal(released,1);assert.notEqual(mode.probe,previous);
 assert.equal(queue.size,0);mode.dispose();
});

test('reflection warm-up submits only visible landscape meshes and pauses when planning',async t=>{
 const {mode,stage,r,calls,restored,tick,queue}=fixture(t);
 let finish,compiled=0,released=0;
 r.compileAsync=(preview,cam,lighting)=>{
  assert.equal(lighting,stage.scene);assert.ok(cam.isPerspectiveCamera);
  assert.equal(preview.children.length,2);
  assert.equal(r.shadowMap.enabled,false);assert.equal(r.xr.enabled,false);
  compiled++;
  for(const item of preview.children)item.material.addEventListener('dispose',()=>released++);
  return new Promise(resolve=>{finish=resolve});
 };
 mode.updateEnvironment();tick();restored();
 assert.equal(compiled,1);assert.equal(calls.length,0);
 assert.equal(mode.reflectionProgress(),0);mode.updateEnvironment();
 assert.equal(queue.size,0);
 stage.planning=true;
 mode.updateEnvironment();assert.equal(released,0);
 finish();await new Promise(r=>setImmediate(r));
 assert.equal(released,2);assert.equal(queue.size,0);
 stage.planning=false;mode.updateEnvironment();tick();
 assert.equal(compiled,2);finish();await new Promise(r=>setImmediate(r));
 assert.equal(queue.size,1);
 for(let i=1;i<=6;i++){tick();assert.equal(calls.length,i);restored()}
 tick();assert.equal(released,4);assert.equal(mode.reflectionProgress(),1);
 mode.dispose();
});
