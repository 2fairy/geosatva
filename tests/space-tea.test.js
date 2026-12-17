import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,spanAt} from '../src/space-contours.js';
import {mirror,overlaps} from '../src/space-zones.js';
import {teaPlan,spaceTea} from '../src/space-tea.js';

function check(plan){
 const q=teaPlan(plan),c=plan.best;
 assert.ok(q&&q.shape.length>5);
 assert.equal(area(q.shape),q.area);
 assert.equal(q.height,.90);
 assert.ok(!c.occupied.some(box=>overlaps(box,q.box)));
 const group=spaceTea(plan);
 group.updateMatrixWorld(true);
 const p=new T.Vector3(),m=new T.Matrix4(),eps=2e-6;
 let pieces=0;
 group.traverse(o=>{
  if(!o.isMesh)return;
  const a=o.geometry.attributes.position;
  assert.match(o.geometry.name,/Sculta/);
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   m.premultiply(o.matrixWorld);
   assert.ok(m.determinant()>0);
   pieces++;
   for(let j=0;j<a.count;j++){
    p.fromBufferAttribute(a,j).applyMatrix4(m);
    assert.ok(p.y>=-eps&&p.y<1.17);
    const span=spanAt(q.shape,1,Math.min(q.box[3],Math.max(q.box[2],p.z)));
    assert.ok(p.z>=q.box[2]-eps&&p.z<=q.box[3]+eps&&span&&p.x>=span[0]-eps&&p.x<=span[1]+eps);
   }
  }
 });
 assert.ok(pieces>25);
 const [l,r,,z]=c.tech,x=(l+r)/2;
 for(const y of [.529,1.41]){
  const eye=new T.Vector3(x,1.44,z+.78),target=new T.Vector3(x,y,z-.01);
  const hits=new T.Raycaster(eye,target.sub(eye).normalize()).intersectObject(group,true);
  assert.equal(hits.length,0);
 }
 const top=group.getObjectByName('Чайная столешница');
 assert.equal(q.boards.length,4);
 for(const {shape,lo,hi} of q.boards){
  const ring=plan.bands.profile.clear(lo,hi);
  for(const [x,z] of shape){
   const [l,r]=spanAt(ring,1,z);
   assert.ok(x>=l+.0049&&x<=r-.0049);
  }
 }
 const Z=(q.box[2]+q.box[3])/2,X=spanAt(q.shape,1,Z);
 const hit=new T.Raycaster(new T.Vector3((X[0]+X[1])/2,1.3,Z),new T.Vector3(0,-1,0)).intersectObject(top);
 assert.ok(Math.abs(hit[0].point.y-.90)<eps);
 return q;
}

test('HD6 seed 0 has a fitted tea counter outside the hatch and living zone',()=>{
 const p=spaceStudy(buildFrame(catalogDesign('hd6')),{seed:0},{x:-.2091984,z:3.45498,width:.926});
 const q=check(p);
 assert.ok(q.area>.24&&q.box[0]>=p.best.tech[1]+.019);
 assert.ok(q.box[3]<=p.best.loungeBox[2]-.034);
 const t=p.shell.triangles.find(t=>t.r>3&&t.a<-.47&&t.b>-.65&&t.p.some(v=>v[1]<.9));
 assert.ok(t);
 assert.equal(teaPlan({...p,glass:new Set([t.key])}),null);
});

function fixture(s){
 const clear=(lo,hi)=>[[-4,-3],[3.1,-3],[3.3+lo*.07,-.32],[3.22,.3],[3.02,3],[-4,3]].map(([x,z])=>[s*x,z]);
 const tech=mirror(s,[2.28,2.88,-1.4,-.8]);
 return {bands:{profile:{clear}},shell:{triangles:[]},settings:{style:'capsule'},width:.85,
  best:{tech,sign:-s,kitchen:mirror(s,[0,2.28,-1.4,-.8]),loungeBox:mirror(s,[.2,50,.06,2.3]),
   paths:[[[0,-.36],[1.82*s,-.36]]],occupied:[tech],cinema:{center:[s,1.2,-.78],eye:[s,1.15,2],width:1.75}}};
}

test('both hands respect the same projection, collision and clearance rules',()=>{
 assert.equal(check(fixture(-1)).area,check(fixture(1)).area);
 for(const s of [-1,1]){
  const p=fixture(s),c=p.best;
  const blocked=mirror(s,[2.89,3.2,-.75,-.66]);
  for(const delta of [{tech:null},{loungeBox:[-50,50,-.35,1]}, {occupied:[blocked]},
   {paths:[[[s*2.7,-.36],[s*2.7,.1]]]},{cinema:{center:[s*3,1,-.8],eye:[s*3,1,2],width:1.05}}]){
   assert.equal(teaPlan(p,{...c,...delta}),null);
  }
  assert.equal(spaceTea({...p,best:{}}).children.length,0);
 }
});

test('tea bay shortens at a loft pier on either side while keeping the full shelf and service clearances',()=>{
 for(const s of [-1,1]){
  const p=fixture(s),c=p.best;
  const post=mirror(s,[2.982,3.066,-.123,-.039]);
  c.loft={posts:[{box:post}]};
  c.occupied.push(post);
  const a=check(p);
  assert.ok(a.box[3]<=post[2]-.01999&&a.b-a.a>=.626);
  post[2]=-.202;
  assert.equal(teaPlan(p),null);
  const across=mirror(s,[.9,1,-.798,-.711]);
  c.occupied=[c.tech,across];c.loft.posts[0].box=across;
  assert.equal(teaPlan(p).b,teaPlan(fixture(s)).b);
 }
});
