import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckGround} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {component,detailEntrance} from '../src/model-details.js';
import {setSwing} from '../src/walk-door.js';
import {walkGround} from '../src/walk-ground.js';
import {walkPassage} from '../src/walk-passage.js';
import {walkBounds} from '../src/interior-view.js';
import {withOpening} from '../src/opening-model.js';
import {relief} from '../src/terrain.js';

const c=makeDesign('hd6'),model=buildFrame(c),plans=deckPlan(model,2.5);
const build=options=>buildEntry(plans,{...c.accessories,...options},{},model.faces,model);

test('baked Sculta stock keeps exact envelope, areas and outward normals',()=>{
 for(const [name,w,h,d] of [['stock',.026,1.24,.03],['upholstery',1,1,1],['table',.28,.045,.28],['barrel',.012,.06,.012]]){
  const g=component(name,w,h,d,name==='stock'?.004:undefined);
  g.computeBoundingBox();
  const r=name==='stock'||name==='upholstery'?1:2;
  assert.ok(g.boundingBox.getSize(new T.Vector3()).distanceTo(new T.Vector3(w*r,h,d*r))<1e-6);
  const {position,normal}=g.attributes;
  for(let i=0;i<position.count;i++){
   const v=new T.Vector3().fromBufferAttribute(position,i);
   assert.ok(v.dot(new T.Vector3().fromBufferAttribute(normal,i))>0,name);
  }
 }
});

for(const leaf of ['wood','round','glass','open'])test(leaf+' detail stays separate from fixed door schedule',()=>{
 const entry=build({leaf}),data=entry.userData;
 const nominal=data.fillings.map(f=>f.node.position.clone());
 detailEntrance(entry,new T.MeshStandardMaterial());
 if(leaf==='open'){assert.equal(data.swing,undefined);return}
 const {swing}=data;
 assert.equal(swing.pivot.children.length,swing.parts.length);
 assert.ok(swing.pivot.children.some(o=>o.geometry.name.includes('Sculta')));
 setSwing(swing,Math.PI/2);
 const tip=swing.pivot.localToWorld(new T.Vector3(swing.width,0,0));
 const local=data.cut.local(tip.toArray());
 assert.ok(Math.abs(local[2]-swing.pivot.position.z-swing.width)<1e-6);
 assert.ok(data.fillings.every((f,i)=>f.node.position.equals(nominal[i])));
 assert.deepEqual(withOpening(model,entry).opening.fillings,withOpening(model,build({leaf})).opening.fillings);
});

test('one continuous HD6 lap follows the terrain at walking height',()=>{
 const entryPreview=build({}),stage={entryPreview,plans,drawnFrame:withOpening(model,entryPreview)};
 const clear=walkPassage(stage,1.62,walkBounds(model,1.62),walkBounds);
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180,x=Math.sin(a)*9,z=Math.cos(a)*9;
  assert.ok(clear(x,z));assert.equal(walkGround(stage,x,z),deckGround+relief(x,z));
 }
});

for(const approach of ['stairs','ramp'])test('height follows the actual '+approach+' from landing to ground',()=>{
 const entryPreview=build({approach,rampLength:4}),stage={entryPreview,plans};
 const {offset,start}=entryPreview.userData.approach;
 function level(distance){
  const {x,z}=entryPreview.localToWorld(new T.Vector3(offset,0,start+distance));
  return walkGround(stage,x,z);
 }
 assert.equal(level(-.05),0);
 const levels=Array.from({length:30},(_,i)=>level((i+.5)*(approach==='stairs'?1.7:4)/30));
 assert.ok(levels.every((h,i)=>h<0&&h>deckGround&&(!i||h<=levels[i-1])));
 assert.ok(levels.at(-1)<-.7);
});
