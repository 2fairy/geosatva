import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {detailAssembly} from '../src/space-details.js';
import {zoneAssembly} from '../src/space-model.js';
import {screenModule} from '../src/space-program-model.js';

test('folded textile divider including feet and hinges stays inside the calculated strip',()=>{
 for(const w of [1.035,1.35,1.73]){
  const q={w,h:1.88,d:.226,index:0,seed:7};
  const m=screenModule(q);
  const panels=m.children.filter(o=>o.userData.finish==='FABRIC');
  assert.equal(panels.length,3);
  for(const panel of panels){
   assert.equal(panel.material.side,T.DoubleSide);
   assert.ok(panel.geometry.attributes.color.count>0);
   assert.equal(panel.geometry.morphAttributes.position,undefined);
  }
  const a=new T.Box3().setFromObject(m),eps=1e-5;
  assert.ok(a.min.y>=-eps&&a.max.y<=q.h+eps&&a.max.y>1.82,a.min.y+' '+a.max.y);
  assert.ok(a.min.x>=-w/2-eps&&a.max.x<=w/2+eps);
  assert.ok(a.min.z>=-q.d/2-eps&&a.max.z<=q.d/2+eps);
  m.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
});
test('same locations and orientations in both Sculta assemblies, with no inherited domestic furniture',()=>{
 const model=buildFrame(catalogDesign('hd8'));
 const p=spaceStudy(model,{purpose:'work',mix:['garden','yoga'],places:3,screens:'private'});
 const full=detailAssembly(p),plain=zoneAssembly(p);
 try{
  for(const a of [plain,full]){
   assert.deepEqual(Object.keys(a.layers),['activities']);
   const children=a.layers.activities.children;
   const wc=children.filter(m=>m.userData.kind==='public-wc');
   assert.ok(p.best.publicWC);
   assert.equal(wc.length,1);
   const {x,z,yaw}=p.best.publicWC;
   assert.deepEqual([wc[0].position.x,wc[0].position.z,wc[0].rotation.y],[x,z,yaw]);
   const modules=children.filter(m=>m.userData.kind!=='public-wc');
   assert.equal(modules.length,p.best.items.length);
   for(const [i,m] of modules.entries()){
    const q=p.best.items[i];
    assert.deepEqual([m.position.x,m.position.z,m.rotation.y],[q.x,q.z,q.yaw]);
   }
  }
  assert.ok(p.best.items.some(q=>q.kind==='divider'));
 }finally{plain.dispose();full.dispose()}
});
