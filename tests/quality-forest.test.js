import test from 'node:test';
import assert from 'node:assert/strict';
import {createAsset} from '../src/quality-assets.js';
import {musicCrown} from '../src/quality-soft-crown.js';

test('Travinki tree families retain finite crowns and bark at near and far LOD',()=>{
 for(const family of ['T01','T02','T03','T11','T12','T13'])for(const lod of [0,2]){
  const asset=createAsset(family,{lod,variant:0});
  let crowns=0,bark=0;
  for(const part of asset.parts){
   const foliage=part.materialRole.startsWith('foliage');
   const geometry=foliage?musicCrown(part.geometry,family,part.materialRole,lod,true):part.geometry;
   if(!geometry)continue;
   const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal');
   assert.ok(p.count>0&&n?.count===p.count,`${family} LOD ${lod}: attributes`);
   geometry.computeBoundingBox();
   for(const value of [geometry.boundingBox?.min.x,geometry.boundingBox?.max.y,...p.array.slice(0,12),...n.array.slice(0,12)])
    assert.ok(Number.isFinite(value),`${family} LOD ${lod}: finite geometry`);
   if(foliage)crowns+=p.count;
   if(part.materialRole.startsWith('bark'))bark+=p.count;
  }
  assert.ok(crowns>0&&bark>0,`${family} LOD ${lod}: tree parts`);
 }
});

import {createBatches,disposeQualityForest} from '../src/quality-forest-assets.js';
test('near Travinki crowns include actual folded leaves and shader attributes',()=>{
 const descriptors=[{id:'one',familyId:'T12',lod:0,x:12,z:12,scale:1}];
 const group=createBatches(descriptors);
 const crown=group.children.find(m=>m.userData.crown);
 assert.ok(crown.geometry.attributes.projectorLeaf.array.some(v=>v===1));
 assert.ok(crown.geometry.attributes.innerLeaves);
 assert.deepEqual(crown.userData.ids,['one']);
 assert.equal(crown.instanceMatrix.array[12],12);
 assert.equal(crown.instanceMatrix.array[14],12);
 group.dispose();disposeQualityForest();
});

import {Scene,MeshStandardMaterial,ShaderLib,UniformsUtils} from 'three';
import {QualityForest} from '../src/quality-forest.js';
import {addWoodlandDetail as oldDetail} from '../src/woods-woodland-material.js';
test('new forest-floor shader replaces the previous version instead of duplicating declarations',()=>{
 const original=new MeshStandardMaterial({vertexColors:true});
 oldDetail(original,'soil',null);
 const forest=new QualityForest({scene:new Scene()}),material=forest.ground(original);
 const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:UniformsUtils.clone(ShaderLib.standard.uniforms)};
 material.onBeforeCompile(shader);
 assert.equal((shader.vertexShader.match(/varying vec3 woodlandPoint/g)||[]).length,1);
 assert.equal((shader.fragmentShader.match(/uniform sampler2D woodlandTile/g)||[]).length,1);
 assert.notEqual(material,original);
 forest.dispose();original.dispose();
});
