import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle} from 'three';
import {catalogue} from '../src/sheets.js';
import {windowSection} from '../src/window-section.js';
import {zomeSkin} from '../src/zome-skin.js';
import {designs,projectKey} from '../scripts/project-models.mjs';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {projectDaylight} from '../scripts/project-daylight.mjs';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);
const span=xs=>Math.max(...xs)-Math.min(...xs);
const rectangle=(faceKey,w,h)=>({faceKey,kind:'rectangle',n:[0,.6,.8],
 p:[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>[x,y*.8,-y*.6])});

test('one mark can have two installed sizes, measured in the tilted pane plane',()=>{
 const faces=[rectangle('a',2,1),rectangle('b',1,2),rectangle('c',2,1)];
 const model={faces,edges:[]},snapshot={...model,glassCells:new Set(['a','b','c'])};
 const {area,count,groups}=projectDaylight({model},{snapshot});
 assert.equal(count,3);
 assert.deepEqual(groups.map(g=>[g.label,g.count,g.faceKeys]),[['М01',2,['a','c']],['М01',1,['b']]]);
 assert.notEqual(groups[0].id,groups[1].id);
 near(groups[0].widthCm,189.6);
 near(groups[0].heightCm,89.6);
 near(groups[1].widthCm,89.6);
 near(groups[1].heightCm,189.6);
 near(groups[0].area,1.896*.896);
 near(area,3*1.896*.896);
});

test('a narrow pane inherits the reduced mitres, a reserved portal is excluded',()=>{
 const f=rectangle('narrow',.12,.4),door=rectangle('portal',1,1);
 const model={faces:[f,door],edges:[]};
 const snapshot={...model,glassCells:new Set(['narrow','portal']),opening:{excludedCells:['portal']}};
 const {groups,count}=projectDaylight({model},{snapshot});
 assert.equal(count,1);
 assert.deepEqual(groups[0].faceKeys,['narrow']);
 near(groups[0].widthCm,100*(.12-2*.052*(.12/.25)));
 near(groups[0].heightCm,100*(.4-2*.052*(.12/.25)));
 assert.equal(snapshot.glassCells.size,2);
});

for(const item of designs)test('visible glazing matches the installed panes and facade marks · '+projectKey(item),async()=>{
 const source=await projectSource(item);
 try{
  const {model,stats,plan}=source,data=projectDetails(source),{snapshot}=data;
  const result=projectDaylight(source,data),{area,count,groups}=result;
  assert.deepEqual(JSON.parse(JSON.stringify(result)),result);
  assert.equal(count,stats.glassCount);
  if(plan.canopy){
   assert.deepEqual(result,{count:0,area:0,groups:[]});
   return;
  }
  assert.ok(area>0&&area<stats.glassArea);
  assert.equal(new Set(groups.map(g=>g.id)).size,groups.length);
  const keys=groups.flatMap(g=>g.faceKeys);
  assert.equal(keys.length,count);
  assert.deepEqual(new Set(keys),snapshot.glassCells);
  const marks=new Map(catalogue(snapshot).items.filter(p=>p.glass).map(p=>[p.faceKey,p.group]));
  const {panels}=zomeSkin(model,new Set(snapshot.opening?.excludedCells));
  const faces=new Map(model.faces.map(f=>[f.faceKey,f]));
  let total=0;
  for(const g of groups){
   assert.equal(g.count,g.faceKeys.length);
   assert.ok(g.area<g.widthCm*g.heightCm/1e4);
   near(span(g.outlineCm.map(([x])=>x)),g.widthCm);
   near(span(g.outlineCm.map(([,y])=>y)),g.heightCm);
   const traced=g.outlineCm.reduce((s,[x,y],i)=>{
    const [u,v]=g.outlineCm.at(i-1);
    return s+x*v-y*u;
   },0);
   near(Math.abs(traced)/2e4,g.area);
   let groupArea=0;
   for(const key of g.faceKeys){
    assert.equal(g.label,marks.get(key));
    const f=panels.get(key)??faces.get(key);
    assert.equal(g.kind,f.kind);
    const {front}=windowSection(f);
    const actual=front.slice(2).reduce((s,p,i)=>s+new Triangle(front[0],front[i+1],p).getArea(),0);
    near(g.area,actual);
    groupArea+=actual;
    // Height in the inclined plane is the vertical span divided by
    // the length of the projected up vector, not the elevation span.
    near(g.heightCm,100*span(front.map(p=>p.y))/Math.hypot(f.n[0],f.n[2]));
    near(g.widthCm,100*span(front.map(p=>p.x*f.n[2]-p.z*f.n[0]))/Math.hypot(f.n[0],f.n[2]));
   }
   near(g.totalArea,groupArea);
   total+=groupArea;
  }
  near(area,total);
  if(item.example===16)assert.ok(groups.length>new Set(marks.values()).size);
 }finally{source.dispose()}
});
