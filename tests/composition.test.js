import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior,append,resizeCount,fitNeighbour} from '../src/composition.js';
import {loopError,planGap} from '../src/docking.js';
import {catalogue} from '../src/sheets.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const floor=d=>d.local.floor.map(p=>[p[0]+d.x,p[1]+d.y,p[2]+d.z]);
function closed(c){
 const parts=layout(c),m=exterior(parts);
 assert.equal(m.faces.length,parts.reduce((s,p)=>s+p.local.faces.length,0)-2*m.joints.length);
 assert.ok(m.faces.every(f=>f.kind==='hex'?f.p.length===6:['pent','half'].includes(f.kind)&&f.p.length===5));
 for(const [i,p] of parts.entries())for(const q of parts.slice(0,i)){
 if(p.y+p.h<q.y||q.y+q.h<p.y)continue;
 assert.ok(planGap(floor(p),floor(q))>=-1e-7,'overlap '+[p.id,q.id])}
 for(const e of m.edges){
 assert.ok(e.n.every(Number.isFinite));
 if(parts.some(p=>e.owners.includes(p.id)&&Math.max(e.a[1],e.b[1])>p.y+1e-6))assert.equal(e.signature.split(',').length,2,'open edge '+e.signature)
 }
 for(const j of m.joints){assert.ok(j.error<1e-7&&j.width>0&&j.height>0)}
 return m
}
test('глубина из старой композиции не выедает каркас: четыре купола, четыре прохода',()=>{
 const c=preset('court',4);c.join=3;const m=closed(c);
 assert.equal(m.joints.length,4);assert.equal(m.faces.length,96);assert.equal(m.seams,16);
 const one=exterior(layout(preset('row',1)));near(m.volume,one.volume*4);near(m.footprint,one.footprint*4);
 assert.equal(catalogue(m).items.length,96);
});
test('произвольный азимут и масштаб: жёсткая стыковка, все вершины совпадают',()=>{
 for(const size of [1,2,3]){const c=preset('row',2);for(const n of c.nodes)Object.assign(n,{w:6.7,l:5.1,h:4.2,size});
 for(const bearing of [-175,-80,0,45,95,160]){c.nodes[1].bearing=bearing;const m=closed(c);assert.equal(m.joints.length,1);
 const [a,b]=m.parts;assert.ok((b.x-a.x)*Math.cos(bearing*Math.PI/180)+(b.z-a.z)*Math.sin(bearing*Math.PI/180)>0)}
 }});
test('разные профили подгоняются автоматически, сохраняя три введённых габарита',()=>{
 const c=preset('row',2);Object.assign(c.nodes[1],{w:4.5,h:2.7,l:5.2});const m=closed(c),p=m.parts[1];
 assert.equal(m.joints.length,1);assert.equal(m.faces.length,50);assert.equal(p.seamAdapted,true);
 const [across,along]=p.local.intrinsicAxes,points=p.local.faces.flatMap(f=>f.p);
 for(const [axis,wanted] of [[across,4.5],[[0,1,0],2.7],[along,5.2]]){
  const coordinates=points.map(v=>v.reduce((sum,n,i)=>sum+n*axis[i],0));
  near(Math.max(...coordinates)-Math.min(...coordinates),wanted)
 }
});
test('несовместимые высоты оставляют оба каркаса целыми до согласия на изменение размеров',()=>{
 const c=preset('row',2);Object.assign(c.nodes[1],{w:4.5,h:1,l:6});let m=closed(c);
 assert.equal(m.joints.length,0);assert.equal(m.faces.length,52);assert.equal(m.parts[1].joint,'mismatch');
 const proposed=fitNeighbour(c,2);assert.equal(c.nodes[1].h,1);assert.equal(proposed.w,4.5);
 Object.assign(c.nodes[1],proposed);m=closed(c);assert.equal(m.joints.length,1);assert.equal(m.faces.length,50);
});
test('совместимая сетка 8 м допускает глубину и поперечный сдвиг с сохранением проёма',()=>{
 const c=preset('row',2);c.nodes[1].w=8;const initial=closed(c);
 assert.equal(initial.parts[1].meshAdjusted,true);near(initial.parts[1].maxEdgeChange,0);near(initial.parts[1].z,0);near(initial.dim.w,14);
 Object.assign(c.nodes[1],{depth:1,offset:.3});const moved=closed(c),child=moved.parts[1];
 near(child.jointDepth.applied,1);near(child.jointOffset.applied,.3);near(child.z,.3);near(moved.dim.w,13);
 assert.equal(moved.joints.length,1);near(moved.joints[0].error,0);
});
test('место для верхнего яруса и конкурирующие боковые стыки не вскрывают другие ячейки',()=>{
 const c=preset('temple',6);const m=closed(c);assert.equal(m.joints.length,4);
 assert.equal(m.parts[1].joint,'top-preview');assert.ok(m.parts[1].y>m.parts[0].h);
 for(const n of c.nodes.slice(2))n.bearing=0;closed(c);
});
test('новый сосед наследует основу, левое добавление сохраняет предыдущие купола',()=>{
 const c=preset('row',1);Object.assign(c.nodes[0],{size:2,w:5.7,bays:2});append(c,'right');const before=layout(c);append(c,'left');const after=closed(c);
 assert.ok(after.parts.at(-1).x<before[0].x);near(after.parts[1].x,before[1].x);near(after.parts[2].w,11.4);resizeCount(c,2);assert.equal(c.nodes.length,2)
});
test('равный периметр и совпадение одной кромки недостаточны',()=>{
 const a=[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],b=a.toReversed();
 near(loopError(a,[...b.slice(1),b[0]]),0);assert.ok(loopError(a,a)>0);
 const moved=b.map(p=>[...p]);moved[1][1]+=.00002;assert.ok(loopError(a,moved)>.00001)
});
test('пересекающиеся ручные размещения не дают двойной объём и ложный комплект',()=>{
 const parts=layout(preset('row',2));parts[1].x=parts[0].x;parts[1].z=parts[0].z;
 assert.throws(()=>exterior(parts),/пересекаются/);
});
