import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveShell} from '../src/modular-shell.js';
import {applyCrownSlope} from '../src/crown-slope.js';
import {dist,dot,cross,sub} from '../src/geometry.js';

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8, x+' vs '+y);
function check(dims,percent){
 const shell=adaptiveShell(...dims),result=applyCrownSlope(shell,percent);
 const {faceIndex,actualPercent,changedFaces}=result.crownSlope,cap=result.faces[faceIndex],old=shell.faces[faceIndex];
 assert.ok(actualPercent>0&&actualPercent<=percent+1e-10);
 near(cap.n[0],0);near(cap.n[2]/cap.n[1]*100,actualPercent);
 near(Math.max(...cap.p.map(v=>v[1])),dims[2]);assert.equal(cap.p.length,5);
 assert.equal(result.faces.length,shell.faces.length);assert.equal(result.floor,shell.floor);
 const all=result.faces.flatMap(f=>f.p);
 const edges=new Map(),key=p=>p.map(x=>Math.round(x*1e7)).join('/');
 for(const [i,f] of result.faces.entries()){
  const source=shell.faces[i];assert.equal(f.kind,source.kind);assert.equal(f.p.length,source.p.length);
  for(const [j,p] of f.p.entries()){
   near(dot(f.n,sub(p,f.p[0])),0);
   const from=source.p[j],ci=old.p.findIndex(v=>dist(v,from)<1e-7);
   if(ci<0)near(dist(p,from),0);
   else near(dist(p,cap.p[ci]),0);
   const q=f.p[(j+1)%f.p.length],seg=[key(p),key(q)].sort().join('|');edges.set(seg,(edges.get(seg)||0)+1);
   const r=f.p[(j+2)%f.p.length];
   assert.ok(dot(cross(sub(q,p),sub(r,q)),f.n)>0);
  }
  if(changedFaces.includes(i))assert.equal(f.crownAdjusted,true);
  // All original side planes survive, supporting the entire convex shell.
  if(i!==faceIndex)near(dist(f.n,source.n),0);
  for(const v of all)assert.ok(dot(f.n,sub(v,f.p[0]))<1e-7);
 }
 assert.equal([...edges.values()].filter(v=>v===1).length,shell.floor.length);
 assert.ok([...edges.values()].every(v=>v===1||v===2));
 assert.equal(old.n[1],1);assert.ok(changedFaces.includes(faceIndex));
 return result.crownSlope;
}

test('скат 5% сохраняет топологию, габарит и плоскости купола в трёх масштабах',()=>{
 for(const dims of [[6,6,3.2],[15,5,5],[.33,.25,.1]]){
  const info=check(dims,5);near(info.actualPercent,5);assert.equal(info.status,'applied')
 }
});

test('на плоском вытянутом куполе уклон ограничен до следующего ряда',()=>{
 const info=check([.3,25,.1],20);assert.equal(info.status,'limited');assert.ok(info.actualPercent<1);
});

test('нулевой уклон или отсутствие горизонтального пятиугольника не меняет модель',()=>{
 const s=adaptiveShell(6,6,3.2),off=applyCrownSlope(s,0);
 assert.equal(off.faces,s.faces);assert.equal(off.crownSlope.status,'off');
 const bad={...s,faces:s.faces.filter(f=>f.n[1]<.99999)},same=applyCrownSlope(bad);
 assert.equal(same.faces,bad.faces);assert.equal(same.crownSlope.status,'unavailable');
 assert.throws(()=>applyCrownSlope(s,NaN),RangeError)
});
