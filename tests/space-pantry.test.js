import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spacePlan} from '../src/space-plan.js';
import {spaceHeating} from '../src/space-heating.js';
import {spacePantry,openPantry} from '../src/space-pantry.js';
import {mirror} from '../src/space-zones.js';

const eps=2e-6;
function bounds(root,check){
 const matrix=new T.Matrix4(),v=new T.Vector3();
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(!o.isMesh)return;
  const p=o.geometry.getAttribute('position');
  assert.ok(p.count);
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
   matrix.premultiply(o.matrixWorld);
   assert.ok(matrix.determinant()>0);
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(matrix);
    check(v.x,v.y,v.z);
   }
  }
 });
}
function ray(group,x,y,z){
 return new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,-1)).intersectObject(group,true)[0];
}
test('no service cupboard without a technical bay',()=>{
 const g=spacePantry({best:{}});
 openPantry(g,1);
 assert.equal(g.children.length,0);
});
for(const sign of [-1,1])test('recessed service shutters stay within the bay, sign '+sign,()=>{
 const tech=mirror(sign,[-2.8,-2.2,-1.4,-.8]);
 const plan={best:{tech,sign,z:-1.4,boiler:{box:[...tech.slice(0,3),-1.06],face:[0,1]}}};
 const g=spacePantry(plan),heating=spaceHeating(plan);
 const x=sign*-2.5;
 const [l,r,a,b]=tech;
 assert.ok(ray(heating,x,1.54,0));
 for(const amount of [0,.28,.74,1,0]){
  openPantry(g,amount);
  bounds(g,(u,y,z)=>{
   assert.ok(u>=l-eps&&u<=r+eps&&z>=a-eps&&z<=b+eps&&y>=-eps&&y<=2.10+eps);
   assert.ok(Math.abs(u-x)>.215-eps||z>=a+.34-eps||y<1||y>1.775);
  });
  for(const dx of [-.18,0,.18]){
   for(const y of [.48,1.12,1.54,1.72]){
    if(amount===1)assert.equal(ray(g,x+dx,y,0),undefined);
    if(amount===0)assert.ok(ray(g,x+dx,y,0).point.z>b-.05);
   }
  }
  assert.ok(ray(g,x,.17,0));
 }
});

test('shelves follow the changing HD6 facets and leave a glazed bay clear',()=>{
 const model=buildFrame(catalogDesign('hd6'));
 const p=spacePlan(model,{seed:0},{x:-.209198373933257,z:3.454984288639912,width:.926});
 const c=p.best,[l,,a,b]=mirror(c.sign,c.tech);
 const group=spacePantry({...p,glass:new Set()});
 const shelves=group.getObjectByName('Полки по граням');
 assert.ok(shelves);
 const data=group.userData.shelves;
 assert.ok(data.length>=4);
 assert.ok(new Set(data.map(({area})=>area.toFixed(3))).size>=3);
 assert.ok(data.some(({shape})=>shape.length>=5));
 bounds(shelves,(x,y,z)=>{
  assert.ok(c.sign*x<=l+eps&&z>=a-eps&&z<=b+eps&&y>=-eps&&y<=2.1+eps);
 });
 const center=(c.tech[0]+c.tech[1])/2;
 for(const x of [-.9,0,.9])for(const y of [1.08,1.68,1.90])for(const z of [.61,.91,2.1]){
  const eye=new T.Vector3(center+x,y,a+z);
  const target=new T.Vector3(center,1.54,a+.26);
  const ray=new T.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target));
  assert.ok(ray.intersectObject(group,true).length,'line of sight through service shutter');
 }
 // Keep the HD6 surface but assign just its upper facets to glazing.
 const triangles=p.shell.triangles.map(t=>({...t,key:t.p.every(q=>q[1]>.8)?'window':'wood'}));
 const partial=spacePantry({...p,shell:{...p.shell,triangles},glass:new Set(['window'])});
 assert.ok(partial.userData.shelves.length>0&&partial.userData.shelves.length<data.length);
 const glass=new Set(p.shell.triangles.map(t=>t.key));
 const glazed=spacePantry({...p,glass});
 assert.equal(glazed.userData.shelves.length,0);
});
