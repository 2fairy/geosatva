import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {plant,flora} from '../src/kasane-plants.js';
import {spaceSettings} from '../src/space-plan.js';
import {programmeModel} from '../src/space-program-model.js';
import {islandPose} from '../src/space-program-views.js';

function sample(species,index=0,seed=0){
 const item={purpose:'garden',kind:'station',index,seed,x:0,z:0,yaw:0,w:1.15,d:.83,h:1.73};
 const group=programmeModel({settings:{purpose:'garden',planting:species},
  best:{items:[item]},bands:{profile:{peak:4}}});
 const blossoms=[];
 group.traverse(o=>{if(o.isMesh&&o.userData.kasane)blossoms.push(o)});
 return {group,blossoms,item};
}
test('the first Dryopteris has the source geometry of the 2427 reference at 74 percent',()=>{
 const {blossoms}=sample('fern');
 const fern=blossoms.find(o=>o.userData.kasane==='fern');
 assert.ok(fern);
 const original=new T.Group();
 plant({species:'fern',seed:2427,density:100,season:1,detail:74,age:100,reach:100},original);
 assert.equal(fern.geometry.index.count/3,11760);
 for(const key of ['position','color','normal'])
  assert.deepEqual(fern.geometry.attributes[key].array,original.children[0].geometry.attributes[key].array);
 assert.deepEqual(fern.geometry.index.array,original.children[0].geometry.index.array);
});

test('a close inspection keeps the tallest rush and fibre tips below the top of the frame',()=>{
 for(const {id} of flora){
  const q={purpose:'garden',kind:'station',index:0,seed:0,x:0,z:-2.42,yaw:0,
   approach:[0,-1.49],w:1.41,d:.86,h:2.16};
  const plan={settings:{purpose:'garden',planting:id},best:{activity:true,items:[q]},bands:{profile:{peak:4}}};
  const group=programmeModel(plan),bed=group.children[0];
  const {eye,target,fov}=islandPose(plan,false,0,group);
  assert.ok(eye[2]>=q.approach[1]&&eye[2]<=0);
  const camera=new T.PerspectiveCamera(fov,1.15,.02,135);
  camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld();
  group.updateMatrixWorld(true);
  const point=new T.Vector3();
  let top=-Infinity,bottom=Infinity;
  bed.traverse(o=>{
   if(!o.userData.kasane)return;
   const pos=o.geometry.attributes.position;
   for(let j=0;j<pos.count;j++){
    point.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld).project(camera);
    top=Math.max(top,point.y);bottom=Math.min(bottom,point.y);
   }
  });
  assert.ok(top<=.956&&bottom>=-1,id+' vertical bounds '+bottom+' .. '+top);
 }
});
test('all KASANE families remain inside the smallest planter and the light tips keep their material',()=>{
 for(const {id} of flora){
  const {group,blossoms,item:q}=sample(id,1,923);
  const plants=blossoms.filter(o=>o.userData.kasane===id);
  assert.ok(plants.length,id);
  const bounds=new T.Box3().setFromObject(group,true);
  assert.ok(bounds.min.y>=-1e-6&&bounds.max.y<=q.h+.0001,id);
  assert.ok(bounds.min.x>=-q.w/2-.0001&&bounds.max.x<=q.w/2+.0001,id);
  assert.ok(bounds.min.z>=-q.d/2-.0001&&bounds.max.z<=q.d/2+.0001,id);
  assert.ok(blossoms.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)&&o.material.vertexColors));
  assert.equal(blossoms.some(o=>o.material.emissiveIntensity>1&&o.material.emissive.getHex()!==0),id==='fibre');
  assert.equal(spaceSettings({planting:id}).planting,id);
 }
 assert.equal(spaceSettings({planting:'unknown'}).planting,'kasane');
});
test('a different seed changes real foliage and a mixed garden has no decorative lighting by default',()=>{
 const a=sample('kasane',1,21),b=sample('kasane',1,22);
 assert.ok(a.blossoms.length&&b.blossoms.length);
 assert.ok(a.blossoms.every(o=>o.userData.kasane!=='fibre'));
 const vertices=({blossoms})=>[...blossoms[0].geometry.attributes.position.array.slice(0,27)];
 assert.notDeepEqual(vertices(a),vertices(b));
 assert.deepEqual(vertices(a),vertices(sample('kasane',1,21)));
});


test('wall nursery grows the selected KASANE plants inside the front cups',()=>{
 for(const {id} of flora){
  const q={purpose:'garden',kind:'wall',index:0,seed:3,x:0,z:0,yaw:0,w:1,d:.46,h:1.52};
  const main=programmeModel({settings:{purpose:'garden',planting:id},
   best:{items:[q]},bands:{profile:{peak:4}}});
  const shelf=main.children[0],tops=shelf.children.filter(o=>o.userData.kasane===id);
  assert.equal(tops[0]?.count,5,id);
  const a=new T.Matrix4(),b=new T.Matrix4();
  const pots=shelf.children.find(o=>o.userData.role==='pot');
  const g=tops[0].geometry;g.computeBoundingBox();
  for(let i=0;i<5;i++){
   pots.getMatrixAt(i,a);tops[0].getMatrixAt(i,b);
   for(const axis of [12,14])assert.ok(Math.abs(a.elements[axis]-b.elements[axis])<1e-6);
   const soil=a.elements[13]+.92*a.elements[5];
   assert.ok(Math.abs(soil-b.elements[13])<.001);
   const bounds=g.boundingBox.clone().applyMatrix4(b);
   assert.ok(bounds.max.z<q.d/2&&bounds.min.z>0&&bounds.max.y<q.h);
   assert.ok(bounds.min.x>-q.w/2&&bounds.max.x<q.w/2);
  }
  const {group}=sample(id);
  assert.ok(group.children[0].children.some(o=>o.userData.finish==='SOIL'));
 }
});
