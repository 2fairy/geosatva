import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,MeshStandardMaterial,MeshBasicMaterial,Texture,BackSide} from 'three';
import {activities,projectExample} from '../src/space-use.js';
import {spaceFinishes,finishPlane,finishRole,applyFinish} from '../src/space-finishes.js';

const room=(purpose,mix=[])=>({settings:{purpose,mix,cover:'panels'}});

test('panel programmes use light, distinct finishes and leave homes and tents alone',()=>{
 const studio=spaceFinishes(projectExample('8'));
 const sets=[studio,...activities.map(id=>spaceFinishes(room(id)))];
 assert.equal(new Set(sets.map(s=>s.wall.color)).size,sets.length);
 for(const s of sets){
  const {r,g,b}=new Color(s.wall.color);
  assert.ok(.2126*r+.7152*g+.0722*b>.47);
  assert.ok(s.variation>0&&s.variation<=.05);
  for(const key of ['wall','floor','plinth','frame']){
   const f=s[key];
   assert.ok(['WOOD','STONE','LAMINATE','FABRIC','METAL'].includes(f.type));
   assert.ok(f.roughness>=.4&&f.roughness<=1&&f.metalness<=.4);
   assert.ok(Object.isFrozen(f));
  }
 }
 assert.equal(studio.floor.type,'WOOD');
 assert.equal(spaceFinishes(room('art')).floor.type,'STONE');
 assert.equal(spaceFinishes(projectExample('7')).floor.type,'STONE');
 assert.equal(spaceFinishes(room('music')).wall.type,'WOOD');
 assert.equal(spaceFinishes(room('library')).floor.type,'FABRIC');
 for(const p of [projectExample('4'),projectExample('9'),projectExample('10'),room('empty'),room('unknown'),{}])
  assert.equal(spaceFinishes(p),null);
});

test('an offset Duo changes programme on the measured seam, including a residential main room',()=>{
 const main=room('home',['art','work']),annex=room('art',['work']);
 const plan={...main,annex,pair:{seam:{center:[2,4],normal:[.6,.8]}}};
 assert.deepEqual(finishPlane(plan),[.6,.8,-4.4]);
 assert.equal(finishPlane(main),null);
 assert.equal(spaceFinishes(plan),null);
 assert.equal(spaceFinishes(plan,2,4),null);
 assert.equal(spaceFinishes(plan,3,3),null);
 assert.equal(spaceFinishes(plan,1,5),spaceFinishes(annex));
 plan.programme={purpose:'library',mix:[]};
 assert.equal(spaceFinishes(plan,3,3),spaceFinishes(room('library')));
});

test('finish roles exclude outside sheets, shared trim, glazing and contents',()=>{
 const stage={innerTrim:{},skirtFinish:{},lining:{},interiorPlywood:{},revealBack:{},trim:{},
  cassetteBack:{},entryGlass:{},entryProfile:{},fills:[{},{},{}]};
 const mesh=(material,extra)=>({isMesh:true,material,...extra});
 for(const key of ['lining','interiorPlywood','revealBack'])
  assert.equal(finishRole(stage,mesh(stage[key])),'wall');
 assert.equal(finishRole(stage,mesh(stage.innerTrim)),'frame');
 assert.equal(finishRole(stage,mesh(stage.trim,{userData:{cutEnd:true}})),'frame');
 assert.equal(finishRole(stage,mesh(stage.skirtFinish)),'plinth');
 assert.equal(finishRole(stage,mesh({},{name:'interiorFloor'})),'floor');
 for(const m of [stage.trim,stage.cassetteBack,stage.entryProfile,stage.entryGlass,...stage.fills,{}])
  assert.equal(finishRole(stage,mesh(m)),null);
});

test('owned finishes drop the previous wood maps, retaining layer order and reflections',()=>{
 const wood=new Texture(),env=new Texture(),palette=spaceFinishes(room('garden'));
 const panel=new MeshStandardMaterial({map:wood,normalMap:wood,roughnessMap:wood,bumpMap:wood,
  vertexColors:true,envMap:env,side:BackSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4});
 const copy=panel.clone(),base=new MeshBasicMaterial({vertexColors:true});
 try{
  assert.equal(applyFinish(copy,palette.wall),palette.wall.type);
  assert.equal(copy.color.getHex(),palette.wall.color);
  assert.equal(copy.roughness,palette.wall.roughness);
  assert.equal(copy.metalness,palette.wall.metalness);
  assert.equal(copy.vertexColors,false);
  for(const key of ['map','normalMap','roughnessMap','bumpMap']){
   assert.equal(copy[key],null);assert.equal(panel[key],wood);
  }
  for(const key of ['side','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','envMap'])
   assert.equal(copy[key],panel[key]);
  assert.equal(applyFinish(base,palette.plinth),palette.plinth.type);
  assert.equal(base.color.getHex(),palette.plinth.color);
  assert.equal(applyFinish(panel,null),null);
  panel.transparent=true;
  assert.equal(applyFinish(panel,palette.frame),null);
  assert.equal(panel.map,wood);
 }finally{for(const r of [panel,copy,base,wood,env])r.dispose()}
});
