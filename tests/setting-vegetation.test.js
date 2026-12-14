import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,ShaderLib,Vector3} from 'three';
import {makeDesign} from '../src/gallery.js';
import {deckPlan} from '../src/deck.js';
import {settingPlan} from '../src/setting-plan.js';
import {forestLayout,forestClearance} from '../src/forest-layout.js';
import {buildFrame} from '../src/model.js';
import {estateScreen} from '../src/estate-screen.js';
import {estatePond} from '../src/estate-pond.js';

test('hedge is a retained cover instance, including both bands along all sides',()=>{
 const [boards,hedge]=estateScreen(35).children;
 assert.equal(hedge.count,2*boards.count);
 assert.ok(hedge.userData.groundDetail&&!hedge.userData.nature);
 const mat=new Matrix4(),p=new Vector3(),sides=new Set();
 for(let i=0;i<hedge.count;i++){
  hedge.getMatrixAt(i,mat);p.setFromMatrixPosition(mat);
  const x=Math.abs(p.x),z=Math.abs(p.z);
  assert.ok(Math.max(x,z)>32&&Math.max(x,z)<35);
  sides.add(x>z?'x'+Math.sign(p.x):'z'+Math.sign(p.z));
 }
 assert.equal(sides.size,4);
});

test('campsite groves stay between plots, outside tracks and the active deck',()=>{
 const model=buildFrame(makeDesign('hd6')),plans=deckPlan(model,2.5);
 const setting=settingPlan('camp',model,plans),clear=forestClearance(plans);
 const trees=forestLayout(plans,null,setting).filter(d=>d.id.startsWith('grove-'));
 assert.ok(trees.length>=12);
 assert.ok(trees.every(d=>clear(d.x,d.z,d.scale*5)&&setting.space(d.x,d.z)>=d.scale*5));
 assert.ok(trees.some(d=>d.z<-35)&&trees.some(d=>d.z>-5));
});

test('shore ripple normals use warped noise and attenuate distant detail',()=>{
 const shader={...ShaderLib.standard};
 estatePond().getObjectByName('lagoon').material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/float pondNoise\(vec2/);
 assert.match(shader.fragmentShader,/pondNoise\(fetchP/);
 assert.match(shader.fragmentShader,/fwidth\(lakeP\)/);
});
