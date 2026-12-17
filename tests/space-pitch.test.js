import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {pitchModel,pitchHeight} from '../src/space-pitch.js';

const plan=spaceStudy(buildFrame(catalogDesign('hd6')),{cover:'canvas',purpose:'empty'});
const terrain=(x,z)=>-.10+.006*x-.004*z+.013*Math.sin(2.4*x+z);
const group=pitchModel(plan,terrain);
const down=(x,z)=>new T.Raycaster(new T.Vector3(x,1,z),new T.Vector3(0,-1,0)).intersectObject(group,true)[0];

test('the tent grade supports the outside feet as well as the lining and doorway',()=>{
 const points=[[0,0],...plan.canopy.floor,plan.threshold];
 for(const [x,y,z] of plan.canopy.corners)if(y<.001)points.push([x,z],[x+.043,z],[x-.043,z],[x,z+.043],[x,z-.043]);
 for(const [x,z] of points){
  assert.equal(pitchHeight(plan,terrain,x,z),0);
  assert.ok(Math.abs(down(x,z).point.y)<1e-6);
 }
 assert.equal(pitchHeight(plan,undefined,20,20),-.09);
});

test('walking and the visible triangles agree throughout an uneven transition',()=>{
 let apron=0,outside=0;
 for(let i=0;i<17;i++)for(const r of [3.42,3.55,3.67,3.83,4.07,4.25,4.46,4.85]){
  const x=r*Math.cos(i*.744),z=r*Math.sin(i*.744);
  const y=pitchHeight(plan,terrain,x,z),hit=down(x,z);
  if(hit){
   assert.ok(Math.abs(hit.point.y-y)<2e-6);
   assert.ok(hit.face.normal.y>.84);
   if(y<-.005)apron++;
  }else{
   assert.equal(y,terrain(x,z));outside++;
  }
 }
 assert.ok(apron>30&&outside>10);
});

test('the natural surface is a textured top skin with no decking or vertical sides',()=>{
 let triangles=0;
 group.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;
  triangles+=g.index.count/3;
  assert.ok(o.material.map?.isDataTexture&&o.material.bumpMap?.isDataTexture);
  const {normal,position}=g.attributes;
  for(let i=0;i<normal.count;i++){
   assert.ok(normal.getY(i)>.8);
   assert.ok(position.getY(i)<=0);
  }
 });
 assert.ok(triangles>0&&triangles<6000);
});
