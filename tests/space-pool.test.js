import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {projectExample,useSettings} from '../src/space-use.js';
import {buildFrame} from '../src/model.js';
import {catalogDesign} from '../src/house-catalog.js';
import {spaceStudy} from '../src/space-windows.js';
import {area,cutBox,pointInside} from '../src/space-contours.js';
import {activities,activityTouch,intersects} from '../src/space-activities.js';
import {poolModule} from '../src/space-pool.js';

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
function room(seed,extent=4,ceiling=4,width=.85,variant=0){
 const floor=[[-extent,-extent],[extent,-extent],[extent,extent],[-extent,extent]];
 const bands={standing:floor,profile:{clear:(lo,hi)=>hi>ceiling?[]:floor}};
 const settings={...useSettings({purpose:'pool',places:7,mix:['tea','work']}),seed,variant};
 return activities({settings,bands,width,entry:[0,extent-.65],standingArea:area(floor),tested:0});
}

function verifyRoute(p){
 const c=p.best,q=c.items[0],pool=c.pool;
 assert.equal(c.places,2);assert.equal(c.unplaced,0);
 assert.equal(c.items.length,1);assert.equal(q.seats,2);assert.equal(q.pool,pool);
 assert.ok(!c.walk.unusable&&c.walk.reachable>1);
 assert.ok(pointInside(pool.landing,...q.approach));
 assert.ok(area(pool.landing)>=.999);
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  for(let j=0;j<=32;j++){
   const a=x+(u-x)*j/32,b=z+(v-z)*j/32;
   assert.ok(pointInside(p.bands.standing,a,b));
   assert.ok(!activityTouch(q,a,b,p.width/2));
  }
 }
 assert.ok(activityTouch(q,...pool.center));
 assert.ok(activityTouch(q,pool.parts.steps[0].x,pool.parts.steps[0].z));
 assert.ok(!activityTouch(q,q.x+q.w/2-.04,q.z+q.d/2-.11));
 const solids=[...pool.parts.benches,...pool.parts.inside];
 for(const [i,t] of solids.entries()){
  assert.ok(area(cutBox(pool.inner,t.box))+1e-8>=t.w*t.d);
  assert.ok(t.shape.every(([x,z])=>pointInside(pool.inner,
   x*.99999+pool.center[0]*.00001,z*.99999+pool.center[1]*.00001)));
  for(const other of solids.slice(0,i))assert.ok(!intersects(t,other));
 }
 const expected=3*Math.sqrt(3)/2*pool.innerRadius**2*pool.waterDepth-
  solids.reduce((n,t)=>n+t.w*t.d*(t.top-pool.base),0);
 close(pool.volume,expected);
 assert.equal(pool.litres,Math.round(expected*1000));
}

test('pool selects one two-person station, preserving access and changing the pose with the seed',()=>{
 const first=room(0);
 assert.deepEqual(first.settings.mix,[]);assert.equal(first.settings.places,2);
 assert.deepEqual(first.best.pool,room(0).best.pool);
 assert.notDeepEqual(first.best.pool.center,room(6).best.pool.center);
 for(const seed of [0,5,27])for(const w of [.85,.9,1])verifyRoute(room(seed,4,4,w,seed%2));
});

test('a narrow floor or low headroom over the stairs cannot earn a place or any litres',()=>{
 for(const p of [room(13,1.42),room(13,4,2.65)]){
  assert.equal(p.best.places,0);assert.equal(p.best.unplaced,2);
  assert.equal(p.best.pool,null);assert.deepEqual(p.best.items,[]);
 }
});

test('panel HD7 #18 has a fitted pool, a horizontal reflecting surface and two usable benches',()=>{
 const {id,settings}=projectExample('18');
 const p=spaceStudy(buildFrame(catalogDesign(id)),settings);
 verifyRoute(p);
 const q=p.best.items[0],pool=q.pool,root=poolModule({...q,style:settings.style});
 const water=root.getObjectByName('Ватерлиния');
 assert.ok(!p.canopy&&water?.material.isMeshPhysicalMaterial);
 assert.ok(water.material.transparent&&!water.material.depthWrite&&water.material.envMapIntensity>0);
 root.position.set(q.x,0,q.z);root.updateMatrixWorld(true);
 const m=new T.Matrix4(),v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
 let calls=0,triangles=0,waterArea=0;
 try{
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.match(o.geometry.name,/^Sculta/);
   const pos=o.geometry.attributes.position,N=o.isInstancedMesh?o.count:1;
   calls++;triangles+=pos.count/3*N;
   for(let j=0;j<N;j++){
    if(o.isInstancedMesh)o.getMatrixAt(j,m);else m.identity();
    m.premultiply(o.matrixWorld);
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i).applyMatrix4(m);
     assert.ok(Math.abs(v.x-q.x)<=q.w/2+1e-6&&Math.abs(v.z-q.z)<=q.d/2+1e-6);
     assert.ok(v.y>=-1e-6&&v.y<=q.h+1e-6);
     if(o!==water)continue;
     close(v.y,pool.waterY);
     if(i%3===0)a.copy(v);
     else if(i%3===1)b.copy(v);
     else{
      const tri=b.sub(a).cross(v.sub(a));
      assert.ok(tri.y>0);waterArea+=tri.y/2;
     }
    }
   }
  });
  close(waterArea,pool.waterArea,4e-6);
  assert.ok(calls<=18&&triangles<=18000,JSON.stringify({calls,triangles}));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  const top=(x,z)=>{
   ray.ray.origin.set(x,2,z);
   return ray.intersectObject(root,true).find(hit=>hit.object!==water).point.y;
  };
  close(top(...pool.center),pool.base);
  for(const t of [...pool.parts.benches,...pool.parts.inside,...pool.parts.steps])close(top(t.x,t.z),t.top);
  for(const t of pool.parts.steps)assert.ok(p.shell.ceiling(t.box)>=t.top+2);
  const shelf=root.getObjectByName('Бельевая полка под ступенями');
  const {min,max}=new T.Box3().setFromObject(shelf,true);
  const [left,right,rear,front]=pool.parts.stairs.box;
  assert.ok(min.x>left&&max.x<right&&min.z>rear&&max.z<front);
  assert.ok(max.y<pool.parts.steps[2].top);
  ray.ray.direction.set(q.side,0,0);
  ray.ray.origin.set(q.x-q.side,.172,(min.z+max.z)/2);
  const [roll]=ray.intersectObject(root,true);
  assert.equal(roll.object.parent,shelf);
  assert.equal(roll.object.userData.finish,'FABRIC');
 }finally{
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
});
