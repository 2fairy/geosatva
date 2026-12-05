import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior,append,resizeCount,strictInside} from '../src/composition.js';
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' != '+b);
test('один купол сохраняет исходные контуры без секционных перемычек',()=>{const c=preset('row',1),m=exterior(layout(c));assert.equal(m.faces.length,25);assert.equal(m.edges.length,72);assert.equal(m.seams,0)});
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
test('секции одного купола: неизменные торцы и ячейки, замкнутые стыки, линейный прирост замеров',()=>{
 const c=preset('row',1);Object.assign(c.nodes[0],{w:5.7,h:4.1,l:7.5,bays:1});
 const model=n=>{c.nodes[0].bays=n;return exterior(layout(c))},one=model(1),two=model(2),five=model(5);
 const shift=(a,b)=>{const dz=b.p[0][2]-a.p[0][2];a.p.forEach((v,i)=>{for(let k=0;k<3;k++)near(b.p[i][k]-v[k],k===2?dz:0)})};
 for(const m of [two,five]){
 const solids=m.parts[0].solids,first=one.parts[0].solids;assert.equal(m.parts.length,1);
 for(const [j,s] of solids.entries())s.faces.forEach((f,i)=>shift(first[j===0?0:j===solids.length-1?2:1].faces[i],f));
 for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2,'открытая или кратная кромка');
 }
 near(two.dim.l,11);near(five.dim.l,21.5);near(five.dim.w,5.7);near(five.dim.h,4.1);
 assert.equal(two.faces.length-one.faces.length,17);
 for(const k of ['volume','area','footprint','length'])near(five[k]-one[k],4*(two[k]-one[k]))
});
test('сочетание секционного и свободного куполов: стык без внутренних рёбер и лишнего объёма',()=>{
 const c=preset('row',2);c.nodes[0].bays=5;const parts=layout(c),m=exterior(parts);
 assert.ok(m.seams>0);assert.ok(m.volume<parts.reduce((s,d)=>s+exterior([d]).volume,0));
 for(const e of m.edges){const mid=e.a.map((v,i)=>(v+e.b[i])/2);assert.ok(!m.parts.some(d=>strictInside(d,mid)))}
 const duplicate=exterior([parts[0],{...parts[0],id:99}]),single=exterior([parts[0]]);for(const k of ['volume','area','length','footprint'])near(duplicate[k],single[k]);
});
test('каждому ребру отдельного купола соответствует зеркальное по ширине и длине',()=>{
 const c=preset('row',1),key=p=>p.map(x=>Math.round(x*1e6)).join('/'),edge=(a,b)=>[key(a),key(b)].sort().join('|');
 Object.assign(c.nodes[0],{w:5.7,h:4.1,l:7.5});
 for(const bays of [undefined,1,2,3,4,5]){c.nodes[0].bays=bays;const m=exterior(layout(c)),edges=new Set(m.edges.map(e=>edge(e.a,e.b)));
 for(const axis of [0,2]){const flip=p=>p.map((x,i)=>i===axis?-x:x);for(const {a,b} of m.edges)assert.ok(edges.has(edge(flip(a),flip(b))),'нет зеркального ребра, режим '+bays+' ось '+axis)}
 }
});
test('при переходе в первую секцию в цельных ячейках не появляются балки',()=>{
 const c=preset('row',1),free=exterior(layout(c));c.nodes[0].bays=1;const one=exterior(layout(c));
 near(one.length,free.length);assert.equal(one.edges.length,free.edges.length);near(one.area,free.area);near(one.volume,free.volume);
});
