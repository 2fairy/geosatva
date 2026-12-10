import test from 'node:test';
import assert from 'node:assert/strict';
import {createAsset} from '../src/woods-assets.js';
import {musicCrown} from '../src/woods-soft-crown.js';

test('rounded tree families retain finite crowns and bark at near and far LOD',()=>{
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
