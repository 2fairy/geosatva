import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {wallStorage} from '../src/space-wall.js';
import {openWardrobe} from '../src/space-wardrobe.js';
import {cabinetPoint} from '../src/space-modules.js';
import {soffit} from '../src/space-zones.js';
import {section} from '../src/room-envelope.js';
import {pointInside} from '../src/space-contours.js';

const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
const plan=spaceStudy(buildFrame(catalogDesign('hd6')),{seed:0,style:'capsule',storageMode:'full'},entry);
const {height:h,pose,length:w}=plan.best.wardrobe;
const point=(x,y,z)=>new T.Vector3(x,y,z);
const down=point(0,-1,0);
const world=(x,y,z)=>{const [u,v]=cabinetPoint(pose,x,z);return point(u,y,v)};
function height(x,z){
 const [u,v]=cabinetPoint(pose,x,z);
 return plan.shell.ceiling([u,u,v,v]);
}
// A belly can project beyond the floor. In that case ceiling() reports
// zero even for an interior point. Use the actual horizontal fan slice.
function withinSlice({x,y,z}){
 const ring=section(plan.shell.triangles,1,y).map(([u,,v])=>[u,v]);
 ring.sort(([u,v],[a,b])=>Math.atan2(v,u)-Math.atan2(b,a));
 return pointInside(ring,x,z);
}
function dispose(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
function hit(group,x,y,z,dir){
 return new T.Raycaster(world(x,y,z),dir).intersectObject(group)[0];
}
test('HD6 head meets the triangle fan at the fascia and both returns, including between creases',()=>{
 const group=wallStorage(plan);
 try{
  const check=(x,z)=>{
   const y=height(x,z),top=hit(group,x,y+1,z,down);
   assert.ok(top&&Math.abs(top.point.y-y)<5e-6,`head gap ${y-top?.point.y} at ${x},${z}`);
  };
  for(let i=0;i<21;i++)check((i/20-.5)*(w-.052),.649);
  for(const s of [-1,1])for(const z of [.02,.12,.24,.397,.56])check(s*(w/2-.009),z);
  const head=group.getObjectByName('Антресоль шкафа');
  assert.ok(head);
  const inv=group.matrixWorld.clone().invert();
  const linings=plan.shell.triangles.map(tr=>new T.Triangle(...tr.p.map(q=>new T.Vector3(...q))));
  const nearest=new T.Vector3(),v=new T.Vector3();
  for(const t of [0,.5,1]){
   openWardrobe(group,-1,1,t);
   head.traverse(o=>{
    if(!o.isMesh||t&&!o.parent.userData.headLift)return;
    const m=new T.Matrix4(),p=o.geometry.attributes.position;
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
     if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
     m.premultiply(o.matrixWorld).premultiply(inv);
     for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j).applyMatrix4(m);
      assert.ok(Math.abs(v.x)<=w/2+1e-5&&v.z<=.65501&&v.y>=h-1e-5,o.parent.name);
      if(o.parent.userData.headLift)assert.ok(v.z<.638-.001,'pull must clear the valance');
      if(o.isInstancedMesh)continue;
      const {x,y,z}=v;
      const roof=height(x,z);
      if(y>roof+1e-5){
       const q=world(x,y,z);
       assert.ok(linings.some(t=>t.closestPointToPoint(q,nearest).distanceToSquared(q)<1e-10)||
        (roof===0&&withinSlice(q)),o.name);
      }
     }
    }
   });
  }
 }finally{dispose(group)}
});
test('both backs meet the lid and retain 6 mm depth up to the valance bevel',()=>{
 const group=wallStorage(plan);
 try{
  const front=point(0,0,1).transformDirection(group.matrixWorld),back=front.clone().negate();
  const upper=group.getObjectByName('Спинка антресоли'),lower=group.getObjectByName('Спинка шкафа по скату');
  const lid=group.getObjectByName('Крышка по скату');
  const surface=(mesh,x,y)=>hit(mesh,x,y,-1,front).point;
  const inner=(mesh,x,y)=>hit(mesh,x,y,1,back).point;
  for(const x of [-.61,-.13,.14,.443735,.68]){
   const joint=inner(lower,x,h-.000001);
   assert.ok(joint.distanceTo(surface(lid,x,h-.000001))<5e-6);
   assert.ok(joint.distanceTo(inner(upper,x,h+.000001))<5e-6);
  }
  for(const [x,y] of [[0,2.95],[.25,3.10],[-.4,3.04]]){
   const depth=surface(upper,x,y).distanceTo(inner(upper,x,y));
   assert.ok(Math.abs(depth-.006)<5e-6,`back depth ${depth} at ${x},${y}`);
  }
 }finally{dispose(group)}
});
test('a glazed upper panel retains its opening and the hood drains towards the room',()=>{
 // This HD6 hexagon crosses the front of the cabinet at 3.055 m.
 const glass=new Set(['1/0/7']);
 assert.ok(plan.shell.triangles.some(t=>glass.has(t.key)));
 const group=wallStorage({...plan,glass});
 try{
  const head=group.getObjectByName('Антресоль шкафа');
  assert.ok(head.getObjectByName('Скат под окном'));
  const rear=hit(group,0,4,.34,down),front=hit(group,0,4,.64,down);
  assert.ok(rear.point.y>front.point.y+.1);
  assert.ok(new T.Box3().setFromObject(head,true).max.y<3.055-.02);
  assert.ok(group.userData.overhead.height<.5);
 }finally{dispose(group)}
});
test('independent overhead motion reveals the actual bins and leaves the lower drawer alone',()=>{
 const group=wallStorage(plan);
 try{
  const data=group.userData.overhead;
  assert.ok(data?.litres>0&&data.bays>=2);
  for(const key of ['point','eye','target'])assert.ok(data[key].every(Number.isFinite));
  const ray=new T.Raycaster(new T.Vector3(...data.eye),new T.Vector3(...data.target).sub(new T.Vector3(...data.eye)).normalize());
  const first=()=>ray.intersectObject(group)[0]?.object.parent.name;
  const tray=group.getObjectByName('Лоток для белья');
  openWardrobe(group,-1,1,false);
  const home=tray.matrixWorld.clone();
  assert.match(first(),/Фасад антресоли/);
  for(const f of [.15,.54,.88,1,true]){
   openWardrobe(group,-1,1,f);
   assert.equal(group.userData.overheadAmount,Number(f));
   assert.ok(tray.matrixWorld.equals(home));
  }
  assert.equal(first(),'Хранение на антресоли');
  openWardrobe(group,0,0);
  assert.equal(group.userData.overheadAmount,0);
  assert.match(first(),/Фасад антресоли/);
 }finally{dispose(group)}
});
test('a loft directly overhead terminates the wardrobe at the actual soffit',()=>{
 const group=wallStorage({...plan,best:{...plan.best,upper:true,deckBox:[-20,20,-20,20]}});
 try{
  assert.ok(!group.userData.overhead);
  for(const x of [-.38,0,.38]){
   const top=hit(group,x,4,.65,down);
   assert.ok(Math.abs(top.point.y-soffit)<1e-5);
  }
 }finally{dispose(group)}
});
test('a partial loft leaves no horizontal ledge beyond its exposed side',()=>{
 const group=wallStorage({...plan,best:{...plan.best,upper:true,deckBox:[-20,20,-20,1.53]}});
 try{
  const cap=x=>hit(group,x,4,.65,down).point.y;
  assert.ok(Math.abs(cap(.6)-soffit)<1e-5);
  assert.ok(cap(-.6)<cap(-.3)&&cap(-.3)<soffit&&cap(-.6)>h);
 }finally{dispose(group)}
});
