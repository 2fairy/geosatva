import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {canOccupy} from '../src/space-site.js';
import {programmeModel} from '../src/space-program-model.js';

const p=spaceStudy(buildFrame(catalogDesign('hd7')),{purpose:'garden',mix:['tea'],windows:'wide'});
const g=p.best.gantry;
test('a mast always blocks movement and a tray only blocks its own maintenance position',()=>{
 assert.ok(g);
 for(const q of g.columns)assert.equal(canOccupy(p,...p.shell.world(q.x,q.z)),false,'walked through a post');
 for(const t of g.trays){
  const pt=p.shell.world(t.x,t.z);
  assert.equal(canOccupy(p,...pt),true);
  assert.equal(canOccupy(p,...pt,{lift:t.index+1}),false);
  assert.equal(canOccupy(p,...p.shell.world(...t.reach),{lift:t.index+1}),true);
  for(let f=0;f<=20;f++)assert.ok(canOccupy(p,...p.shell.world(p.entry[0]*f/20,p.entry[1]*f/20),{lift:t.index+1}));
 }
});


test('inspection ray follows a moving tray and cannot lower it on top of a visitor',async()=>{
 const {gardenVisit}=await import('../src/space-garden-visit.js');
 const {serviceAccess}=await import('../src/space-garden.js');
 const layer=programmeModel(p),cam=new T.PerspectiveCamera(),s={cam};
 const t=g.trays[1],state={},visitor=gardenVisit(s,p,state,{activities:layer},()=>{});
 const aim=new T.Vector3(t.x,t.bottom+.3,t.z);
 cam.position.set(0,1.52,0);cam.lookAt(aim);
 try{
  assert.equal(visitor.pick()?.lift,2);
  cam.position.set(t.x,1.52,t.z);cam.lookAt(aim);
  assert.notEqual(visitor.pick()?.lift,2);
  state.lift=2;
  cam.position.set(0,1.52,0);cam.lookAt(0,1.6,1);
  assert.equal(visitor.pick()?.lift,2);
  assert.ok(serviceAccess(p,1).reachable>0);
  assert.equal(visitor.pick(new T.Ray(new T.Vector3(0,1.62,0),new T.Vector3(0,1,0))),undefined);
 }finally{
  visitor.dispose();layer.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
 }
});


test('lifting suspends heavy scenery work for the trip and releases it on completion or exit',async t=>{
 const {gardenVisit}=await import('../src/space-garden-visit.js');
 const env=['requestAnimationFrame','cancelAnimationFrame','matchMedia'];
 const saved=env.map(k=>globalThis[k]);
 t.after(()=>env.forEach((k,i)=>saved[i]?globalThis[k]=saved[i]:delete globalThis[k]));
 let next=0;
 const jobs=new Map(),paint=[];
 globalThis.requestAnimationFrame=fn=>{jobs.set(++next,fn);return next};
 globalThis.cancelAnimationFrame=id=>jobs.delete(id);
 globalThis.matchMedia=()=>({matches:false});
 const layer=programmeModel(p),cam=new T.PerspectiveCamera();
 const s={cam,r:{shadowMap:{}},draw(){paint.push(!!this.gardenMotion)}};
 const q=g.trays[1],state={lift:2},visit=gardenVisit(s,p,state,{activities:layer},()=>{});
 cam.position.set(0,1.52,0);cam.lookAt(q.x,q.bottom+.3,q.z);
 const tick=elapsed=>{
  const [id,cb]=jobs.entries().next().value;
  jobs.delete(id);cb(performance.now()+elapsed);
 };
 try{
  visit.use(visit.pick());
  assert.equal(s.gardenMotion,true);
  tick(350);assert.equal(state.lift,2);
  tick(1200);assert.equal(state.lift,0);
  assert.deepEqual(paint,[true,false]);assert.equal(jobs.size,0);
  visit.use(visit.pick());
  assert.equal(s.gardenMotion,true);assert.equal(jobs.size,1);
 }finally{
  visit.dispose();layer.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
 }
 assert.ok(!s.gardenMotion);assert.equal(jobs.size,0);
});
