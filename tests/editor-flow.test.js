import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutQueue,workspaceVisit,viewTasks} from '../src/editor-flow.js';

test('walking in each workspace keeps the intended visible layers',()=>{
 assert.equal(workspaceVisit(false,false),'frame');
 assert.equal(workspaceVisit(true,false),'dome');
 assert.equal(workspaceVisit(false,true),'interior');
 assert.equal(workspaceVisit(true,true),'interior');
});
test('retiring a view cannot dismiss a more recent load or run stale work',async()=>{
 const events=[],tasks=viewTasks(x=>events.push(x),()=>Promise.resolve());
 const one=tasks.start('first');
 const pending=one.paint('drawing');
 const two=tasks.start('second');
 assert.ok(!(await pending));
 assert.equal(one.current(),false);
 one.done();assert.equal(events.at(-1),'second');
 assert.equal(await two.paint('active'),true);
 tasks.cancel();assert.equal(two.current(),false);assert.equal(events.at(-1),null);
});
test('only the newest layout can settle and the worker is reused until leaving the workspace',async()=>{
 const pool=[],start=()=>{
  const worker={postMessage(q){this.input=q},terminate(){this.closed=true}};
  pool.push(worker);return worker;
 };
 const queue=layoutQueue(start);
 const outdated=queue.solve({seed:0}),answer=pool[0].onmessage;
 const live=queue.solve({seed:1});
 answer({data:{result:10}});
 assert.equal(await outdated,null);
 assert.equal(pool[0].closed,true);assert.equal(pool.length,2);
 pool[1].onmessage({data:{result:20}});
 assert.equal(await live,20);
 const next=queue.solve({seed:2});
 assert.equal(pool.length,2);pool[1].onmessage({data:{result:30}});
 assert.equal(await next,30);
 queue.stop();assert.equal(pool[1].closed,true);
});
test('a failed worker releases the request and a fresh one can try again',async()=>{
 const pool=[],q=layoutQueue(()=>{const w={postMessage(){},terminate(){this.closed=true}};pool.push(w);return w});
 const p=q.solve({});
 pool[0].onerror({message:'worker failed'});
 await assert.rejects(p,/worker failed/);
 assert.equal(pool[0].closed,true);
 const next=q.solve({});pool[1].onmessage({data:{result:42}});
 assert.equal(await next,42);q.stop();
});


test('a background facade and an interior can share only the same pending calculation',async()=>{
 const sent=[];
 const q=layoutQueue(()=>({postMessage(x){sent.push(this)},terminate(){}}));
 const a={model:{},signature:'s42',door:{}};
 const first=q.solve(a),again=q.solve({...a});
 assert.equal(sent.length,1);
 const next=q.solve({...a,signature:'s43'});
 assert.equal(sent.length,2);
 assert.equal(await first,null);
 assert.equal(await again,null);
 const b={...a,signature:'s43',model:{}};
 const another=q.solve(b);
 assert.equal(await next,null);
 const entry=q.solve({...b,door:{}});
 assert.equal(await another,null);
 sent.at(-1).onmessage({data:{result:1}});
 assert.equal(await entry,1);
 q.stop();
});

test('the default interior orbit fits between both toolbars at desktop and phone sizes',async()=>{
 const {roomFrustum}=await import('../src/editor-flow.js');
 for(const [w,h,up,down] of [[940,790,65,112],[390,844,63,111],[300,310,64,114],[300,310,64,64]]){
  const radius=3.58;
  for(const zoom of [1,2.4]){
   const f=roomFrustum(w,h,radius,false,zoom,up,down);
   const p=(f.top-f.bottom)/h,z=(f.top+f.bottom)/2;
   assert.ok(Math.abs((f.right-f.left)/w-p)<1e-10);
   assert.ok(Math.abs(h/2+z*zoom/p-(h+up-down)/2)<1);
   if(zoom===1)assert.ok(2*radius/p<=Math.min(w,h-up-down));
  }
 }
});

test('cancelling a shape search discards its reply and prevents reuse of an old suggestion',async()=>{
 const {shapeSearch}=await import('../src/editor-flow.js');
 const pool=[],events=[];
 const search=shapeSearch(()=>events.push([search.progress?.done,search.result?.base]),()=>{
  const worker={postMessage(q){this.input=q},terminate(){this.closed=true}};
  pool.push(worker);return worker;
 });
 search.run({base:'first'});
 assert.deepEqual(search.progress,{done:0,total:0});
 pool[0].onmessage({data:{done:4,total:12}});
 assert.equal(search.progress.done,4);
 search.stop();
 const count=events.length;
 assert.equal(pool[0].closed,true);
 pool[0].onmessage({data:{result:{shell:{seed:15}}}});
 assert.equal(events.length,count);
 assert.equal(search.result,null);
 search.run({base:'second'});
 pool[1].onmessage({data:{done:1,total:2,checking:true}});
 assert.equal(search.progress.checking,true);
 pool[1].onmessage({data:{result:{shell:{seed:12}}}});
 assert.equal(pool[1].closed,true);
 assert.equal(search.progress,null);
 assert.deepEqual(search.result,{shell:{seed:12},base:'second'});
 search.run({base:'third'});
 assert.equal(search.result,null);
 pool[2].onmessageerror();
 assert.equal(search.result.error,true);
 assert.equal(pool[2].closed,true);
});

test('a blocked or unclonable search can be retried without leaving a running job',async()=>{
 const {shapeSearch}=await import('../src/editor-flow.js');
 let calls=0,terminated=false;
 const search=shapeSearch(()=>{},()=>{
  if(!calls++)throw Error('disabled');
  return {postMessage(){throw Error('data clone')},terminate(){terminated=true}};
 });
 search.run({});assert.equal(search.result.error,true);assert.equal(search.progress,null);
 search.run({});assert.equal(search.result.error,true);assert.ok(terminated);
 search.stop();assert.equal(search.result,null);
});
