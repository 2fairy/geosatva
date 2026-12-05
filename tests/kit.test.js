import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,kitDefaults} from '../src/kit.js';
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
test('каждая сохранённая доска сохраняет обе длины, запилы, сечение и ID при добавлении секций',()=>{
 const base=assemble(kitDefaults),double=assemble({...kitDefaults,count:2});eq(base.dim.l,6);eq(double.dim.l,8.8);eq(base.dim.w,double.dim.w);eq(base.dim.h,double.dim.h);
 for(const a of base.boards){const b=double.boards.find(b=>b.id===a.id);assert.ok(b);for(const k of ['long','axis','short','a','b'])eq(a[k],b[k])}
 const first=double.panels.filter(f=>f.course===1),next=double.panels.filter(f=>f.course===2);
 assert.ok(first.length>1);eq(first.length,next.length);eq(base.panels.length+first.length,double.panels.length);
 first.forEach((f,i)=>f.p.forEach((v,j)=>v.forEach((x,k)=>eq(next[i].p[j][k]-x,k===2?2800:0))));
});
test('масштаб комплекта и связь сечения независимы от количества секций',()=>{
 const a=assemble(kitDefaults),b=assemble({...kitDefaults,scale:110}),c=assemble({...kitDefaults,scale:110,linkStock:true});
 eq(a.stock.thick,45);eq(b.stock.thick,45);eq(c.stock.thick,49.5);eq(c.stock.breadth,104.5);eq(a.panels.length,b.panels.length);
 for(let i=0;i<a.boards.length;i++){eq(b.boards[i].long,a.boards[i].long*1.1);eq(c.boards[i].short,a.boards[i].short*1.1);eq(c.boards[i].a,a.boards[i].a)}
});
test('каждая сборка замкнута до опоры и площадь пола растёт на площадь вставки',()=>{
 const a=assemble(kitDefaults),b=assemble({...kitDefaults,count:2});const extra=b.area-a.area;assert.ok(extra>0);
 for(const scale of [75,100,150])for(let count=1;count<=5;count++){const m=assemble({...kitDefaults,scale,count});eq(m.loose,0);eq(m.invalid,0);assert.ok(m.flat<1e-6&&m.gap<1e-6);eq(m.area,(a.area+(count-1)*extra)*(scale/100)**2);
 const ground=m.panels.flatMap(f=>f.boards.filter(b=>b.ground));eq(m.floor.length,ground.length);
 for(const f of m.panels)for(const e of f.boards)assert.ok(e.ground||e.peer)}
});
test('стыковка средних секций отмечает входящие углы, кромки пола остаются парными по вершинам',()=>{
 const a=assemble(kitDefaults),b=assemble({...kitDefaults,count:2});eq(a.reentrant,0);eq(b.reentrant,6);
 for(const cut of [10,40,80]){const m=assemble({...kitDefaults,cut,count:3});eq(m.loose,0);eq(m.dim.h,3.2-cut/100)}
});
