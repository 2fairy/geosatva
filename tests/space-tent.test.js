import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {tentModel,setTentOpen,setTentCutaway} from '../src/space-tent.js';

const plan=spaceStudy(buildFrame(catalogDesign('hd6')),{cover:'canvas',purpose:'empty'});
const c=plan.canopy,mid=(c.lo+c.hi)/2;
function trace(root,x,y,inside=false){
 const ray=new T.Raycaster(new T.Vector3(x,y,inside?2:5),new T.Vector3(0,0,inside?1:-1),0,2.1);
 return ray.intersectObject(root,true).filter(hit=>hit.object.visible);
}
function surfaceCheck(mesh,edges){
 const {attributes:{position:p,normal,uv},index}=mesh.geometry;
 const vertex=i=>new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i);
 for(let i=0;i<p.count;i++){
  assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)+uv.getX(i)+uv.getY(i)));
  assert.ok(new T.Vector3().fromBufferAttribute(normal,i).lengthSq()>.8);
 }
 const key=p=>p.toArray().map(x=>Math.round(x*1e5)).join('/');
 for(let i=0;i<(index?.count??p.count);i+=3){
  const tri=[vertex(i),vertex(i+1),vertex(i+2)];
  const [a,b,d]=tri;
  const n=b.clone().sub(a).cross(d.clone().sub(a));
  assert.ok(n.dot(a.clone().sub(new T.Vector3(0,1.1,0)))>0,'outward winding at '+a.toArray());
  for(let j=0;j<3;j++){
   const k=[key(tri[j]),key(tri.at(j-1))].sort().join(';');
   edges.set(k,(edges.get(k)||0)+1);
  }
 }
}
test('stitched HD6 has no open edge above ground including the split portal lintel',()=>{
 const g=tentModel(plan),edges=new Map();
 for(const role of ['skin','flap'])surfaceCheck(g.children.find(o=>o.userData.tent===role),edges);
 for(const [key,n] of edges)if(n!==2){
  const atFloor=key.split(';').every(p=>Number(p.split('/')[1])===0);
  assert.ok(n===1&&atFloor,key+' has '+n+' adjacent faces');
 }
 const box=new T.Box3().setFromObject(g);
 assert.ok(box.min.y>=-1e-5&&box.min.y<=.001);
 assert.ok(g.getObjectByName('Рёбра и канты').children.some(m=>m.isInstancedMesh&&m.geometry.name.startsWith('Sculta')));
});
for(const cover of ['canvas','film'])test(cover+' flap rolls up from the bottom and clears the actual entrance',()=>{
 const g=tentModel({...plan,canopy:{...c,cover}});
 const skin=g.children.find(o=>o.userData.tent==='skin'),flap=g.children.find(o=>o.userData.tent==='flap');
 assert.equal(skin.material.transparent,cover==='film');
 assert.ok(cover==='film'?skin.material.clearcoat>0:skin.material.bumpMap?.isDataTexture);
 assert.ok(trace(g,mid,1)[0].object===flap);
 assert.ok(trace(g,mid,.71,true)[0].object===flap);
 const positions=flap.geometry.attributes.position,baseline=positions.array.slice(0,positions.count*3);
 for(const t of [.18,.403/c.top,.51,1.15105/c.top,.89,1,1.2,.51]){
  setTentOpen(g,t);g.updateMatrixWorld(true);
  if(t>=1)assert.equal(positions.count,0);
  else assert.ok(Math.abs(new T.Box3().setFromBufferAttribute(positions).min.y-t*c.top)<1e-6);
  for(const x of [mid,mid-.36,mid+.36]){
   assert.equal(trace(g,x,.17).length,0);
   if(t<.90)assert.ok(trace(g,x,1.94)[0].object===flap);
   if(t>=1)for(const y of [.5,1.3,1.83,1.95])assert.equal(trace(g,x,y,true).length,0);
  }
 }
 setTentOpen(g,0);setTentCutaway(g,true);
 assert.deepEqual(positions.array.slice(0,positions.count*3),baseline);
 assert.equal(skin.material.side,T.BackSide);
 assert.equal(trace(g,mid,1).length,0);
 assert.ok(trace(g,mid,1,true).length>0);
 setTentCutaway(g,false);
 assert.equal(skin.material.side,T.DoubleSide);
 assert.ok(trace(g,mid,1).length>0);
});
