import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {DetailBudget} from '../src/world-detail.js';
import {QualityForest} from '../src/quality-forest.js';

test('auto detail reacts to sustained slow and fast navigation, not an idle interval',()=>{
 const b=new DetailBudget({hardwareConcurrency:12,deviceMemory:8});
 assert.equal(b.level,2);
 for(let i=0;i<5;i++)b.sample(50);
 b.sample(900);b.sample(50);assert.equal(b.level,2);
 for(let i=0;i<12;i++)b.sample(45);
 assert.equal(b.level,0);
 for(let i=0;i<90;i++)b.sample(16);
 assert.equal(b.level,2);
 assert.equal(new DetailBudget({deviceMemory:4}).level,0);
});
test('progressive forest preserves all stems on a walk, swaps LOD and cancels pending work',t=>{
 const jobs=new Map(),progress=[];
 let next=0;
 globalThis.requestAnimationFrame=fn=>{jobs.set(++next,fn);return next};
 globalThis.cancelAnimationFrame=id=>jobs.delete(id);
 t.after(()=>{delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame});
 const stage={scene:new Scene(),cam:{position:new Vector3(0,1.65,0)},walk:true,
  controls:{target:new Vector3()},activeLight:'day',filled:true,plans:[],
  onWorldProgress:n=>progress.push(n),draw:()=>forest.refresh()};
 const forest=new QualityForest(stage);
 stage.draw();
 assert.equal(forest.complete,false);
 const before=forest.queue.length;
 stage.gardenMotion=true;
 for(let i=0;i<3;i++){
  const [id,job]=jobs.entries().next().value;jobs.delete(id);job();
  stage.draw();
  assert.equal(forest.queue.length,before,'building trees blocked the travelling cassette');
  assert.equal(jobs.size,1,'queued duplicate forest work');
 }
 stage.gardenMotion=false;
 for(let i=0;i<20&&jobs.size;i++){
  const [id,job]=jobs.entries().next().value;jobs.delete(id);job();
 }
 assert.equal(forest.complete,true);
 assert.equal(progress.at(-1),1);
 assert.ok(new Set(progress).size>3);
 const count=()=>forest.portraits.reduce((n,t)=>n+t.children[0].count,0);
 assert.equal(count(),forest.rows.length);
 assert.ok(forest.other.every(d=>!d.familyId.startsWith('T')));
 const row=forest.rows.find(r=>Math.hypot(r.x,r.z)>40);
 assert.ok(!row.high);
 stage.cam.position.set(row.x,1,row.z);stage.draw();
 assert.ok(row.high);assert.equal(count(),forest.rows.length);
 forest.measureMotion();assert.equal(jobs.size,1);
 forest.dispose();assert.equal(jobs.size,0);assert.equal(stage.scene.children.length,0);
});
