import test from 'node:test';
import assert from 'node:assert/strict';
import {frameJobs,previewFrame} from '../src/frame-jobs.js';
import {preset} from '../src/composition.js';

function harness(create){
 const callbacks=new Map(),workers=[],results=[];
 const schedule=f=>{callbacks.set(f,f);return f};
 const clear=f=>callbacks.delete(f);
 const clock={requestAnimationFrame:schedule,cancelAnimationFrame:clear,setTimeout:schedule,clearTimeout:clear};
 const queue=frameJobs(create??(()=>{
  const worker={postMessage(input){this.data=structuredClone(input)},terminate(){this.stopped=true}};
  workers.push(worker);return worker;
 }),clock);
 const tick=()=>{const fn=callbacks.keys().next().value;callbacks.delete(fn);fn()};
 const request=config=>queue.request(()=>({config,tower:true}),(...args)=>results.push(args));
 return {request,workers,results,queue,tick,launch(){tick();tick()}};
}

test('only the final pending edit paints, including undo and a late reply from a removed dome',()=>{
 const h=harness(),a={nodes:[{id:1}]},b={nodes:[{id:1},{id:2}]};
 h.request(a);h.tick();h.request(b);h.launch();
 assert.equal(h.workers.length,1);
 const first=h.workers[0],late=first.onmessage;
 const current=h.request(a);
 assert.ok(first.stopped);
 late({data:{frame:{old:true}}});
 h.launch();
 h.workers[1].onmessage({data:{frame:{latest:true}}});
 assert.equal(h.results.length,1);
 const [job,input,reply]=h.results[0];
 assert.equal(job,current);assert.equal(input.config,a);assert.ok(reply.frame.latest);
 h.queue.stop();
});

test('a deferred slider edit invalidates even a delayed RangeError without losing the live node',()=>{
 const h=harness(),added={id:2,w:4},c={nodes:[{id:1},added]};
 h.request(c);h.launch();
 const late=h.workers[0].onmessage;
 added.w=5;
 late({data:{range:'old size'}});
 assert.equal(h.results.length,0);
 h.launch();
 late({data:{range:'old size'}});
 assert.equal(h.results.length,0);
 const worker=h.workers.at(-1);
 assert.equal(worker.data.config.nodes[1].w,5);
 worker.onmessage({data:{frame:{}}});
 assert.equal(h.results[0][1].config.nodes[1],added);
 assert.equal(h.results.length,1);
 h.queue.stop();
});

test('a settled worker can serve the next request and is released on idle',()=>{
 const h=harness(),c={nodes:[]};
 for(let i=0;i<2;i++){
  h.request(c);h.launch();
  assert.equal(h.workers.length,1);
  h.workers[0].onmessage({data:{frame:{i}}});
  assert.equal(h.results.at(-1)[2].frame.i,i);
 }
 h.tick();
 assert.ok(h.workers[0].stopped);
});

test('startup, input clone, module and reply failures fall back once and release the worker',()=>{
 for(const fault of ['create','post','onerror','onmessageerror','malformed']){
  const worker={postMessage(){if(fault==='post')throw new Error('DataCloneError')},terminate(){this.stopped=true}};
  const h=harness(()=>{if(fault==='create')throw new Error('Worker');return worker});
  h.request({nodes:[]});h.launch();
  if(fault==='malformed')worker.onmessage({data:{}});
  else if(fault.startsWith('on'))worker[fault]({});
  assert.equal(h.results.length,1,fault);
  assert.equal(h.results[0][2],null);
  if(fault!=='create')assert.ok(worker.stopped);
  h.queue.stop();
 }
});

test('the preview uses the same fitted config and only replaces a genuinely adjusted input',()=>{
 const c={freePlacement:true,nodes:[{id:1},{id:2,dir:'right'}]};
 const mock=(source,{preview})=>({source,preview});
 const current=previewFrame({config:c,tower:true},mock,x=>x);
 assert.equal(current.frame.source,c);
 assert.equal(current.adjusted,undefined);assert.equal(current.preview,true);
 const top={...c,nodes:[c.nodes[0],{id:2,dir:'top'}]};
 const fit=previewFrame({config:c,tower:true},mock,()=>top);
 assert.equal(fit.adjusted,top);assert.equal(fit.frame.source,top);
 assert.equal(fit.preview,false);
 assert.equal(previewFrame({config:c,tower:false},mock).frame.source,c);
});

test('a real worker handler still builds positions and distinguishes invalid frame sizes',async t=>{
 let reply;
 const original=globalThis.self;
 t.after(()=>{if(original===undefined)delete globalThis.self;else globalThis.self=original});
 globalThis.self={postMessage:data=>{reply=structuredClone(data)}};
 await import('../src/frame-worker.js');
 const config={...preset('row',1,true),strictPanels:true};
 self.onmessage({data:{task:'preview',config,tower:true}});
 assert.ok(reply.frame?.strictPanels?.complete,reply.error);
 const {faces,rails}=reply.frame;
 self.onmessage({data:{position:config}});
 assert.equal(reply.frame.faces.length,faces.length);
 assert.deepEqual(reply.frame.rails.validation,rails.validation);
 self.onmessage({data:{task:'preview',config:{...config,system:'unknown'}}});
 assert.ok(reply.range);
 self.postMessage=data=>{
  if(data?.frame)throw new DOMException('Not serializable','DataCloneError');
  reply=data;
 };
 self.onmessage({data:{task:'preview',config}});
 assert.equal(reply,null);
});

test('a joined dome uses the complete frame already validated while fitting its seams',async()=>{
 const {makeDesign}=await import('../src/gallery.js');
 const {autoTower}=await import('../src/rebuild.js');
 const input=makeDesign('duet','hexa');
 const result=previewFrame({config:input,tower:true},()=>assert.fail('second build after fit'),autoTower);
 assert.equal(result.preview,false);
 assert.equal(result.adjusted.nodes.length,2);
 assert.equal(result.frame.strictPanels.complete,true);
 assert.equal(result.frame.rails.validation.clashes,0);
 assert.ok(result.frame.joints.every(j=>j.passageClearance.ok));
 assert.ok(!input.nodes[1].compoundAligned);
});
