import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildFrame} from '../src/model.js';
import {spacePlan,spaceEntry,spaceSettings} from '../src/space-plan.js';
import {activities,activityTouch,movingFloor} from '../src/space-activities.js';
import {area,pointInside} from '../src/space-contours.js';
import {poolModule} from '../src/space-pool.js';

const close=(v,t,eps=1e-6)=>assert.ok(Math.abs(v-t)<eps,v+' vs '+t);
function room(id,width=.85){
 const design=catalogDesign(id),m=buildFrame(design),options=normalizeAccessories(design.accessories);
 const mat=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const e=buildEntry(deckPlan(m,options.deck),options,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 mat.dispose();
 return spacePlan(m,{purpose:'empty',width},entry);
}
function solve(room,poolMode,seed=0,variant=0){
 const settings=spaceSettings({purpose:'pool',style:'honeycomb',poolMode,seed,variant,width:room.width});
 return activities({...room,settings,seed});
}

function verify(p,mode){
 const c=p.best,q=c.items[0],pool=c.pool;
 assert.equal(c.items.length,1);
 assert.equal(c.places,2);assert.equal(c.unplaced,0);
 assert.equal(pool.mode,mode);assert.equal(c.sauna,q.sauna);
 assert.equal(pool.sunken,true);assert.equal(pool.steps.length,0);assert.equal(pool.parts.stairs,null);
 assert.equal(pool.inside.length,4);assert.ok(pool.top>=.025&&pool.top<=.055);
 close(pool.waterY,-.07);close(pool.base,-.98);
 assert.ok(pool.rim>.25);
 assert.equal(pool.benches.length,2);
 close(pool.waterDepth,.91);
 assert.ok(!c.walk.unusable&&c.walk.stranded===0&&c.walk.enclosed===0);
 close(movingFloor(p,c.items).reachable,c.walk.reachable);
 assert.ok(q.shape.every(v=>pointInside(p.bands.profile.clear(0,q.h),...v)));
 assert.ok(pool.outer.every(v=>pointInside(p.bands.wet,...v)));
 for(const path of c.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  for(let n=0;n<=40;n++){
   const a=x+(u-x)*n/40,b=z+(v-z)*n/40;
   assert.ok(pointInside(p.bands.standing,a,b));
   const outline=p.bands.standing;
   for(let j=0;j<outline.length;j++){
    const [ex,ez]=outline.at(j-1),[fx,fz]=outline[j],dx=fx-ex,dz=fz-ez;
    const t=Math.max(0,Math.min(1,((a-ex)*dx+(b-ez)*dz)/(dx*dx+dz*dz)));
    assert.ok((a-ex-t*dx)**2+(b-ez-t*dz)**2>=(p.width/2-1e-6)**2,mode+' route clips shell');
   }
   assert.ok(!activityTouch(q,a,b,p.width/2),mode+' blocked dry route');
  }
 }
 if(mode==='sauna'){
  const s=c.sauna;
  assert.ok(s&&s.section&&s.w>=1.94&&s.d>=1.35&&s.h>=2.15&&s.clear===.80);
  close(Math.abs(s.yaw),Math.PI/3);
  assert.ok(s.z<0&&s.door[1]<0&&s.shape.length>4);
  const normal=([x,z])=>(s.door[0]-x)*s.v+(s.door[1]-z)*s.u;
  const offsets=pool.outer.map(normal).sort((a,b)=>b-a);
  close(offsets[0],offsets[1]);assert.ok(offsets[0]<=-p.width);
  close(Math.hypot(s.door[0]-s.approach[0],s.door[1]-s.approach[1]),.65);
  assert.ok(s.shape.every(v=>pointInside(p.shell.floor,...v)));
  const at=t=>[s.door[0]+s.v*t,s.door[1]+s.u*t];
  for(let n=0;n<=80;n++)assert.ok(!activityTouch(q,...at(-.59+1.24*n/80),.24));
  assert.ok(activityTouch(q,...s.door,.24,0));
  assert.ok(activityTouch(q,...at(-1.32),.24));
  assert.ok(c.paths.some(path=>path.at(-1)===s.approach));
 }else{
  assert.equal(c.sauna,null);
  assert.ok(c.paths[1].length>=8);
  assert.deepEqual(c.paths[1].at(-1),c.paths[1][1]);
  assert.ok(c.walk.pockets<p.standingArea*.06);
 }
 const displaced=[...pool.parts.benches,...pool.parts.inside].reduce(
  (v,part)=>v+part.w*part.d*(part.top-pool.base),0);
 close(pool.volume,area(pool.inner)*pool.waterDepth-displaced);
 let top=pool.top;
 for(const t of pool.parts.inside){
  assert.ok(t.top<pool.waterY&&t.top<top&&t.top>pool.base);top=t.top;
  assert.ok(t.shape.every(v=>pointInside(pool.inner,...v)||Math.abs(v[1]-pool.inner[4][1])<1e-6));
 }
}

function model(p){
 const q=p.best.items[0],pool=q.pool,[x,z]=pool.center;
 const root=poolModule({...q,style:'honeycomb'});
 root.position.set(q.x,0,q.z);root.updateMatrixWorld(true);
 let triangles=0,calls=0;
 try{
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.match(o.geometry.name,/^Sculta/);
   triangles+=o.geometry.attributes.position.count/3*(o.isInstancedMesh?o.count:1);calls++;
  });
  assert.ok(calls<=18&&triangles<=18000,JSON.stringify({calls,triangles}));
  const ray=new T.Raycaster(new T.Vector3(x,pool.waterY-.01,z),new T.Vector3(0,0,-1));
  close(ray.intersectObject(root,true)[0].distance,pool.across/2-pool.rim);
  ray.ray.direction.set(0,-1,0);ray.ray.origin.set(x,2,z);
  const hits=ray.intersectObject(root,true);
  close(hits[0].point.y,pool.waterY);
  close(hits.find(hit=>hit.object.name!=='Ватерлиния').point.y,pool.base);
  for(const step of [...pool.parts.steps,...pool.parts.inside,...pool.parts.benches]){
   ray.ray.origin.set(step.x,2,step.z);
   close(ray.intersectObject(root,true).find(hit=>hit.object.name!=='Ватерлиния').point.y,step.top);
  }
  const bounds=new T.Box3().setFromObject(root);
  assert.ok(bounds.max.y<=q.h+1e-5&&bounds.max.y<.27&&bounds.max.y>pool.top+.055);
  assert.ok(bounds.min.y<pool.base&&bounds.min.y>pool.base-.12);
  ray.ray.origin.set(x,2,z+pool.across/2-.084);
  close(ray.intersectObject(root,true)[0].point.y,pool.top);
  assert.ok(root.getObjectByName('Водосливная щель'));
  assert.ok(root.getObjectByName('Ватерлиния').userData.poolWater);
  assert.ok(root.getObjectByName('Полированный змеевик').material.roughness<.3);
  const towels=root.getObjectByName('Сложенные полотенца');
  close(new T.Box3().setFromObject(towels).min.y,pool.top);
 }finally{
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
}

for(const id of ['hd7','hd8'])test(id+' · sunken bowl, fitted sauna and dry access',()=>{
 const base=room(id);
 const large=solve(base,'basin',2),steam=solve(base,'sauna');
 verify(large,'basin');verify(steam,'sauna');
 assert.ok(large.best.pool.diameter>(id==='hd7'?5:6));
 assert.ok(steam.best.pool.diameter>(id==='hd7'?3.8:4.7));
 assert.ok(steam.best.pool.volume<large.best.pool.volume);
 model(large);model(steam);
 const another=solve(base,'sauna',71,1);
 verify(another,'sauna');
 assert.notDeepEqual(steam.best.pool.center,another.best.pool.center);
 const original=solve(base);
 assert.equal(original.best.pool.mode,'plunge');
 assert.equal(original.best.sauna,null);
 assert.equal(original.best.pool.steps.length,4);
});

test('a 900 mm dry route follows the real door and all turns on the HD6 sector',()=>{
 const base=room('hd6',.9);
 verify(solve(base,'sauna'),'sauna');
 verify(solve(base,'basin'),'basin');
});

test('a sunken pool needs no elevated landing and never replaces an unfit bathhouse',()=>{
 const floor=[[-4,-4],[4,-4],[4,4],[-4,4]];
 const bands={standing:floor,profile:{clear:(lo,hi)=>hi>2.86?[]:floor}};
 const base={entry:[0,3.35],bands,width:.85,standingArea:64,tested:0};
 assert.ok(solve(base,'plunge').best.pool);
 assert.ok(solve(base,'basin').best.pool?.sunken);
 bands.profile.clear=(lo,hi)=>hi>1.99?[]:floor;
 for(const mode of ['sauna','basin']){
  const p=solve(base,mode);
  assert.equal(p.best.sauna,null);assert.equal(p.best.pool,null);
  assert.equal(p.best.places,0);assert.equal(p.best.unplaced,2);
 }
});
