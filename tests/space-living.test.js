import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {spaceLiving} from '../src/space-living.js';
import {mirror,overlaps} from '../src/space-zones.js';

const model=buildFrame(catalogDesign('hd6'));
const layout=seed=>spacePlan(model,{seed},{x:-.209,z:3.455,width:.926});
function bounds(root){
 const groups=new Map(),instance=new T.Matrix4(),point=new T.Vector3();
 root.updateMatrixWorld(true);
 root.traverse(m=>{
  if(!m.isMesh)return;
  const attr=m.geometry.attributes.position;
  const box=groups.get(m.name)??new T.Box3();
  for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
   if(m.isInstancedMesh)m.getMatrixAt(i,instance);else instance.identity();
   instance.premultiply(m.matrixWorld);
   for(let j=0;j<attr.count;j++)box.expandByPoint(point.fromBufferAttribute(attr,j).applyMatrix4(instance));
  }
  groups.set(m.name,box);
 });
 return groups;
}
const rect=({min,max})=>[min.x,max.x,min.z,max.z];
function inside([l,r,a,b],box){
 const [x,y,z,t]=rect(box),eps=2e-6;
 assert.ok(x>=l-eps&&y<=r+eps&&z>=a-eps&&t<=b+eps,JSON.stringify({box,in:[l,r,a,b]}));
}
function checkTable(group){
 const slab=group.getObjectByName('Чайный стол'),top=slab.geometry;
 assert.match(top.name,/шестигранная/);
 const p=top.attributes.position,n=top.attributes.normal;
 const edges=new Map(),vertices=new Set();
 for(let i=0;i<top.index.count;i+=3){
  const ids=[i,i+1,i+2].map(j=>top.index.getX(j));
  const tri=new T.Triangle(...ids.map(j=>new T.Vector3().fromBufferAttribute(p,j)));
  assert.ok(tri.getArea()>1e-10);
  const face=tri.getNormal(new T.Vector3());
  for(const [k,id] of ids.entries()){
   assert.ok(face.dot(new T.Vector3().fromBufferAttribute(n,id))>0);
   const next=ids[(k+1)%3],edge=[id,next].sort((a,b)=>a-b).join('/');
   edges.set(edge,(edges.get(edge)??0)+1);
   if(p.getY(id)>.01699&&Math.hypot(p.getX(id),p.getZ(id))>.01)vertices.add(id);
  }
 }
 assert.ok([...edges.values()].every(count=>count===2));
 const rim=[...vertices].sort((a,b)=>a-b).map(j=>new T.Vector3().fromBufferAttribute(p,j));
 // Six useful straight edges joined by short, smoothly rounded corners.
 assert.equal(rim.filter((v,i)=>v.distanceTo(rim.at(i-1))>.04).length,6);
 assert.ok(rim.length>6);
 const inv=slab.matrixWorld.clone().invert(),m=new T.Matrix4(),v=new T.Vector3();
 for(const item of group.getObjectsByProperty('name','Чайный стол')){
  if(!item.isInstancedMesh)continue;
  const pts=item.geometry.attributes.position;
  for(let i=0;i<item.count;i++){
   item.getMatrixAt(i,m);m.premultiply(item.matrixWorld).premultiply(inv);
   for(let j=0;j<pts.count;j++){
    v.fromBufferAttribute(pts,j).applyMatrix4(m);
    if(v.y<.01699)continue;
    for(let k=0;k<rim.length;k++){
     const a=rim.at(k-1),b=rim[k];
     assert.ok((b.x-a.x)*(v.z-a.z)-(b.z-a.z)*(v.x-a.x)>-1e-8,'serving pieces stay on top');
    }
   }
  }
 }
}
for(const seed of [0,1,5,1098])test('living room fits its reserved bay, seed '+seed,()=>{
 const plan=layout(seed),c=plan.best,group=spaceLiving(plan),parts=bounds(group);
 assert.ok(group.userData.lamp.every(Number.isFinite));
 assert.ok(parts.has('Диван')&&parts.has('Плед')&&parts.has('Ковёр'));
 for(const [name,box] of parts){
  assert.ok(box.min.y>=-1e-6&&box.max.y<=1.55+1e-6,name);
  inside(c.loungeBox,box);
  for(const path of c.paths)for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],d=plan.width/2;
   assert.ok(!overlaps(rect(box),[Math.min(x,u)-d,Math.max(x,u)+d,Math.min(z,v)-d,Math.max(z,v)+d]),name);
  }
 }
 if(c.coffeeBox){
  inside(c.coffeeBox,parts.get('Чайный стол'));
  checkTable(group);
  const line=mirror(c.livingSide,c.seatBox)[0];
  assert.ok(line-mirror(c.livingSide,rect(parts.get('Чайный стол')))[1]>=.389);
 }
 inside(c.seatBox,parts.get('Диван'));
 const [x,y,z]=group.userData.lamp;
 assert.ok(plan.shell.ceiling([x,x,z,z])>=y);
});
test('a glazed bay keeps the view and a compact bay omits the table',()=>{
 const plan=layout(0);
 const opaque=spaceLiving({...plan,glass:new Set()});
 const facets=opaque.getObjectsByProperty('name','Торцевое панно')
  .find(m=>m.geometry.name==='Sculta · floret');
 assert.ok(facets?.isInstancedMesh&&facets.count>20);
 assert.ok(opaque.getObjectByName('Зеркальная вставка'));
 const c=plan.best,s=c.livingSide,[line,,a]=mirror(s,c.seatBox);
 const compact=mirror(s,[line-.74,line-.39,a+.025,a+.475]);
 checkTable(spaceLiving({...plan,best:{...c,coffeeBox:compact}}));
 const glass=new Set(plan.shell.triangles.map(t=>t.key));
 const parts=bounds(spaceLiving({...plan,glass,best:{...plan.best,coffeeBox:null}}));
 assert.ok(!parts.has('Торцевое панно')&&!parts.has('Чайный стол'));
 assert.ok(!parts.has('Зеркальная вставка'));
 const sill=parts.get('Обвязка по граням');
 assert.ok(sill&&parts.has('Диван'));
 inside(c.seatBox,sill);
 assert.ok(Math.abs(sill.max.y-.45)<1e-5,'low window sill');
});
