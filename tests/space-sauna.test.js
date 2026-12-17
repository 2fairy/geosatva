import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/three-runtime.js';
import {rect} from '../src/space-footprint.js';
import {saunaGeometry,saunaTouch,saunaView} from '../src/space-sauna-plan.js';
import {saunaModule,setSaunaOpen} from '../src/space-sauna.js';

const s={...rect(-2.01,1.66,2.1,1.84,Math.PI/6),h:2.25};
const near=(a,b)=>Math.abs(a-b)<2e-6;
const ray=(root,p,dir,length)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...dir),0,length)
 .intersectObject(root,true)[0];

test('Sculta cabin stays inside the allocated volume in all door poses',t=>{
 const root=saunaModule(s),m=new T.Matrix4(),v=new T.Vector3();
 assert.equal(root.userData.open,1);
 assert.deepEqual(root.userData.view,saunaView(s));
 assert.deepEqual(root.position.toArray(),[0,0,0]);
 for(const opening of [0,.37,1]){
  setSaunaOpen(root,opening);root.updateMatrixWorld(true);
  const bounds=new T.Box3();
  let triangles=0,calls=0;
  root.traverse(o=>{
   if(!o.isMesh)return;
   const {position:p,normal:n}=o.geometry.attributes;
   assert.match(o.geometry.name,/^Sculta · /);
   assert.equal(n.count,p.count);
   calls++;
   for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
    if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
    m.premultiply(o.matrixWorld);
    assert.ok(m.determinant()>0);
    triangles+=p.count/3;
    for(let j=0;j<p.count;j++){
     assert.ok(near(v.fromBufferAttribute(n,j).length(),1),o.geometry.name+' normal');
     v.fromBufferAttribute(p,j).applyMatrix4(m);
     bounds.expandByPoint(v);
     if(opening===1&&v.y>.014&&v.y<2&&v.z>-.24)
      assert.ok(Math.abs(v.x)>.39999,o.geometry.name+' blocks entrance at '+v.toArray());
    }
   }
  });
  for(const [p,expected] of [[bounds.min,[-s.w/2,0,-s.d/2]],[bounds.max,[s.w/2,s.h,s.d/2]]])
   assert.ok(p.toArray().every((a,i)=>near(a,expected[i])),p.toArray().join(','));
  if(opening===1)t.diagnostic(calls+' meshes · '+triangles+' triangles including instances');
  assert.ok(calls<=22&&triangles<16000);
 }
});

test('two independently framed panes slide clear of the 800 mm entrance',()=>{
 const root=saunaModule(s);
 const through=(x,y)=>ray(root,[x,y,1.59],[0,0,-1],1.38);
 const room=(x,z)=>[s.x+s.u*x+s.v*z,s.z-s.v*x+s.u*z];
 for(const amount of [0,.5,1,0,1]){
  setSaunaOpen(root,amount);root.updateMatrixWorld(true);
  const {handles}=saunaGeometry(s,amount);
  for(const side of [-1,1]){
   for(const x of [.09,.28,.395])for(const y of [.58,1.2,1.89]){
    const hit=through(side*x,y);
    assert.equal(!!hit,x>amount*.4);
    if(hit&&x!==.395)assert.equal(hit.object.name,'Тонированное стекло');
    assert.equal(!!hit,saunaTouch(s,...room(side*x,.865),.001,amount));
   }
   const [u,v]=handles[side<0?0:1];
   const at=through((u-s.x)*s.u-(v-s.z)*s.v,1.02);
   assert.ok(at&&near(at.point.z,.911));
  }
 }
});

test('interior surfaces, bevels and closed ceiling match the section',()=>{
 const root=saunaModule(s),seats=root.getObjectByName('Полки со скошенными торцами');
 const down=(node,x,z,y=1.7)=>ray(node,[x,y,z],[0,-1,0],4);
 assert.ok(near(down(seats,.35,-.54).point.y,.848));
 assert.ok(near(down(seats,-.57,.216).point.y,.43));
 assert.ok(!down(seats,.935,-.325));
 assert.ok(near(down(root,0,.1,3).point.y,s.h));
 assert.ok(near(down(root,0,.887).point.y,.012));
 const {eye,target}=saunaView(s);
 root.position.set(s.x,0,s.z);root.rotation.y=Math.PI/6;root.updateMatrixWorld(true);
 const direction=new T.Vector3(...target).sub(new T.Vector3(...eye)).normalize();
 const hit=ray(root,eye,direction.toArray(),2);
 assert.ok(hit&&hit.distance>1&&hit.distance<1.6);
 const camera=new T.PerspectiveCamera(saunaView(s).fov,4/3,.03,10);
 camera.position.fromArray(eye);camera.lookAt(...target);camera.updateMatrixWorld(true);
 for(const point of [[.35,.848,-.54],[-.57,.43,.216],[.72,.688,.41]]){
  const p=new T.Vector3(...point).applyMatrix4(root.matrixWorld).project(camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,point.join(','));
 }
});
