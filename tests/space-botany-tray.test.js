import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {hangingGardenTray,climbingGardenVine} from '../src/space-botany.js';

const samples=[[.55,.31,.57],[.55,.43,.76],[1.08,.366,.665],[1.65,.31,.57],[1.65,.43,.76]];
function inspect([w,d,h],seed,index){
 const root=hangingGardenTray({w,d,h,seed,index});
 const limits=new T.Box3(new T.Vector3(-w/2,0,-d/2),new T.Vector3(w/2,h,d/2)).expandByScalar(1e-6);
 const bounds=new T.Box3(),part=new T.Box3(),m=new T.Matrix4(),hash=createHash('sha256');
 let calls=0,triangles=0,leafCount=0,low=0;
 try{
  for(const node of root.children){
   assert.ok(node.isInstancedMesh);
   const g=node.geometry;
   assert.match(g.name,/^Sculta/);
   triangles+=(g.index?.count??g.attributes.position.count)/3*node.count;
   calls++;
   for(const a of [g.attributes.position,node.instanceMatrix,node.instanceColor]){
    assert.ok(a.array.every(Number.isFinite));
    hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
   }
   for(let i=0;i<node.count;i++){
    node.getMatrixAt(i,m);
    assert.ok(m.determinant()>0);
    part.copy(g.boundingBox).applyMatrix4(m);
    assert.ok(limits.containsBox(part),JSON.stringify({seed,index,w,d,h,part,key:g.name}));
    bounds.union(part);
    if(node.userData.role==='foliage'){
     leafCount++;
     if(part.max.y<.19)low++;
    }
   }
  }
  assert.ok(calls<=10&&triangles<=10000,JSON.stringify({calls,triangles,w,seed,index}));
  assert.equal(triangles,root.userData.triangles);
  assert.ok(bounds.min.y<.008&&bounds.max.y>h*.83,JSON.stringify({w,d,h,seed,index,bounds}));
  assert.ok(leafCount>=80&&low>=20,JSON.stringify({w,seed,index,leafCount,low}));
  const body=root.children.find(o=>o.userData.role==='cassette');
  const box=new T.Box3().setFromObject(body),v=new T.Vector3();
  box.getSize(v);
  assert.ok(Math.abs(v.x-(w-.04))<1e-6&&Math.abs(v.z-(d-.04))<1e-6);
  assert.ok(Math.abs(box.min.y-.19)<1e-6&&Math.abs(box.max.y-.33)<1e-6);
  const ray=(p,dir)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...dir)).intersectObject(body)[0]?.point;
  for(const s of [-1,1])for(const side of [-1,1]){
   const hit=ray([s*(w/2-.078),.29,side*d],[0,0,-side]);
   assert.ok(hit&&Math.abs(hit.z-side*(d/2-.026))<1e-6);
  }
  for(const x of [-.32*w,0,.32*w]){
   const p=ray([x,0,0],[0,1,0]);
   assert.ok(p&&p.y>=.18999&&p.y<=.202);
  }
  const earth=root.children.find(o=>o.userData.role==='substrate');
  const hit=new T.Raycaster(new T.Vector3(0,1,0),new T.Vector3(0,-1,0)).intersectObject(earth)[0];
  assert.ok(hit.point.y>.30&&hit.point.y<.33);
  return {variant:root.userData.variant,hash:hash.digest('hex')};
 }finally{
  for(const node of root.children){node.dispose();node.material.dispose();node.geometry.dispose()}
 }
}

test('hanging trays have real bottoms, matching contact faces, soil and trailing plants',()=>{
 for(const size of samples)for(let i=0;i<6;i++)inspect(size,i,Math.floor(i/3));
});
test('a saved tray repeats exactly while other seeds and neighbouring spans change',()=>{
 const size=samples[2],a=inspect(size,0,0);
 assert.deepEqual(inspect(size,0,0),a);
 assert.notEqual(a.hash,inspect(size,3,0).hash);
 assert.notEqual(a.hash,inspect(size,0,3).hash);
 assert.equal(new Set([0,1,2].map(i=>inspect(size,0,i).variant)).size,3);
});

test('climbing plants leave the shoe, bolts, uprights and top bracket clear',()=>{
 const variants=new Set();
 for(const h of [3.015,3.215,3.48])for(let index=0;index<6;index++){
  const root=climbingGardenVine({h,index,seed:18});
  variants.add(root.userData.variant);
  const m=new T.Matrix4(),p=new T.Vector3(),box=new T.Box3();
  let triangles=0;
  for(const node of root.children){
   assert.ok(node.isInstancedMesh);
   const g=node.geometry,points=g.attributes.position;
   triangles+=node.count*(g.index?.count??points.count)/3;
   for(let i=0;i<node.count;i++){
    node.getMatrixAt(i,m);
    assert.ok(m.determinant()>0);
    for(let j=0;j<points.count;j++){
     p.fromBufferAttribute(points,j).applyMatrix4(m);box.expandByPoint(p);
     const r=Math.hypot(p.x,p.z);
     const reserved=p.y<.03?.093:p.y<.049?.08:p.y<.131?.068:.064;
     assert.ok(r>=reserved-1e-6,JSON.stringify({index,p,r,reserved,mesh:g.name}));
    }
   }
  }
  assert.ok(box.min.y>=-1e-6&&box.min.y<=.001&&box.max.y>h*.87&&box.max.y<=h-.025);
  assert.ok(Math.max(-box.min.x,box.max.x,-box.min.z,box.max.z)<=.102001);
  assert.equal(root.userData.triangles,triangles);
  assert.ok(root.children.length<=5&&triangles<=5000,JSON.stringify({index,triangles}));
  for(const o of root.children){o.dispose();o.geometry.dispose();o.material.dispose()}
 }
 assert.ok(variants.size>1);
});
