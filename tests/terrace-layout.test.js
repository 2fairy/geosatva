import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckTop} from '../src/deck.js';
import {constructionBase,baseMeshes} from '../src/construction-base.js';
import {newProject} from '../src/design-state.js';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' / '+b);
test('HD6 starts with 15 terrace sectors, preserving the 270 subfloor boards',()=>{
 assert.equal(newProject().c.accessories.deck,2.5);
 const c=makeDesign('hd6'),m=buildFrame(c),base=constructionBase(m,c.accessories);
 assert.equal(base.boards.length,270);
 const t=base.terrace;
 assert.equal(t.boards.length,225);
 const [plan]=deckPlan(m,2.5);
 for(const [i,p] of plan.ring.entries()){
  const edge=plan.ring[(i+1)%15].clone().sub(p).normalize();
  const boards=t.boards.filter(b=>b.sector===i+1);
  assert.equal(boards.length,15);
  for(const [j,b] of boards.entries()){
   assert.equal(b.top,deckTop);close(b.thickness,.027);assert.equal(b.surfaces.length,6);
   const depths=b.p.map(([x,,z])=>new T.Vector2(x,z).sub(p).cross(edge));
   close(Math.max(...depths)-Math.min(...depths),.161);
   close(Math.max(...depths),2.5-(14-j)*.166);
   assert.ok(base.parts.includes(b));
  }
 }
 assert.equal(new Set(base.parts.map(q=>q.id)).size,base.parts.length);
 assert.ok(t.joists.length>=15&&t.piles.length>0);
 assert.equal(constructionBase(m,{deck:0}).terrace.boards.length,0);
 const mesh=baseMeshes(base,{beam:new T.MeshBasicMaterial(),terrace:new T.MeshBasicMaterial()});
 assert.ok(mesh.getObjectByName('base-terrace').geometry.attributes.position.count>=225*36);
});
