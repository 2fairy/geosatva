import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior,append,resizeCount,strictInside} from '../src/composition.js';
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test('рост слева сохраняет выбранную форму и размеры соседей',()=>{const c=preset('row',2);c.nodes[1].w=5.1;const before=layout(c);append(c,'left');const after=layout(c);assert.ok(after.at(-1).x<before[0].x);near(after[1].x,before[1].x);near(after[1].w,5.1);resizeCount(c,2);assert.equal(c.nodes.length,2)});
test('совпадающие копии считаются один раз, разнесённые — дважды',()=>{
 const c=preset('row',2),p=layout(c),one=exterior([p[0]]);p[1].x=p[0].x;const same=exterior(p);p[1].x+=20;const apart=exterior(p);
 for(const key of ['volume','area','length','footprint']){assert.ok(one[key]>0);near(same[key],one[key]);near(apart[key],2*one[key])}
});

test('одинаковые боковые купола стыкуются по целому контуру',()=>{
 const c=preset('row',2),m=exterior(layout(c));assert.equal(m.omitted,0);assert.equal(m.faces.length,50);assert.equal(m.seams,4);assert.ok(m.edges.filter(e=>e.seam).every(e=>e.owners.length===2))
});
test('стыки любого пресета оставляют только полные исходные контуры',()=>{
 for(const type of ['row','court','temple'])for(const join of [0,.9,3]){
 const c=preset(type);c.join=join;const m=exterior(layout(c));if(join)assert.ok(m.omitted>0);
 for(const f of m.faces){const d=m.parts.find(p=>p.id===f.id),source=d.local.faces[+f.faceKey.split('/').at(-1)];
 assert.deepEqual(f.p,source.p.map(p=>p.map((x,i)=>x+[d.x,d.y,d.z][i])));
 assert.ok(['half','hex','pent'].includes(f.kind))}
 assert.ok(m.edges.every(e=>m.faces.some(f=>f.p.some((p,i)=>{const q=f.p[(i+1)%f.p.length],len=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));return [e.a,e.b].every(v=>Math.abs(len(p,v)+len(v,q)-len(p,q))<1e-6)}))));
 }
});
