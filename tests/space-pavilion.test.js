import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceHome,canOccupy} from '../src/space-site.js';
import {coverClear} from '../src/space-canopy.js';
const frame=buildFrame(catalogDesign('hd6'));
const plan=opts=>spaceStudy(frame,opts,{yaw:.71});
test('standing poses, plant beds and yoga mats have consistent collisions at every yaw',()=>{
 const p=plan({purpose:'yoga',mix:['garden'],places:3});
 for(const q of p.best.items){
  const at=(u,v)=>p.shell.world(q.x+q.u*u+q.v*v,q.z-q.v*u+q.u*v);
  assert.equal(canOccupy(p,...at(0,0)),!!q.low,q.purpose);
  if(!q.low)assert.equal(canOccupy(p,...at(q.w*.46,-q.d*.48)),false);
  if(q.approach)assert.ok(canOccupy(p,...p.shell.world(...q.approach)));
 }
});
test('tent occupies the real site without a duplicate panel house or a raised floor',()=>{
 const p=plan({cover:'canvas',purpose:'empty'});
 const scene=new T.Scene(),group=new T.Group();
 scene.add(group);
 const stage={scene,group,filled:true,r:{shadowMap:{}}};
 const h=spaceHome(stage,p,{});
 h.display();
 assert.ok(h.root.getObjectByName('Натяжная оболочка'));
 assert.ok(!h.root.getObjectByName('Санузел'));
 assert.equal(group.visible,false);
 const y=h.ground(...p.shell.world(0,0));
 assert.ok(y<-.2);
 const path=Array.from({length:110},(_,i)=>p.shell.world(0,i*.05));
 assert.ok(path.some(([x,z])=>!coverClear(p,x,z,false)));
 assert.ok(path.every(([x,z])=>coverClear(p,x,z,true)));
 assert.ok(path.reverse().every(([x,z])=>coverClear(p,x,z,true)));
 assert.ok(Array.from({length:101},(_,i)=>p.shell.world(.4,.05*i)).some(([x,z])=>!coverClear(p,x,z,true)));
 for(let i=1;i<path.length;i++)assert.ok(Math.abs(h.ground(...path[i])-h.ground(...path[i-1]))<.075);
 stage.referenceRoom=true;h.display();assert.equal(group.visible,true);assert.equal(h.root.visible,false);
 stage.referenceRoom=false;h.display();h.dispose();
 assert.deepEqual(scene.children,[group]);assert.ok(group.visible);
});
