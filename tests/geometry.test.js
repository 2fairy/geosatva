import test from 'node:test';
import assert from 'node:assert/strict';
import {frame,build,shape,season,defaults} from '../src/geometry.js';
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b);
test('прямоугольная рама, 1000 × 600, ширина 50, толщина 30 мм',()=>{
 const f=frame([[0,0,0],[1000,0,0],[1000,600,0],[0,600,0]],50,30);
 const b=f.boards[0]; eq(b.long,1000);eq(b.short,900);eq(b.axis,950);eq(b.a,45);eq(b.b,45);
 eq(b.verts[4][2],30); eq(f.gap,0); assert.ok(f.valid);
});
test('исходная замкнутая сетка и валентности',()=>{
 eq(shape.filter(f=>f.length===5).length,12);eq(shape.filter(f=>f.length===6).length,30);
});
test('обрезка, планарность, сопряжения и габариты в крайних формах',()=>{
 for(const w of [4,12])for(const l of [4,16])for(const h of [2,6])for(const cut of [5,17,32]){
 const m=build({...defaults,w,l,h,cut});
 const p=m.panels.flatMap(f=>f.p);
 const span=i=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]));
 eq(span(0),1000*w); eq(span(1),1000*h); eq(span(2),1000*l); eq(Math.min(...p.map(v=>v[1])),0);
 assert.ok(m.floor.length>=3&&m.area>0&&m.panels.some(f=>f.clipped));
 assert.ok(m.flat<1e-6&&m.gap<1e-6&&m.loose===0);
 for(const b of m.boards){assert.ok(b.short>0 && b.axis<b.long);for(const v of b.verts)assert.ok(v[1]>=-1e-6)}
 }
});
test('узкий модуль не даёт ложный раскрой',()=>assert.equal(frame([[0,0,0],[100,0,0],[100,80,0],[0,80,0]],60,30).valid,false));
test('сценарий свободного движения',()=>{
 eq(season(100,10,16,.20),1.2);eq(season(100,16,10,.20),-1.2);eq(season(100,12,12,.20),0);
});
test('шестиугольная рама: оба уса 30°, совпадение торцов по всей толщине',()=>{
 const p=Array.from({length:6},(_,i)=>[1000*Math.cos(i*Math.PI/3),1000*Math.sin(i*Math.PI/3),0]);
 const f=frame(p,95,45);assert.ok(f.valid);
 for(const b of f.boards){eq(b.a,30);eq(b.b,30);eq(b.short,1000-190/Math.sqrt(3))}
 eq(f.gap,0);
});
test('исходная сцена, обе стороны общего шва и предупреждение при отсечении',()=>{
 const m=build(defaults);eq(m.invalid,0);eq(m.panels.length,26);eq(m.boards.length,140);
 for(const b of m.boards){if(!b.ground){assert.equal(b.peer.peer,b);eq(b.long,b.peer.long)}}
 const bad=build({...defaults,cut:12});assert.ok(bad.invalid>0);assert.ok(bad.boards.every(b=>b.face.valid));
});
test('объём материала по средней длине досок, без припусков',async()=>{
 const {boardVolume}=await import('../src/geometry.js');
 const f=frame([[0,0,0],[1000,0,0],[1000,600,0],[0,600,0]],50,30);
 eq(boardVolume(f.boards,50,30),(1000*600-900*500)*30/1e9);
 eq(boardVolume([],50,30),0);
});
