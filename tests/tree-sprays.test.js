import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitTree,treeTemplate} from '../src/snapshot-trees.js';
for(let i=0;i<4;i++)test('native leaf sprays with stable cut-outs and bounded geometry for template '+i,()=>{
 let reference;
 for(const far of [false,true]){
  const tree=portraitTree(treeTemplate(i),far);
  const [stem,crown]=tree.children;
  const triangles=(stem.geometry.attributes.position.count+crown.geometry.attributes.position.count)/3;
  assert.ok(triangles<=(far?1824:17760));
  const {map,alphaTest}=crown.material;
  assert.ok(map&&alphaTest>0);
  assert.equal(crown.geometry.attributes.uv.count,crown.geometry.attributes.position.count);
  const data=map.image.data;
  let coverage=0;
  for(let n=3;n<data.length;n+=4)coverage+=+(data[n]>alphaTest*255);
  const fraction=4*coverage/data.length;
  assert.ok(fraction>.30&&fraction<.84,'leaf mask coverage '+fraction);
  if(reference)assert.deepEqual(data,reference);
  reference=data;
 }
});
