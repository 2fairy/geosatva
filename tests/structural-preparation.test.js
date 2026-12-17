import test from 'node:test';
import assert from 'node:assert/strict';
import {dist} from '../src/geometry.js';
import {structuralModel} from '../src/structural-model.js';
import {initStructural} from '../src/structural-controls.js';

const rail=(a,b,index)=>({a,b,index,frame:{side:[0,1,0]},width:95,depth:45});

test('split and reversed rails load once, in insertion order, including near an oblique endpoint',()=>{
 const p=[0,0,0],q=[2,0,2],r=[4,0,0],s=[2,0,-2];
 const rails=[rail(q,r,8),rail([.8000004,0,.8],q,2),
  // Both the axial overrun and perpendicular distance are below 1 µm.
  rail([-1.25e-6,0,0],[.8,0,.8],63),rail([.2000021,0,.2],[1.6000021,0,1.6],1)];
 const {nodes,members,issues}=structuralModel({faces:[{p:[p,q,r,s,p,q],n:[0,1,0]}],rails:{rails}});
 assert.deepEqual(issues,[]);
 assert.equal(members[1].a,members[2].b);
 assert.deepEqual(nodes[members[2].b],rails[1].a);
 const lengths=members.slice(0,3).map(m=>dist(nodes[m.a],nodes[m.b]));
 const length=lengths.reduce((sum,d)=>sum+d,0);
 const expected=[...lengths.map(d=>8*(d/length)),0];
 assert.deepEqual(members.map(m=>m.surface),expected);
 assert.deepEqual(members.map(m=>m.projected),expected);
});

test('first Euclidean match wins when a point is within tolerance of two distinct nodes',()=>{
 const rails=[[0,0,0],[1.8e-6,0,0],[.9e-6,0,0],[.8e-6,0,.8e-6]].map((a,i)=>rail(a,[0,1,0],i));
 const {members}=structuralModel({faces:[],rails:{rails}});
 assert.deepEqual(members.map(m=>m.a),[0,2,0,3]);
});

test('a failed structural snapshot resolves pending PDF requests and permits the next update',async t=>{
 const fields=new Map();
 function querySelector(q){
  if(!fields.has(q))fields.set(q,element());
  return fields.get(q);
 }
 function element(){return {dataset:{},append(){},before(){},replaceChildren(){},getContext(){},querySelector}}
 const env={window:new EventTarget(),document:{head:element(),createElement:element}};
 for(const [key,value] of Object.entries(env)){
  const saved=Object.getOwnPropertyDescriptor(globalThis,key);
  t.after(()=>saved?Object.defineProperty(globalThis,key,saved):delete globalThis[key]);
  globalThis[key]=value;
 }
 t.mock.timers.enable({apis:['setTimeout']});
 const ui=initStructural({host:element(),getConfig:()=>({stock:{width:95,depth:45},engineering:{snow:1.75}}),tr:(ru,en)=>en});
 ui.update({get faces(){throw Error('failed snapshot')}});
 const request=ui.report();
 t.mock.timers.tick(450);
 const report=await request;
 assert.equal(report.result.current.ok,false);
 assert.deepEqual(report.result.current.issues,['solver-error']);
 assert.equal(report.settings.snow,1.75);
 assert.deepEqual(ui.report(),report);
 ui.update({faces:[]});
 const next=ui.report();
 t.mock.timers.tick(450);
 assert.ok((await next).result.current.issues.includes('no-members'));
 ui.stop();
});
