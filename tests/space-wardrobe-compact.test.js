import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {wardrobeWidth,wardrobeNeed} from '../src/space-wardrobe-plan.js';
import {localCabinet} from '../src/space-modules.js';
import {wallStorage} from '../src/space-wall.js';
import {wardrobeTray,openWardrobe,spaceWardrobe} from '../src/space-wardrobe.js';
import {roomFixtures,setUtilityDoors,utilityHandles} from '../src/space-utility-fixtures.js';

let example;
const hd8=()=>example??=spaceStudy(buildFrame(catalogDesign('hd8')),{people:4,guests:1,storageMode:'compact'});
function dispose(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
test('compact mode uses a smaller real run and keeps the full packing scenario available',()=>{
 const wardrobe=hd8().best.wardrobe;
 assert.deepEqual(wardrobeNeed(),{baseStorageLitres:208,storageLitres:270});
 assert.deepEqual(wardrobeNeed({storageMode:'full'}),{baseStorageLitres:420,storageLitres:542});
 assert.equal(wardrobeWidth({people:2}),1.08);
 assert.ok(wardrobe.length<=1.40+1e-6&&wardrobe.length>=.76);
 assert.equal(wardrobe.storageMode,'compact');
 const section=localCabinet(wardrobe);
 const full=spaceWardrobe({best:{wardrobe:section},settings:{storageMode:'full',style:'capsule'}});
 try{
  assert.ok(full.getObjectByName('Лоток для белья'));
  assert.equal(full.userData.amount,0);
 }finally{dispose(full)}
});
test('the backing covers every shelf from the reverse, including the faceted top',()=>{
 const plan=hd8(),wardrobe=plan.best.wardrobe;
 const group=wallStorage(plan);
 try{
  const width=wardrobe.length;
  const front=new T.Vector3(0,0,1).transformDirection(group.matrixWorld);
  const info=group.userData.overhead;
  assert.ok(info);
  const heights=[.16,.41,.81,1.12,1.52,1.83,2.105,2.17+info.height*.58];
  for(const x of [-.42,-.22,.05,.22,.42])for(const y of heights){
   const pos=new T.Vector3(x*width,y,-3).applyMatrix4(group.matrixWorld);
   const hit=new T.Raycaster(pos,front).intersectObject(group)[0];
   assert.equal(hit?.object.name,y<2.01?'Спинка шкафа по скату':'Спинка антресоли',`${x} / ${y}`);
  }
  for(const key of ['Спинка шкафа по скату','Спинка антресоли']){
   const attr=group.getObjectByName(key).geometry.attributes.position;
   const p=i=>new T.Vector3().fromBufferAttribute(attr,i);
   for(let i=0;i<attr.count;i+=3)assert.ok(new T.Triangle(p(i),p(i+1),p(i+2)).getArea()>1e-12,key);
  }
 }finally{dispose(group)}
});
test('the writing surface and both cotton straps clear both doors throughout travel',()=>{
 for(const length of [.76,1.08,1.4,1.84]){
 const section=localCabinet({length,height:2.01,storageMode:'compact'}),slot=wardrobeTray(section);
 const root=spaceWardrobe({best:{wardrobe:section},settings:{storageMode:'compact',style:'capsule'}});
 try{
  const leaf=root.getObjectByName('Откидная полка'),belts=root.getObjectByName('Хлопковые стропы');
  const doors=root.children.filter(o=>o.userData.slide);
  assert.ok(slot.fold&&slot.clear[3]-.655<.145);
  assert.ok(leaf&&belts&&doors.length===2);
  for(const [slide,t] of [[0,1],[1,1],[-.87,1],[-.98,.5],[-1,.1],[-1,.5],[-1,.96],[-1,1],[0,0]]){
   openWardrobe(root,slide,t);
   for(const node of [leaf,belts]){
    const box=new T.Box3().setFromObject(node,true);
    for(const door of doors)assert.ok(!box.intersectsBox(new T.Box3().setFromObject(door,true)));
    assert.ok(box.min.y>.735-1e-6&&box.max.y<1.004);
    assert.ok(box.min.x>=slot.clear[0]-1e-6&&box.max.x<=slot.clear[1]+1e-6);
    assert.ok(box.max.z<=slot.clear[3]+1e-6);
   }
   if(slide>=-.96)assert.equal(leaf.rotation.x,0);
   if(slide===-1&&t===1){
    const tip=new T.Vector3(0,slot.travel,0).applyMatrix4(leaf.matrixWorld);
    assert.ok(Math.abs(tip.y-.757)<1e-6&&Math.abs(tip.z-.798)<1e-6);
   }
  }
 }finally{dispose(root)}
 }
});
test('the dressing and utility fronts close by default and slide within each recessed unit',()=>{
 const plan=hd8(),rooms=plan.best.services.rooms,root=new T.Group();
 try{
  assert.ok(rooms.some(q=>q.name==='laundry'));
  for(const room of rooms){
   const {name}=room;
   roomFixtures(root,plan,room);root.updateMatrixWorld(true);
   const handles=utilityHandles(root,name),doors=root.getObjectByName('Фасады · '+name);
   assert.ok(handles.length>=2&&handles.length%2===0);
   const mesh=doors.children[0],home=mesh.instanceMatrix.array.slice();
   const ray=([x,y,z])=>new T.Raycaster(new T.Vector3(x,y,z+.01),new T.Vector3(0,0,-1),0,.05);
   const visible=i=>ray(handles[i]).intersectObject(doors,true).length>0;
   for(const t of [0,.5,1,-1,0]){
    setUtilityDoors(root,name,t);
    if(!t){
     assert.deepEqual(mesh.instanceMatrix.array,home);
     assert.ok(visible(0)&&visible(1));
    }
    if(Math.abs(t)===1){
     assert.equal(visible(0),t<0);assert.equal(visible(1),t>0);
    }
   }
  }
 }finally{dispose(root)}
});
