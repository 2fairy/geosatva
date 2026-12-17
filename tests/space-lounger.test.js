import {programmeViews} from '../src/space-program-views.js';
import {saunaHook,saunaLocal} from '../src/space-sauna-plan.js';
import {saunaLinen} from '../src/space-sauna-linen.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildFrame} from '../src/model.js';
import {spacePlan,spaceEntry} from '../src/space-plan.js';
import {activityTouch,movingFloor} from '../src/space-activities.js';
import {pointInside} from '../src/space-contours.js';
import {projectExample} from '../src/space-use.js';
import * as T from 'three';
const samples=new Map();
function make(id){
 const {id:name,settings}=projectExample(String(id));
 if(!samples.has(name)){
  const design=catalogDesign(name),m=buildFrame(design),o=normalizeAccessories(design.accessories);
  const wood=new T.MeshBasicMaterial(),glass=wood.clone();
  const e=buildEntry(deckPlan(m,o.deck),o,{steel:wood,beam:wood,frameWood:wood,trim:wood,glass},m.faces,m);
  const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
  for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
  wood.dispose();glass.dispose();
  samples.set(name,{m,entry});
 }
 const {m,entry}=samples.get(name);
 return spacePlan(m,settings,entry);
}

for(const id of [22,23,18])test('a rest after the swim · '+id,()=>{
 const plan=make(id),c=plan.best,q=c.items[0],seat=q.lounger;
 assert.ok(seat,'expected a fitted lounger next to the basin');
 assert.equal(c.lounger,seat);
 const {views}=programmeViews(plan);
 assert.equal(!!views.waterLevel,c.pool.sunken===true);
 if(c.pool.sunken){
  const [x,y,z]=views.waterLevel.eye;
  assert.ok(pointInside(c.pool.inner,x,z));
  assert.ok(y-c.pool.waterY>.17&&y-c.pool.waterY<.3);
  assert.ok(views.waterLevel.target[1]>y);
 }else{
  // The tub and the dry rest bay belong in the same initial view.
  const {eye,target,fov}=views['use-pool'],camera=new T.PerspectiveCamera(fov,4/3,.01,100);
  camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld(true);
  for(const [x,z] of [seat.centre,...c.pool.outer]){
   const p=new T.Vector3(x,.52,z).project(camera);
   assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<1,'plunge and rest bay in frame');
  }
 }
 if(c.sauna){
  const s=c.sauna,hook=saunaHook(s),linen=saunaLinen(s);
  assert.ok(hook&&linen);
  const {min,max}=new T.Box3().setFromObject(linen,true);
  assert.ok(min.x>hook.x-.185&&max.x<hook.x+.185);
  assert.ok(min.y>=-1e-5&&max.y<1.997);
  assert.ok(min.z>hook.z-.02&&max.z<=hook.z+.124);
  for(const leaf of saunaLocal(s).slides){
   assert.ok(max.x+0.1<Math.min(leaf.l,leaf.l+leaf.run));
  }
  assert.equal(saunaLinen({...s,leafCount:2}),null);
  assert.ok(views['use-pool'].eye[1]<2);
 }
 assert.ok(seat.length>=1.94&&seat.width>=.635);
 assert.ok(seat.shape.every(p=>pointInside(plan.bands.profile.clear(0,1.1),...p)));
 assert.ok(activityTouch(q,...seat.centre,.2));
 assert.ok(!activityTouch(q,...seat.approach,plan.width/2));
 assert.ok(c.paths.some(v=>v.at(-1)===seat.approach));
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[x,z]=path[i];
  for(let n=0;n<=32;n++){
   const u=a+(x-a)*n/32,v=b+(z-b)*n/32;
   assert.ok(!activityTouch(q,u,v,plan.width/2),'collision on dry route');
   assert.ok(pointInside(plan.bands.standing,u,v));
  }
 }
 assert.equal(movingFloor(plan,c.items).reachable,c.walk.reachable);
 assert.ok(!c.walk.unusable);
});
