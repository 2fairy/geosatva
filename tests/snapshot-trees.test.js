import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitTree} from '../src/snapshot-trees.js';

for(const familyId of ['T11','T13'])test(familyId+' shares its trunk, buried root flare and canopy across distance levels',()=>{
 const d={familyId,x:4,z:11,y:.45,rotation:.1,scale:1};
 const bounds=[];
 for(const far of [false,true]){
  const tree=portraitTree(d,far);
  assert.equal(tree.position.y,d.y);
  assert.equal(tree.children.length,2);
  let triangles=0;
  for(const {geometry} of tree.children){
   geometry.computeBoundingBox();
   for(const a of Object.values(geometry.attributes))assert.ok(a.array.every(Number.isFinite));
   triangles+=geometry.attributes.position.count/3;
  }
  const [stem,crown]=tree.children;
  assert.ok(stem.geometry.boundingBox.min.y<-.12);
  const p=stem.geometry.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)<.35)assert.ok(Math.hypot(p.getX(i),p.getZ(i))<.55);
  const box=crown.geometry.boundingBox;
  bounds.push(box);
  if(far)assert.ok(triangles<2000,triangles+' triangles');
 }
 assert.ok(bounds[0].max.distanceTo(bounds[1].max)<1.5);
 assert.ok(bounds[0].min.distanceTo(bounds[1].min)<1.5);
});
