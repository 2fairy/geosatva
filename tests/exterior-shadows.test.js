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
