import test from 'node:test';
import assert from 'node:assert/strict';
import {freeUnionCells} from '../src/free-union.js';
import {cross,dot,mag,sub} from '../src/geometry.js';
import {adaptiveShell} from '../src/modular-shell.js';

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const normals=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]];
const edges=[
 [0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]
];
function box(id,[x,y,z],[X,Y,Z]){
 const vertices=[[x,y,z],[X,y,z],[x,Y,z],[X,Y,z],[x,y,Z],[X,y,Z],[x,Y,Z],[X,Y,Z]];
 return edges.map((face,i)=>({id,p:face.map(j=>vertices[j]),n:normals[i],bottom:i===2,faceKey:id+'/'+i,kind:'hex'}))
}
function measure(faces){
 let volume=0,area=0,floor=0;
 for(const f of faces)for(let i=1;i<f.p.length-1;i++){
  const [a,b,c]=[f.p[0],f.p[i],f.p[i+1]];
  volume+=dot(a,cross(b,c))/6;
  const triangle=mag(cross(sub(b,a),sub(c,a)))/2;
  area+=triangle;
  if(f.bottom&&Math.abs(a[1])<1e-7)floor+=triangle;
 }
 return {volume,area,floor}
}

test('overlapping cubes expose the exact union surface and mark trimmed source fragments',()=>{
 const a=box('a',[0,0,0],[2,2,2]),b=box('b',[1,0,1],[3,2,3]);
 const faces=freeUnionCells([a,b]),m=measure(faces);
 close(m.volume,14);
 close(m.floor,7);
 close(m.area,38);
 for(const f of faces){
  const original=f.id==='a'?a:b;
  const source=original.find(p=>p.faceKey===f.faceKey);
  assert.ok(source);
  if(f.trimmed)assert.notStrictEqual(f.p,source.p);
  else assert.strictEqual(f,source);
 }
 assert.ok(faces.some(f=>f.trimmed&&!f.bottom));
 assert.equal(faces.find(f=>f.faceKey==='a/3'),a[3]); // stable same-plane owner
 assert.ok(faces.filter(f=>f.faceKey==='b/3').every(f=>f.trimmed));
});
test('opposite coplanar interfaces disappear over their common area, also vertically',()=>{
 const a=box('a',[0,0,0],[2,2,2]),b=box('b',[2,0,1],[4,2,3]);
 const side=measure(freeUnionCells([a,b]));
 close(side.volume,16);close(side.area,44);close(side.floor,8);
 const onTop=box('c',[.5,2,.5],[1.5,3,1.5]);
 const vertical=measure(freeUnionCells([a,onTop]));
 close(vertical.volume,9);close(vertical.area,28);close(vertical.floor,4)
});
test('identical surfaces retain one owner, contained bodies disappear and separation keeps both solids intact',()=>{
 const a=box('a',[0,0,0],[3,3,3]),copy=box('b',[0,0,0],[3,3,3]),inside=box('c',[1,1,1],[2,2,2]);
 assert.deepEqual(freeUnionCells([a,copy,inside]),a);
 assert.deepEqual(freeUnionCells([inside,a]),a);
 for(const dx of [0,1e-6,1]){
  const other=box('d',[3+dx,0,3+dx],[4+dx,1,4+dx]);
  assert.deepEqual(freeUnionCells([a,other]),[...a,...other]); // only an edge at zero
 }
});
test('three mutually overlapping solids do not double count a shared cell',()=>{
 const source=[0,1,2].map((x,i)=>box(String(i),[x,0,0],[x+2,2,2]));
 const result=measure(freeUnionCells(source));
 close(result.volume,16);close(result.area,40);close(result.floor,8);
 const reverse=measure(freeUnionCells(source.toReversed()));
 for(const key of Object.keys(result))close(reverse[key],result[key]);
});
function shell(id,dims,[x,y,z]){
 const m=adaptiveShell(...dims);
 const map=p=>[p[0]+x,p[1]+y,p[2]+z];
 return [...m.faces.map((f,i)=>({...f,id,faceKey:id+'/'+i,p:f.p.map(map)})),
  {id,bottom:true,n:[0,-1,0],faceKey:id+'/floor',p:m.floor.map(map)}]
}
test('realistic overlapping shells keep planar fragments and a positive shared volume',()=>{
 const a=shell('a',[6,6,3.2],[0,0,0]),b=shell('b',[8,7.2,3.8],[3.5,0,.4]),c=shell('c',[5,5,3],[.2,0,-3]);
 const result=freeUnionCells([a,b,c]),m=measure(result);
 const combined=[a,b,c].map(measure);
 assert.ok(m.volume>Math.max(...combined.map(m=>m.volume)));
 assert.ok(m.volume<combined.reduce((s,m)=>s+m.volume,0));
 assert.ok(m.floor<combined.reduce((s,m)=>s+m.floor,0));
 assert.ok(result.some(f=>f.trimmed&&!f.bottom));
 for(const f of result)for(const p of f.p)close(dot(f.n,sub(p,f.p[0])),0);
 const reverse=measure(freeUnionCells([c,b,a]));
 for(const key of Object.keys(m))close(m[key],reverse[key]);
});
