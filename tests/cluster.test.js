import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,kitDefaults} from '../src/kit.js';
import {place,dock,alignment,penetrates,centerPost,world} from '../src/cluster.js';
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
const base={id:1,x:0,z:0,yaw:0,mirror:false},raw=assemble(kitDefaults);
test('зеркальная копия сохраняет габариты, ID реек, высоты и запилы',()=>{
 const a=place(raw,base),b=place(raw,{...base,id:2,x:8000,mirror:true});
 a.boards.forEach((v,i)=>{const u=b.boards[i];eq(u.verts[0][0],8000-v.verts[0][0]);eq(u.verts[0][1],v.verts[0][1]);eq(u.a,v.a);assert.notEqual(v.uid,u.uid);assert.equal(v.id,u.id)});
});
test('подводка совмещает равные рёбра без подъёма или масштабирования, разные длины даёт как невязку',()=>{
 const a=place(raw,base),e=a.boards.find(b=>b.ground),pose={...base,id:2,x:7000,mirror:true};
 for(const scale of [100,125]){const m=assemble({...kitDefaults,scale}),src=place(m,pose).boards.find(b=>b.id===e.id);
 const moved=dock(e,src,base,pose),dest=place(m,moved).boards.find(b=>b.id===e.id),report=alignment(e,dest);
 eq(report.error,Math.abs(e.long-dest.long)/2);eq(dest.verts[0][1],0);eq(dest.long,src.long)}
});
test('касание гранями или по ребру не считается взаимным проникновением',()=>{
 const box=(x,y,z)=>[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(p=>p.map((v,i)=>v+[x,y,z][i]));
 assert.ok(penetrates(box(0,0,0),box(.5,.2,.3)));assert.ok(!penetrates(box(0,0,0),box(1,0,0)));assert.ok(!penetrates(box(0,0,0),box(1,1,0)));assert.ok(!penetrates(box(0,0,0),box(2,0,0)));
});
test('общая сцена хранит отдельные полы и измеряет стойку до дерева у центра',()=>{
 const a=place(raw,base),b=place(raw,{...base,id:2,x:8000,mirror:true});const w=world([a,b]);
 eq(w.floors.length,2);eq(w.dim.w,14);eq(w.collisions,0);const post=centerPost(a,w.boards);assert.ok(post&&post.top[1]>2000&&post.top[1]<=3200.1);eq(post.foot[1],0);eq(post.foot[0],post.top[0]);eq(post.foot[2],post.top[2])
});
test('при наложении куполов выявлены пересечения объёмов, при переносе они исчезают',()=>{
 const a=place(raw,base),b=place(raw,{...base,id:2});const w=world([a,b]);
 assert.ok(w.collisions>=a.boards.length&&w.hitIds.size>=a.boards.length*2);
 eq(world([a,place(raw,{...base,id:2,x:9000})]).collisions,0)
});
test('стойка под стыком требует совпадающих надземных концов',async()=>{
 const {jointPost}=await import('../src/cluster.js'),a=place(raw,base),m=place(raw,{...base,id:2,x:7500,mirror:true});
 const e=a.boards.find(b=>b.verts[0][1]>1600&&b.verts[1][1]>1600),src=m.boards.find(b=>b.id===e.id);
 assert.equal(jointPost(e,src,[...a.boards,...m.boards]),null);
 const n=place(raw,dock(e,src,base,m.pose)),wb=n.boards.find(b=>b.id===e.id);
 const post=jointPost(e,wb,[...a.boards,...n.boards]);assert.ok(post&&post.top[1]>0);
});
