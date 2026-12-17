import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {projectExample} from '../src/space-use.js';
import {exampleDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {packStudy,restoreStudy} from '../src/space-transfer.js';
import {spaceStack} from '../src/space-stack.js';
import {mean,dist} from '../src/geometry.js';
import {syncOutlet,wantsOutlet} from '../src/space-outlet.js';
import {initSpace} from '../src/space-ui.js';

function example(t,id,patch={}){
 const sample=projectExample(String(id)),design=exampleDesign(sample);
 const model=buildFrame(design),opt=normalizeAccessories(design.accessories);
 const entryPreview=buildEntry(deckPlan(model,opt.deck),opt,{},model.faces,model);
 const entry=spaceEntry({entryPreview}),settings={...sample.settings,...patch};
 const solve=extra=>spaceStudy(model,settings,{...entry,...extra});
 const plan=restoreStudy(structuredClone(packStudy(solve())));
 const stage={model,entryPreview,group:new T.Group(),filled:true,glassCells:new Set(plan.windows.cells),
  entryCells:entry.entryCells,r:{shadowMap:{}},draw(){this.frames=(this.frames??0)+1}};
 t.after(()=>{
  stage.shellOutlet?.dispose();
  for(const root of [entryPreview,entryPreview?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 });
 return {plan,model,stage,solve};
}
function rings(stack){
 const g=stack.getObjectByName('Канал через центр панели').geometry;
 const p=g.attributes.position,result=[];
 for(let i=0;i<p.count;i+=48)result.push(Array.from({length:48},(_,k)=>[p.getX(i+k),p.getY(i+k),p.getZ(i+k)]));
 return result;
}
test('An obsolete import cannot reattach to another shell or door',async t=>{
 const {stage,plan}=example(t,16);
 const first=syncOutlet(stage,plan);
 stage.group=new T.Group();stage.entryPreview=null;
 await first;
 assert.equal(stage.group.children.length,0);
 assert.ok(!stage.shellOutlet);
 assert.ok(!stage.frames);
});
for(const id of [11,16])test('Dome outlet #'+id+' shares the panel, world axis and exact outer jacket with the interior',async t=>{
 const {stage,plan,model}=example(t,id),f=plan.best.flue;
 assert.ok(f);
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,1);
 const root=stage.group.children[0],stack=spaceStack(plan);
 t.after(()=>stack.traverse(o=>{o.geometry?.dispose();o.material?.dispose()}));
 const skin=rings(root),full=rings(stack);
 assert.deepEqual(skin,full.slice(-skin.length));
 // A connected jacket can still fold into itself at a tight elbow. All
 // 48 longitudinal edges must advance with the axis, even on the inside.
 const centres=full.map(loop=>new T.Vector3(...mean(loop)));
 for(let i=1;i<full.length;i++){
  const tangent=centres[i].clone().sub(centres[i-1]).normalize();
  for(let j=0;j<full[i].length;j++){
   const step=new T.Vector3(...full[i][j]).sub(new T.Vector3(...full[i-1][j]));
   assert.ok(step.dot(tangent)>1e-6,'Reversed jacket at ring '+i+', edge '+j);
  }
 }
 const indices=root.getObjectByName('Канал через центр панели').geometry.index.array;
 assert.equal(indices.length,(skin.length-1)*48*6);
 assert.ok(indices.every(i=>i<skin.length*48));
 assert.ok(dist(mean(skin[0]),f.outer)<1e-6);
 assert.ok(dist(mean(skin.at(-1)),f.points.at(-1))<1e-6);
 assert.ok(!root.children.some(c=>/Внутри|Соединение с корпусом|Обжим кожуха|Проём в ярусе/.test(c.name)));
 const p=root.getObjectByName('Снаружи · '+f.key).userData.center;
 const center=root.localToWorld(new T.Vector3(...p)).toArray();
 assert.ok(dist(center,mean(model.faces.find(a=>a.faceKey===f.key).p))<1e-6);
 assert.ok(stage.r.shadowMap.needsUpdate);
 stage.walkKind='dome';
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,1);
 assert.equal(stage.group.children[0],root);
 const plane=new T.Plane();
 stage.shellOutlet.clip([plane]);
 root.traverse(o=>{if(o.isMesh)assert.equal(o.material.clippingPlanes[0],plane)});
 stage.shellOutlet.clip(null);
 const resources=new Map();
 root.traverse(o=>{for(const r of [o.geometry,o.material])if(r&&!resources.has(r)){
  resources.set(r,0);r.addEventListener('dispose',()=>resources.set(r,resources.get(r)+1));
 }});
 stage.walkKind='interior';
 await syncOutlet(stage,plan);
 assert.equal(root.parent,null);
 assert.ok([...resources.values()].every(n=>n===1));
 stage.walkKind=null;
 stage.previewingSite=true;
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,0);
 stage.previewingSite=false;
 stage.planning=true;
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,0);
 stage.planning=false;stage.filled=false;
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,0);
 stage.filled=true;
 stage.cutaway=true;stage.sectionPlane=plane;
 await syncOutlet(stage,plan);
 assert.equal(stage.group.children.length,1);
 assert.equal(stage.group.children[0].children[0].material.clippingPlanes[0],plane);
 await syncOutlet(stage,null);
 assert.equal(stage.group.children.length,0);
});
test('Manual glazing removes a conflicting outlet before a replacement solve, including the wood route',async t=>{
 const {stage,model,plan,solve}=example(t,16,{boiler:'wood'});
 assert.ok(wantsOutlet(stage,plan.settings));
 for(const patch of [{boiler:'electric'},{boiler:'shared-gas'},{purpose:'pool'},{cover:'film'}]){
  assert.ok(!wantsOutlet(stage,{...plan.settings,...patch}));
 }
 const panel={querySelectorAll:()=>[],setAttribute(){}},view={setAttribute(){},replaceChildren(){}};
 const jobs=[];
 // Exercise the real inactive-editor queue. Deliver measured layouts in
 // worker format, controlling the precise moment at which each arrives.
 const mocks={
  document:{querySelector:id=>id==='#group-space'?panel:view},
  ResizeObserver:class{observe(){}},
  Worker:class{
   postMessage({entry}){jobs.push({entry,reply:room=>this.onmessage({data:{result:structuredClone(packStudy(room))}})})}
   terminate(){}
  }
 };
 for(const [name,value] of Object.entries(mocks)){
  const prior=Object.getOwnPropertyDescriptor(globalThis,name);
  t.after(()=>prior?Object.defineProperty(globalThis,name,prior):delete globalThis[name]);
  globalThis[name]=value;
 }
 let manual=null;
 const config={space:plan.settings};
 const ui=initSpace({tr:s=>s,read:()=>({stage,model,config}),manualGlass:()=>manual});
 stage.draw=()=>{if(stage.homeDirty){stage.homeDirty=false;ui.syncHome(stage)}};
 stage.setGlazing=selection=>{
  stage.requestedGlazing=selection;
  stage.glassCells=new Set(selection??ui.glazing(stage));
  stage.homeDirty=true;stage.draw();
 };
 stage.setGlazing(null);
 assert.equal(jobs.length,1);
 jobs.shift().reply(plan);
 await ui.ready();
 assert.ok(!ui.busy&&!ui.failed&&!stage.generatedHome);
 const root=stage.group.children[0],blocked=plan.best.flue.key;
 assert.equal(root.userData.kind,'wood');
 manual=new Set([blocked]);
 stage.setGlazing(manual);
 assert.equal(root.parent,null);
 assert.ok(!ui.busy,'Picking another pane must stay available');
 assert.equal(jobs.length,1);
 const superseded=jobs.shift();
 manual=new Set([blocked,...plan.windows.cells]);
 stage.setGlazing(manual);
 assert.equal(jobs.length,1);
 superseded.reply(plan);
 assert.equal(stage.group.children.length,0);
 const request=jobs.shift();
 assert.equal(request.entry.manual,true);
 assert.deepEqual(request.entry.glass,manual);
 const next=solve(request.entry);
 assert.notEqual(next.best.flue?.key,blocked);
 request.reply(next);
 await ui.ready();
 assert.ok(!ui.busy&&!ui.failed);
 assert.equal(stage.group.children.length,next.best.flue?1:0);
 if(next.best.flue)assert.equal(stage.group.children[0].userData.face,next.best.flue.key);
 manual=null;
 stage.setGlazing(null);
 assert.equal(stage.group.children[0].userData.face,blocked);
 assert.equal(jobs.length,0);
 manual=new Set();
 config.space={...config.space,boiler:'electric'};
 ui.refresh();
 assert.equal(stage.group.children.length,0);
 assert.equal(jobs.length,0);
});
