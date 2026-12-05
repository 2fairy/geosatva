import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior,append,resizeCount,strictInside} from '../src/composition.js';
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test('один купол сохраняет исходные контуры без секционных перемычек',()=>{const c=preset('row',1),m=exterior(layout(c));assert.equal(m.faces.length,26);assert.equal(m.edges.length,75);assert.equal(m.seams,0)});
test('при разведении площади складываются, при соединении внутри нет открытых полигонов, есть единый шов',()=>{
 const c=preset('row',2),parts=layout(c);parts[1].x+=20;const apart=exterior(parts);
 c.join=1.1;const joined=exterior(layout(c));assert.ok(joined.area<apart.area);assert.ok(joined.seams>0);
 for(const face of joined.faces){const p=face.p.reduce((s,v)=>s.map((x,j)=>x+v[j]/face.p.length),[0,0,0]);for(const other of joined.parts)if(other.id!==face.id)assert.ok(!strictInside(other,p))}
 for(const edge of joined.edges){const p=edge.a.map((x,i)=>(x+edge.b[i])/2);assert.ok(!joined.parts.some(other=>strictInside(other,p)))}
});
test('верхний купол имеет свой размер и физический стык с основанием',()=>{const c=preset('temple',5),parts=layout(c),top=parts.find(p=>p.role==='top');
 assert.ok(top.y>0);const m=exterior(parts);assert.ok(m.edges.some(e=>e.owners.includes(top.id)&&e.owners.includes(c.nodes[0].id)));assert.ok(m.dim.h>c.nodes[0].h);
});
test('рост слева сохраняет выбранную форму и размеры соседей',()=>{const c=preset('row',2);c.nodes[1].w=5.1;const before=layout(c);append(c,'left');const after=layout(c);assert.ok(after.at(-1).x<before[0].x);near(after[1].x,before[1].x);near(after[1].w,5.1);resizeCount(c,2);assert.equal(c.nodes.length,2)});
test('совпадающие копии считаются один раз, разнесённые — дважды',()=>{
 const c=preset('row',2),p=layout(c),one=exterior([p[0]]);p[1].x=p[0].x;const same=exterior(p);p[1].x+=20;const apart=exterior(p);
 for(const key of ['volume','area','length','footprint']){assert.ok(one[key]>0);near(same[key],one[key]);near(apart[key],2*one[key])}
});

test('верхний ярус добавляется на выбранный боковой купол и образует общий контур',()=>{
 const c=preset('row',1),left=append(c,'left'),top=append(c,'top',left.id),parts=layout(c),seat=parts.at(-1),m=exterior(parts);
 assert.equal(top.parent,left.id);near(seat.x,parts[1].x);assert.ok(seat.y>0);
 assert.ok(m.edges.some(e=>e.owners.includes(left.id)&&e.owners.includes(top.id)));
});
