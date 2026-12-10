import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene, MeshStandardMaterial} from 'three';
import {ExteriorStage} from '../src/exterior-stage.js';

test('only filled panels cast shadows, including after the shell changes',()=>{
  // Use real Three meshes without a GPU. Only the render pass and scale guide are stubbed.
  const stage=Object.assign(Object.create(ExteriorStage.prototype),{
    scene:new Scene(), fills:[new MeshStandardMaterial(),new MeshStandardMaterial()],
    scaleGuide:{update(){}}, r:{shadowMap:{}}, draw(){}, fit(){}
  });
  const show=count=>stage.show({
    parts:[],rails:{rails:[]},
    faces:Array.from({length:count},(_,id)=>({id,p:[[id,0,0],[id+1,0,0],[id,1,0]]}))
  },0);
  const check=(count,filled)=>{
    assert.equal(stage.candidates.length,count);
    for(const mesh of stage.candidates){
      assert.equal(mesh.castShadow,filled);
      assert.equal(mesh.receiveShadow,true);
      assert.equal(mesh.material.colorWrite,filled);
      assert.equal(mesh.material.depthWrite,filled);
    }
  };
  stage.setFilled(false);
  show(1);check(1,false);
  stage.setFilled(true);check(1,true);
  show(2);check(2,true);
  stage.setFilled(false);check(2,false);
  show(1);check(1,false);
});

test('glazing and cladding share the same selection and shadow switches',()=>{
 const fills=Array.from({length:4},()=>new MeshStandardMaterial());
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new Scene(),fills,scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){},
  wood:[],activeWood:[],seamWood:[]
 });
 const p=[[0,0,0],[1,0,0],[0,1,0]];
 stage.setFilled(false);
 stage.show({parts:[],rails:{rails:[]},faces:[{id:1,p,n:[0,0,1]},{id:1,p,n:[0,1,0]}]},1);
 assert.deepEqual(stage.panels.map(o=>fills.indexOf(o.material)),[3,1]);
 stage.setFilled(true);
 stage.selectDome(2);
 assert.deepEqual(stage.panels.map(o=>fills.indexOf(o.material)),[2,0]);
 assert.ok(stage.panels.every(o=>o.castShadow&&o.material.depthWrite));
 stage.setFilled(false);
 assert.ok(stage.panels.every(o=>!o.castShadow&&!o.material.colorWrite));
});

test('one picked cell changes finish without rebuilding rails or losing face identity',()=>{
 const fills=Array.from({length:4},()=>new MeshStandardMaterial());
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new Scene(),fills,scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 const p=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]];
 stage.setFilled(true);
 stage.show({parts:[],rails:{rails:[]},faces:['a','b'].map(faceKey=>({id:1,faceKey,p,n:[0,0,1]}))},1);
 assert.deepEqual(stage.panels[0].userData.cells,[...Array(12).fill('a'),...Array(12).fill('b')]);
 stage.setGlazing(new Set(['b']));
 assert.equal(stage.panels.length,2);
 assert.equal(stage.panels.find(o=>o.userData.cells[0]==='a').material,fills[1]);
 assert.equal(stage.panels.find(o=>o.userData.cells[0]==='b').material,fills[3]);
 stage.setGlazing(new Set());
 assert.equal(stage.candidates.length,1);
 assert.equal(stage.panels[0].material,fills[1]);
});

test('reflective panels retain partial transparency after switching views',async()=>{
 const {cladding}=await import('../src/exterior-materials.js');
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  fills:cladding(),r:{shadowMap:{}},draw(){}
 });
 stage.setFilled(false);stage.setFilled(true);
 for(const mat of stage.fills.slice(2)){
  assert.ok(mat.transparent&&mat.opacity>0&&mat.opacity<1);
  assert.equal(mat.depthWrite,false);
 }
 assert.ok(stage.fills.slice(0,2).every(m=>m.depthWrite&&!m.transparent));
});
