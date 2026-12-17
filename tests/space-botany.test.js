import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {botanyModule} from '../src/space-botany.js';

const limits={station:[[1.14,.82,1.65],[1.60,1.12,2.37]],wall:[[1,.46,1.25],[1.65,.68,1.94]]};
function inspect(kind,[w,d,h],seed,index){
 const root=botanyModule({kind,w,d,h,seed,index,purpose:'garden'});
 const hash=createHash('sha256'),matrix=new T.Matrix4(),point=new T.Vector3(),box=new T.Box3();
 const materials=new Set(),roles=new Set();
 let count=0,calls=0,leaves=0;
 root.updateMatrixWorld(true);
 try{
  assert.ok(root.isGroup);
  assert.deepEqual(root.position.toArray(),[0,0,0]);
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.ok(o.isInstancedMesh&&o.count>0);
   assert.match(o.geometry.name,/^Sculta/);
   const g=o.geometry,v=g.attributes.position;
   calls++;count+=o.count*(g.index?.count??v.count)/3;
   roles.add(o.userData.role);
   if(o.userData.role==='foliage'){
    assert.ok(o.userData.skipDensity);
    leaves+=o.count;
   }
   hash.update(g.name);
   for(const a of [v,o.instanceMatrix,o.instanceColor]){
    assert.ok(a?.array.every(Number.isFinite));
    hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
   }
   const color=new T.Color();
   for(let i=0;i<o.count;i++){
    o.getColorAt(i,color);materials.add(color.getHex());
    o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);
    assert.ok(matrix.determinant()>0);
    for(let j=0;j<v.count;j++)box.expandByPoint(point.fromBufferAttribute(v,j).applyMatrix4(matrix));
   }
  });
  const allowed=new T.Box3(new T.Vector3(-w/2,0,-d/2),new T.Vector3(w/2,h,d/2)).expandByScalar(1e-6);
  assert.ok(allowed.containsBox(box),JSON.stringify({kind,w,d,h,box}));
  assert.ok(Math.abs(box.min.y)<1e-6&&box.max.y>=h*.76);
  assert.ok(box.min.x<-w*.38&&box.max.x>w*.38&&box.min.z<-d*.36&&box.max.z>d*.36);
  assert.ok(materials.size>=12);
  assert.ok(roles.has('frame')&&roles.has('foliage')&&roles.has('stems'));
  assert.ok(leaves>=70,'Sparse '+root.userData.variant+' '+leaves);
  assert.ok(count<=12000,'Triangle count '+root.userData.variant+' '+count);
  assert.equal(count,root.userData.triangles);
  assert.ok(calls<=12,'Draw count '+calls);
  return {variant:root.userData.variant,hash:hash.digest('hex')};
 }finally{
  root.traverse(o=>{if(o.isMesh){o.dispose();o.geometry.dispose();o.material.dispose()}});
 }
}
for(const [kind,dims] of Object.entries(limits)){
 test(kind+' plantings fit the smallest and largest reservation, including all leaves',()=>{
  const names=new Set();
  for(const size of dims)for(let k=0;k<3;k++)names.add(inspect(kind,size,0,k).variant);
  assert.ok(names.size>=3);
 });
 test(kind+' geometry and colours repeat with a saved seed and vary across modules',()=>{
  const size=dims[0].map((x,i)=>(x+dims[1][i])/2);
  const a=inspect(kind,size,2047,1);
  assert.deepEqual(a,inspect(kind,size,2047,1));
  assert.notEqual(a.hash,inspect(kind,size,2047,4).hash);
  assert.notEqual(a.hash,inspect(kind,size,2050,1).hash);
 });
}
