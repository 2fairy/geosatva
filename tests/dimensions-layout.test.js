import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,kitDefaults} from '../src/kit.js';
import {place,alignment} from '../src/cluster.js';
import {layoutStep} from '../src/layout.js';
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
test('ширина и высота независимы, повтор секции сохраняет размеры реек',()=>{
 for(const cut of [0,32]){const cfg={...kitDefaults,cut,widthM:7.1234,heightM:2.8765},model=assemble(cfg),two=assemble({...cfg,count:2});eq(model.dim.w,cfg.widthM);eq(two.dim.w,cfg.widthM);eq(two.dim.h,cfg.heightM);eq(two.dim.l-model.dim.l,2.8);eq(two.loose,0);assert.ok(two.gap<1e-6&&two.flat<1e-6);
 for(const a of model.boards){const b=two.boards.find(b=>b.id===a.id);eq(b.long,a.long);eq(b.a,a.a);eq(b.b,a.b)}
 eq(assemble({...cfg,widthM:null}).dim.h,cfg.heightM);eq(assemble({...cfg,heightM:null}).dim.h,3.2-cut/100)}
});
test('раскладка 2 × 2 имеет четыре совпадающих пары при отражении и повороте исходного купола',()=>{
 for(const yaw of [0,37])for(const mirror of [false,true]){const m=assemble({...kitDefaults,widthM:7.3,cut:0}),pose={id:1,x:500,z:200,yaw,mirror},a=place(m,pose),right=layoutStep(a,[1,0]),left=layoutStep(a,[-1,0]),front=layoutStep(a,[0,1],right);
 assert.ok(right.dx>0&&left.dx<0&&front.dz>0);
 const moved=(x,z,id)=>place(m,{...pose,id,x:pose.x+x,z:pose.z+z});
 const b=moved(right.dx,right.dz,2),c=moved(front.dx,front.dz,3),d=moved(right.dx+front.dx,right.dz+front.dz,4);
 for(const [p,q,step] of [[a,b,right],[a,c,front],[b,d,front],[c,d,right]])eq(alignment(p.boards.find(e=>e.id===step.from),q.boards.find(e=>e.id===step.to)).error,0);
 }
});

test('раскладка не назначает стык по отсеянным непригодным рейкам',()=>{const p=place(assemble({...kitDefaults,widthM:7.3,cut:20}),{id:1,x:0,z:0,yaw:0,mirror:false});assert.equal(layoutStep(p,[1,0]),null)});
