import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {spaceWardrobe,openWardrobe,wardrobeShelves} from '../src/space-wardrobe.js';

function bounds(root){
 const box=new T.Box3(),m=new T.Matrix4(),item=new T.Box3();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   box.union(item.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld)));
  }
 });
 return box;
}

for(const [nx,nz,w] of [[0,1,1.4],[0,-1,1.99],[1,0,2.1],[-1,0,2.6],[0,1,3.8]]){
 test('flush sliding wardrobe, facing '+[nx,nz]+', width '+w,()=>{
  const width=nx?.655:w,depth=nz?.655:w,l=1.27,r=l+width,a=-2.84,b=a+depth,h=2.01;
  const volume=new T.Box3(new T.Vector3(l,0,a),new T.Vector3(r,h,b)).expandByScalar(1e-6);
  const group=spaceWardrobe({best:{wardrobe:{box:[l,r,a,b],face:[nx,nz],height:h}}});
  const doors=group.children.filter(o=>o.userData.slide);
  assert.ok(doors.length>=2&&doors.length%2===0);
  assert.ok(volume.containsPoint(new T.Vector3(...group.userData.lamp)));
  assert.equal(group.userData.amount,0);
  const start=doors.map(o=>o.position.clone());
  assert.ok(start.every(p=>p.z===start[0].z));
  const normal=new T.Vector3(nx,0,nz);
  const wall=(l+r)*nx/2+(a+b)*nz/2+.655/2;
  for(const door of doors){
   const face=new T.Vector3();
   bounds(door).getCenter(face);
   assert.ok(Math.abs(face.dot(normal)-wall)<.02);
   assert.ok(door.children.every(m=>m.userData.skipDensity));
  }
  for(const amount of [0,.08,.23,.5,.92,1,-1,-.28,-.04,0]){
   openWardrobe(group,amount);
   assert.equal(group.userData.amount,amount);
   const full=bounds(group);
   assert.ok(!full.isEmpty()&&volume.containsBox(full),JSON.stringify({full,volume,amount}));
   for(let i=0;i<doors.length;i+=2){
    const left=doors[i],right=doors[i+1];
    assert.ok(!bounds(left).intersectsBox(bounds(right)));
    if(Math.abs(amount)===1){
     assert.ok(Math.abs(left.position.x-right.position.x)<1e-6);
     assert.ok((left.position.z-right.position.z)*amount<0);
    }
    if(!amount)assert.ok(left.position.equals(start[i])&&right.position.equals(start[i+1]));
   }
  }
  openWardrobe(group,2);
  assert.equal(group.userData.amount,1);
  openWardrobe(group);
  assert.equal(group.userData.amount,0);
 });
}
test('no wardrobe geometry or light when no bay fits',()=>{
 const group=spaceWardrobe({best:{wardrobe:null}});
 openWardrobe(group,1);
 assert.ok(group.isGroup&&!group.children.length&&!group.userData.lamp);
});

for(const w of [.76,.797,1.595,2.08,2.3])test('a concealed ash run and a working tray, width '+w,()=>{
 const section={box:[-w/2,w/2,0,.655],face:[0,1],height:2.01};
 const group=spaceWardrobe({settings:{style:'capsule'},best:{wardrobe:{sections:[section]}}});
 const run=group.children[0],tray=run.getObjectByName('Лоток для белья');
 const doors=run.children.filter(o=>o.userData.slide);
 const arch=run.getObjectByName('Рама шкафа');
 assert.ok(arch&&tray);
 assert.ok(!run.getObjectByName('Паз')&&!run.getObjectByName('Язычок'));
 assert.ok(doors.length>=2);
 const home=bounds(tray),front=bounds(arch).min.z;
 const {clear,travel}=group.userData.tray;
 assert.ok(home.max.z<.58&&home.min.z>.01);
 assert.ok(home.min.y>.735&&home.max.y<1.004);
 assert.ok(Math.abs(travel+home.max.z-.885)<1e-5);
 assert.ok(clear[0]>=-w/2+.068&&clear[1]<=w/2-.068);
 for(const [slide,amount] of [[0,1],[1,1],[-.9,1],[-.98,.4],[-1,0],[-1,.5],[-1,1],[0,0]]){
  openWardrobe(group,slide,amount);
  const active=bounds(tray);
  for(const [i,door] of doors.entries()){
   const face=bounds(door);
   assert.ok(face.max.z<front);
   assert.ok(!active.intersectsBox(face));
   if(!(i%2))assert.ok(!face.intersectsBox(bounds(doors[i+1])));
  }
  if(slide>=-.9||!amount)assert.ok(active.equals(home));
  if(slide===-1){
   assert.ok(Math.abs(active.max.z-(home.max.z+amount*travel))<1e-5);
   assert.ok(active.min.x>=clear[0]-1e-5&&active.max.x<=clear[1]+1e-5);
  }
 }
});

test('open-back shelves end on the same datum as the scribed returns',()=>{
 for(const w of [.76,1.595,2.4]){
  const section={box:[-w/2,w/2,0,.655],face:[0,1],height:2.01};
  const run=openBack=>spaceWardrobe({settings:{style:'capsule'},best:{wardrobe:{...section,openBack}}});
  const open=run(true),closed=run(false);
  const depth=(unit,x,y)=>{
   const ray=new T.Raycaster(new T.Vector3(x,y,-.15),new T.Vector3(0,0,1));
   return ray.intersectObject(unit)[0].point.z;
  };
  const bays=wardrobeShelves(section);
  assert.ok(Math.abs(bays[0].x-bays[0].w/2+w/2-.032)<1e-6);
  for(const [i,{x,w,ys,clothes}] of bays.entries()){
   if(i)assert.ok(Math.abs(x-w/2-bays[i-1].x-bays[i-1].w/2-.022)<1e-6);
   assert.deepEqual(ys,clothes?[.328,1.676]:[.328,.724,1.015,1.326,1.676]);
   assert.ok(depth(open,x,1.757)>.045);
   assert.ok(Math.abs(depth(closed,x,1.757))<1e-6);
   for(const y of [.061,...ys,1.99,2.005]){
    for(const dx of [-w*.42,w*.42])assert.ok(Math.abs(depth(open,x+dx,y))<1e-6);
   }
  }
 }
});

test('one visible tray deploys clear of the second wing at an angled wall joint',()=>{
 const pair=[-.76,0].map(x=>({box:[x,x+.76,0,.655],face:[0,1],height:2.01,openBack:true}));
 const group=spaceWardrobe({settings:{style:'capsule'},best:{wardrobe:{sections:pair}}});
 const [left,right]=group.children;
 const tray=left.getObjectByName('Лоток для белья');
 assert.equal(group.getObjectsByProperty('name','Лоток для белья').length,1);
 const x=left.position.x+group.userData.tray.x;
 const eye=new T.Vector3(x,1.31,1.265);
 function hit(object){
  const ray=new T.Raycaster(eye,new T.Vector3(x,.816,.807).sub(eye).normalize());
  return ray.intersectObject(object)[0]?.object;
 }
 assert.ok(hit(group).parent.userData.slide);
 for(const degrees of [0,15,30,45,60]){
  const angle=degrees*Math.PI/180;
  right.rotation.y=-angle;
  right.position.set(.38*Math.cos(angle)+.655*Math.sin(angle),0,
   .655+.38*Math.sin(angle)-.655*Math.cos(angle));
  openWardrobe(group,-1,1);
  assert.ok(!bounds(tray).intersectsBox(bounds(right)));
  assert.ok(hit(group)===hit(tray)&&hit(tray));
 }
});
