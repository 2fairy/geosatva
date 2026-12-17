import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Scene,Vector3} from 'three';
import {QualityForest} from '../src/quality-forest.js';
import {clearingGeometry} from '../src/clearing.js';
import {meadow,setMeadowProgress} from '../src/meadow.js';

function fixture(){
 const cam=new PerspectiveCamera(60,16/9,.05,160);
 cam.position.set(0,1.65,0);
 const stage={scene:new Scene(),cam,walk:true,filled:true,controls:{target:new Vector3(0,1.65,-1)},renderTier:2};
 const forest=new QualityForest(stage);
 return {stage,forest};
}
function triangles(group){
 let sum=0;
 group.traverseVisible(m=>{
  if(m.isInstancedMesh)sum+=m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
 });
 return sum;
}
function positions(group){
 const result=[];
 group.traverseVisible(m=>{
  if(!m.isInstancedMesh)return;
  for(let i=0;i<m.count;i++){
   const offset=i*16+12;
   result.push(m.instanceMatrix.array.slice(offset,offset+3).join(','));
  }
 });
 return result.sort();
}

test('walking keeps offscreen shadows without drawing their crowns in the eye pass',()=>{
 const {stage,forest}=fixture();
 const layout=[-11,11].map((z,id)=>({id,x:0,y:0,z,familyId:'T11',rotation:0,scale:1}));
 forest.start(layout);
 for(const build of forest.queue.splice(0))build();
 forest.complete=true;
 const templates=[...forest.templates.values()];
 const casters=()=>{
  const active=forest.portraits.flatMap(t=>t?.children??[]).filter(m=>m.visible&&m.castShadow);
  for(const m of active)m.onBeforeShadow();
  const n=active.reduce((a,m)=>a+m.count,0);
  for(const m of active)m.onAfterShadow();
  return n;
 };
 forest.placeTrees();
 const high=triangles(forest.group);
 assert.deepEqual(positions(forest.group),['0,0,-11','0,0,-11']);
 assert.equal(casters(),4);
 assert.equal(triangles(forest.group),high);
 stage.renderTier=0;forest.placeTrees();
 assert.ok(triangles(forest.group)<high*.5);
 assert.equal(casters(),4);
 assert.deepEqual(positions(forest.group),['0,0,-11','0,0,-11']);
 forest.placeTrees(true);
 assert.equal(positions(forest.group).length,4,'the probe still sees both trees');
 assert.equal(triangles(forest.group),2*high,'the probe keeps the same detailed canopy in all tiers');
 assert.ok(layout.every(d=>!d.high),'the probe did not change walking LOD');
 forest.placeTrees();
 stage.renderTier=2;forest.placeTrees();
 assert.equal(triangles(forest.group),high);
 stage.cam.lookAt(0,1.65,1);
 assert.equal(forest.placeTrees(),false,'turning does not invalidate a stationary sun map');
 assert.deepEqual(positions(forest.group),['0,0,11','0,0,11']);
 assert.equal(casters(),4);
 assert.ok(templates.every((g,i)=>[...forest.templates.values()][i]===g));
 forest.measureMotion();assert.equal(forest.measurement,undefined);
 forest.dispose();
});

test('grass detail changes triangles, preserving all selected roots and the complete reflection buffer',()=>{
 const {stage,forest}=fixture();
 const landscape=new Group().add(meadow(clearingGeometry(),()=>true,[],true));
 for(let i=0;i<60&&setMeadowProgress(landscape,1,1);i++);
 const grass=landscape.getObjectByName('Kasane grass');
 const all=triangles(grass),count=grass.count;
 forest.start([]);
 function sample(tier){
  stage.renderTier=tier;forest.placeTrees();
  forest.sight.grass(landscape);
  const result={tri:triangles(grass),roots:positions(grass)};
  forest.sight.restore();
  assert.equal(grass.count,count);assert.equal(triangles(grass),all);
  return result;
 }
 const full=sample(3);
 let previous=full.tri;
 for(const tier of [2,1,0]){
  const res=sample(tier);
  assert.equal(res.roots.length,full.roots.length);
  assert.ok(res.roots.every((root,i)=>root===full.roots[i]));
  assert.ok(res.tri<previous);
  previous=res.tri;
 }
 assert.ok(previous<full.tri*.7);
 const again=sample(3);
 assert.equal(again.tri,full.tri);assert.equal(again.roots.length,full.roots.length);
 assert.ok(again.roots.every((root,i)=>root===full.roots[i]));
 forest.dispose();
});
