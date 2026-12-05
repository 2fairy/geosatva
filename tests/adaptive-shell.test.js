import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveShell,modularShell} from '../src/modular-shell.js';
import {dist,dot,sub} from '../src/geometry.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),`${x} != ${y}`);
function hexSides(shell){
 return shell.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length])));
}
function sizeError(shell,target){
 const sides=hexSides(shell);
 return sides.reduce((sum,len)=>sum+Math.log(len/target)**2,0)/sides.length
}
test('увеличение ширины с 6 до 8 м добавляет промежуточную раскладку и приближает длины к исходному размеру',()=>{
 const original=adaptiveShell(6,6,3.2),wide=adaptiveShell(8,6,3.2),wider=adaptiveShell(9,9,4.8);
 assert.equal(original.faces.length,26);
 assert.equal(wide.faces.length,46);
 assert.equal(wider.faces.length,61);
 assert.ok(sizeError(wide,original.meshInfo.target)<sizeError(modularShell(8,6,3.2,1),original.meshInfo.target));
 const sides=hexSides(wide);
 near(Math.min(...sides),wide.meshInfo.min);
 near(Math.max(...sides),wide.meshInfo.max);
 near(Math.max(...wide.faces.flatMap(f=>f.p.map(p=>p[0]))),4);
});
test('точные габариты, плоскости и замкнутые блоки на обычной, широкой и предельной формах',()=>{
 for(const [w,l,h] of [[6,6,3.2],[8,6,3.2],[9,9,4.8],[5,18,3.2],[40,40,9.6],[.1,80,.15]]){
  const m=adaptiveShell(w,l,h),points=m.faces.flatMap(f=>f.p);
  for(const [i,d] of [w,h,l].entries()){
   const coordinates=points.map(p=>p[i]);
   near(Math.max(...coordinates)-Math.min(...coordinates),d);
  }
  const key=p=>p.map(x=>Math.round(x*1e7)).join(','),incidence=new Map();
  for(const f of m.faces){
   assert.equal(f.p.length,f.kind==='hex'?6:5);
   for(const p of f.p)near(dot(f.n,sub(p,f.p[0])),0);
   assert.ok(points.every(p=>dot(f.n,sub(p,f.p[0]))<1e-7));
   if(f.kind==='half'){
    assert.equal(f.p.filter(p=>Math.abs(p[1])<1e-10).length,2);
    near(f.n[1],0);
   }
   for(const [i,a] of f.p.entries()){
    const b=f.p[(i+1)%f.p.length],k=[key(a),key(b)].sort().join('/');
    const e=incidence.get(k)??{count:0,ground:Math.abs(a[1])+Math.abs(b[1])<1e-10};
    e.count++;
    incidence.set(k,e);
   }
  }
  for(const e of incidence.values())assert.equal(e.count,e.ground?1:2);
 }
});
test('предел сетки оставляет запрошенные габариты и сообщает о разбросе длин',()=>{
 const m=adaptiveShell(40,40,9.6);
 assert.equal(m.meshInfo.atLimit,true);
 assert.equal(m.meshInfo.count,341);
 assert.ok(m.meshInfo.maxDeviation>.5);
});
