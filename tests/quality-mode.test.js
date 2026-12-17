import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,Texture,Color,Vector2,Vector3} from 'three';
import {houseEnvironment} from '../src/quality-textures.js';
import {MaterialOverrides} from '../src/quality-mode.js';
import {ExteriorStage} from '../src/exterior-stage.js';

test('quality material overrides restore exact maps and shading without undoing edits',()=>{
 const texture=new Texture(),m=new MeshStandardMaterial({map:texture,envMap:texture,color:0x443322,roughness:.8});
 const state={color:m.color.getHex(),normal:m.normalScale.clone()},enhanced=new Texture();
 const overrides=new MaterialOverrides();
 overrides.set(m,{map:enhanced,envMap:enhanced,color:new Color(0xffffff),roughness:.4,normalScale:new Vector2(.5,.5)});
 overrides.set(m,{roughness:.6});
 m.colorWrite=false;m.clippingPlanes=[];
 overrides.restore();
 assert.equal(m.map,texture);assert.equal(m.color.getHex(),state.color);assert.equal(m.roughness,.8);
 assert.equal(m.envMap,texture);
 assert.deepEqual(m.normalScale,state.normal);assert.equal(m.colorWrite,false);assert.deepEqual(m.clippingPlanes,[]);
 assert.equal(overrides.originals.size,0);
});

test('house environment keeps the bright sky above the ground in equirectangular UVs',()=>{
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData(){return {data:new Uint8Array(512*256*4).fill(80)}}})})};
 try{
  const map=houseEnvironment({image:{}},new Vector3(1,1,0).normalize());
  const data=map.image.data,w=map.image.width,h=map.image.height;
  assert.ok(data[((h-1)*w)*4]>data[0]*5,'north/sky is the top of equirectangular UVs');
  assert.ok(data.every(Number.isFinite));map.dispose();
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous}
});
test('switching quality off disposes effects without moving camera or changing design',async()=>{
 let disposed=0,drawn=0;
 const camera={},model={},stage=Object.assign(Object.create(ExteriorStage.prototype),{
  cam:camera,model,qualityMode:{dispose(){disposed++}},draw(){drawn++}
 });
 await stage.setRealistic(false);
 assert.equal(disposed,1);assert.equal(drawn,1);assert.equal(stage.qualityMode,null);
 assert.equal(stage.cam,camera);assert.equal(stage.model,model);
 await stage.setRealistic(false);assert.equal(disposed,1);
});

test('filled scene requests quality automatically and shares it with PNG export',async()=>{
 let requests=0;
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  model:{},filled:true,clearing:{refresh(){}},updateSection(){},
  r:{shadowMap:{},render(){}},setRealistic:async on=>{if(on)requests++}
 });
 stage.draw();
 assert.equal(requests,1);
});

test('near woodland casts directional shadows on the clearing',async()=>{
 const {createBatches,disposeQualityForest}=await import('../src/quality-forest-assets.js');
 const trees=createBatches([{id:'pine',familyId:'T11',lod:1,x:10,z:8,scale:1}]);
 try{assert.ok(trees.children.length&&trees.children.every(m=>m.castShadow))}
 finally{trees.dispose();disposeQualityForest()}
});

test('metal keeps its original shader and adds local forest parallax and variable penumbra',async()=>{
 const {softSun}=await import('../src/quality-shadows.js');
 const {DirectionalLight}=await import('three');
 const panel=new MeshStandardMaterial({metalness:.65}),original=panel.onBeforeCompile;
 const overrides=new MaterialOverrides();
 overrides.set(panel,{roughness:.14});softSun(panel,new DirectionalLight());
 const shader={uniforms:{},fragmentShader:'#include <shadowmap_pars_fragment>\n#include <envmap_physical_pars_fragment>'};
 panel.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/float separation/);
 assert.match(shader.fragmentShader,/vec3 localPoint/);
 assert.match(shader.fragmentShader,/vec4 coat=/);
 assert.ok(shader.uniforms.sunPenumbra.value>0);
 overrides.restore();assert.equal(panel.onBeforeCompile,original);
});

test('both selection palettes use the live reflection after returning from frame',async()=>{
 const {QualityMode}=await import('../src/quality-mode.js');
 const {Scene,DirectionalLight}=await import('three');
 const fills=[0,1,2,3].map(()=>new MeshStandardMaterial()),roofFills=fills.slice(0,2).map(m=>m.clone());
 const stage={scene:new Scene(),sun:new DirectionalLight(),fills,roofFills,wood:[],activeWood:[],seamWood:[],footWood:[],skirtDetailMaterials:[]};
 const houseMap=new Texture();
 const mode=Object.assign(Object.create(QualityMode.prototype),{stage,houseMap,overrides:new MaterialOverrides(),seen:new WeakSet()});
 mode.materials();
 for(const mat of [...fills,...roofFills])assert.equal(mat.envMap,houseMap);
 mode.overrides.restore();
 for(const mat of [...fills,...roofFills])assert.equal(mat.envMap,null);
});

test('the canopy and both panel palettes follow the finish without tinting windows',async()=>{
 const {applyFinish,finishes}=await import('../src/facade-finish.js');
 const pair=()=>[new MeshStandardMaterial(),new MeshStandardMaterial()];
 const stage={fills:[...pair(),...pair()],roofFills:pair(),triaPlinth:pair()};
 for(const finish of ['gold','gray','silver']){
  stage.finish=finish;applyFinish(stage);
  for(const palette of [stage.fills,stage.roofFills,stage.triaPlinth]){
   assert.equal(palette[1].color.getHex(),finishes[finish].color);
   assert.equal(palette[0].metalness,finishes[finish].metalness);
  }
  assert.equal(stage.fills[2].color.getHex(),0xffffff);
  assert.equal(stage.fills[3].metalness,0);
 }
});

test('a moving tray uses the live sky or the previous reflection without a six-face capture',async()=>{
 const {QualityMode}=await import('../src/quality-mode.js');
 const reflection=new Texture(),stage={gardenMotion:true,clearing:{reflection},filled:true};
 const mode=Object.assign(Object.create(QualityMode.prototype),{stage,forest:{complete:true}});
 mode.updateEnvironment();
 assert.equal(mode.houseMap,reflection);
 const previous=mode.houseMap=new Texture();
 mode.source={};
 mode.updateEnvironment();
 assert.equal(mode.houseMap,previous);
});
