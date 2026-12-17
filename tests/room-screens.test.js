import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {exampleProjects} from '../src/space-use.js';
import {sleepingParts} from '../src/space-sleep.js';
import {deckTop,mid} from '../src/space-zones.js';
import {roomScreens,screensClear,screenTargets,jointView} from '../src/room-screens.js';
import {canOccupy} from '../src/space-site.js';
import {roomAction} from '../src/space-actions.js';

function example(n){
 const [id,,,settings]=exampleProjects[n-1];
 return spaceStudy(buildFrame(catalogDesign(id)),settings);
}
test('the family loft screen faces the sleeper and the second bed can be visited from its ground-floor lane',()=>{
 const plan=example(14),c=plan.best,group=sleepingParts(plan);
 try{
  const {fromBed:pose}=group.userData;
  assert.equal(c.extraBeds.length,0);
  assert.equal(c.secondary.places,2);
  assert.ok(pose?.eye&&pose.target);
  const [l,r,a,b]=c.bed,[x,y,z]=pose.eye;
  assert.ok(l<x&&x<r&&a<z&&z<b&&y>deckTop+.43);
  const [u,,v]=pose.target;
  assert.ok(screensClear(roomScreens(plan),u,v,{},.01,deckTop));
  assert.ok(!screensClear(roomScreens(plan),u,v,{shade:true},.01,deckTop));
  const {bed,clear,view:{eye,target}}=c.secondary;
  const [i,j,k,m]=clear;
  assert.ok(eye[0]>=i&&eye[0]<=j&&eye[2]>=k&&eye[2]<=m);
  assert.ok(eye[1]>1&&eye[1]<plan.shell.ceiling(clear));
  assert.ok(canOccupy(plan,...plan.shell.world(eye[0],eye[2])));
  assert.deepEqual([target[0],target[2]],mid(bed));
 }finally{group.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})}
});

test('the two linked domes share the physical sliding screen, clear width and interaction state',()=>{
 const plan=example(11),layout=roomScreens(plan);
 const {partition}=layout;assert.ok(partition&&partition.clearWidth>=plan.width);
 const run=partition.runs[0],{eye,target}=jointView(partition);
 assert.ok(eye.every(Number.isFinite));
 assert.deepEqual([target[0],target[2]],run.origin);
 const s={},world=(u,v)=>plan.shell.world(run.origin[0]+u*run.axis[0]-v*run.axis[1],run.origin[1]+u*run.axis[1]+v*run.axis[0]);
 const handles=()=>screenTargets(layout,s).filter(q=>q.key==='partition').map(q=>mid(q.box));
 const start=handles();assert.ok(start.length>=2);
 const path=Array.from({length:13},(_,i)=>world(0,.1*(i-6)));
 assert.ok(path.every(p=>canOccupy(plan,...p,s)));
 s.sliding='partition';
 assert.equal(canOccupy(plan,...world(0,0),s),false);
 delete s.sliding;roomAction(s,'partition');
 assert.notDeepEqual(handles(),start);
 for(const u of [-.3,0,.3])assert.ok(!canOccupy(plan,...world(u,0),s));
 for(const side of [-.65,.65])assert.ok(canOccupy(plan,...world(0,side),s));
 roomAction(s,'partition');
 assert.ok(path.every(p=>canOccupy(plan,...p,s)));
 assert.deepEqual(handles(),start);
});
