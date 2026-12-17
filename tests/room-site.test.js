import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {alignSurvey,showSiteBase} from '../src/room-site.js';

test('a rotated, off-centre cutaway overlays the exact plot and floor for every view',()=>{
 const front=new T.OrthographicCamera(-3,4,3,-2,.1,120);
 front.zoom=1.3;front.updateProjectionMatrix();front.position.set(6,5,-12);front.lookAt(.5,1.3,1.1);front.updateMatrixWorld();
 const source=front.matrixWorld.clone(),target=new T.OrthographicCamera();
 for(const delta of [-2.5,-.87,0,.82,2.7])for(const point of [[0,0,0],[.45,1.57,-1.92],[-2,0,1.32]]){
  const origin=new T.Vector3(2.4,-.79,4.7);
  alignSurvey(target,front,delta,origin.x,origin.y,origin.z);
  const a=new T.Vector3(...point),b=a.clone().applyAxisAngle(T.Object3D.DEFAULT_UP,delta).add(origin);
  assert.ok(a.project(front).distanceTo(b.project(target))<1e-10);
  assert.ok(front.matrixWorld.equals(source));
  assert.equal(target.zoom,front.zoom);
 }
});

test('the cutaway retains the frame support, hiding only the envelope, door and duplicate furnishings for one paint',()=>{
 const group=new T.Group(),deck=new T.Group(),entryPreview=new T.Group(),furniturePreview=new T.Group(),leaf=new T.Group(),base=new T.Group(),hidden=new T.Group();
 hidden.visible=false;group.add(deck,leaf,hidden);deck.add(entryPreview,furniturePreview,base);
 const s={group,deck,entryPreview,furniturePreview};
 assert.throws(()=>showSiteBase(s,()=>{
  assert.ok(group.visible&&deck.visible&&base.visible);
  assert.ok(!leaf.visible&&!entryPreview.visible&&!furniturePreview.visible&&!hidden.visible);
  throw Error('interrupted');
 }),/interrupted/);
 assert.ok(leaf.visible&&entryPreview.visible&&furniturePreview.visible&&!hidden.visible);
 group.visible=false;
 assert.equal(showSiteBase(s,()=>group.visible),false);
 assert.equal(group.visible,false);
});
