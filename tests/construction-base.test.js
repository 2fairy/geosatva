import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import * as writer from 'openskp';
import {baseMeshes,constructionBase} from '../src/construction-base.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {modelSKP} from '../src/model-skp.js';
import {deckPlan,buildDeck} from '../src/deck.js';

test('HD6 floor components share elevations and part identifiers',()=>{
 const base=constructionBase({hd6:true});
 assert.deepEqual([base.piles,base.beams,base.joists,base.braces,base.boards,base.layers].map(v=>v.length),[9,16,15,15,270,4]);
 assert.equal(new Set(base.parts.map(p=>p.id)).size,base.parts.length);
 assert.equal(base.layers.at(-1).top,0);
 assert.ok(Math.abs(base.boards[0].top+.103)<1e-8);
 assert.equal(base.boards[0].bottom,base.joists[0].top);
 assert.equal(base.joists[0].bottom,base.beams[0].top);
 const dry=constructionBase({hd6:true},{heatedFloor:false});
 assert.equal(dry.layers.length,0);assert.equal(dry.boards.length,270);
 assert.equal(dry.boards[0].top+0,0);
});
test('re-entrant footprint generates bounded boards and a closed terrace opening',()=>{
 const pts=[[0,0],[4,0],[4,4],[3,4],[3,1],[1,1],[1,4],[0,4]].map(([x,z])=>[x,0,z]);
 const m={parts:[],edges:pts.map((a,i)=>({a,b:pts[(i+1)%pts.length]}))};
 const base=constructionBase(m);
 assert.equal(base.layers.length,4);assert.ok(base.boards.length);
 for(const board of base.boards)for(const [x,,z] of board.p)assert.ok(x<=1+1e-8||x>=3-1e-8||z<=1+1e-8);
 const mats={beam:new T.MeshBasicMaterial(),floor:new T.MeshBasicMaterial(),steel:new T.MeshBasicMaterial(),boards:new T.MeshBasicMaterial()};
 const mesh=baseMeshes(base,mats);
 for(const child of mesh.children)assert.ok(child.geometry.attributes.position.array.every(Number.isFinite));
 const plans=deckPlan(m,.2),deck=buildDeck(plans,mats,{construction:true,heatedFloor:false});
 const pos=deck.children[0].geometry.attributes.position;
 let area=0;
 for(let i=0;i<pos.count;i+=3)area+=new T.Triangle(...[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,i+k))).getArea();
 assert.ok(Math.abs(area-(Math.abs(T.ShapeUtils.area(plans[0].rim))-10))<1e-5);
});
test('SKP contains separately addressable base parts matching the plan',()=>{
 const m=buildFrame(makeDesign('home')),base=constructionBase(m);
 const bytes=modelSKP(m,writer,{heatedFloor:true});
 assert.ok(writer.checkIntegrity(bytes));
 const saved=writer.parseSkp(bytes);
 const ids=saved.root.instances.map(q=>q.attributeDictionaries['Грань'].id).filter(Boolean);
 assert.deepEqual(ids.sort(),base.parts.map(p=>p.id).sort());
});
