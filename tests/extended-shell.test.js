import test from 'node:test';
import assert from 'node:assert/strict';
import {extendedShell} from '../src/extended-shell.js';
import {adaptiveShell} from '../src/modular-shell.js';
import {cross,dot,dist,sub} from '../src/geometry.js';
const key=p=>p.map(x=>Math.round(x*1e7)).join('/');
function check(s,d){
 const all=s.faces.flatMap(f=>f.p),edges=new Map();
 for(const [i,w] of [d[0],d[2],d[1]].entries())assert.ok(Math.abs(Math.max(...all.map(p=>p[i]))-Math.min(...all.map(p=>p[i]))-w)<1e-7);
 for(const f of s.faces){
  assert.ok(f.p.length>=4&&f.p.length<=6,'template must not introduce a seventh or eighth corner');
  for(const [i,p] of f.p.entries()){
   const q=f.p[(i+1)%f.p.length],r=f.p[(i+2)%f.p.length];
   assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<1e-7,'nonplanar');
   assert.ok(dot(cross(sub(q,p),sub(r,q)),f.n)>1e-8,'degenerate corner');
   const k=[key(p),key(q)].sort().join('|');edges.set(k,(edges.get(k)||0)+1);
  }
  assert.ok(all.every(p=>dot(sub(p,f.p[0]),f.n)<1e-7),'nonconvex shell');
 }
 for(const [i,p] of s.floor.entries()){
  const k=[key(p),key(s.floor[(i+1)%s.floor.length])].sort().join('|');
  assert.equal(edges.get(k),1,'floor perimeter');edges.delete(k);
 }
 for(const n of edges.values())assert.equal(n,2,'open or duplicated seam');
}
test('arbitrary physical dimensions, convex closed meridian, honest face corners',()=>{
 for(const d of [[6,6,3.2],[6,6.1,3.2],[6,7,3.2],[6,7.53,3.2],[6,12.37,3.2],[3.1,7.83,1.3],[11,8,2.4],[8,16,5.1]]){
  check(extendedShell(...d,undefined,true),d);
 }
});
test('both end caps translate rigidly even when changing the number of middle panels',()=>{
 const d=[6,17.19,3.2],s=extendedShell(...d),base=adaptiveShell(6,6,3.2);
 const nativeEnd=base.faces.filter(f=>Math.abs(f.n[0])>1e-7),built=s.faces.filter(f=>f.zone==='end');
 assert.equal(nativeEnd.length,built.length);
 for(const f of nativeEnd){
  const shift=Math.sign(f.n[0])*s.extension.added/2;
  const orig=f.p.map(([x,y,z])=>[-z,y,x+shift]);
  assert.ok(built.some(g=>g.kind===f.kind&&g.p.length===orig.length&&orig.every(p=>g.p.some(q=>dist(p,q)<1e-8))));
 }
 assert.ok(s.faces.filter(f=>f.zone==='middle'&&f.kind==='pent').length>35);
 assert.ok(s.extension.bays>extendedShell(6,11.4,3.2).extension.bays);
 const pts=new Set(s.faces.flatMap(f=>f.p.map(key)));for(const f of s.faces)for(const [x,y,z] of f.p)assert.ok(pts.has(key([x,y,-z])));
});
test('roof grade travels across the entire barrel, including the translated ends',()=>{
 const s=extendedShell(6,13,3.2,undefined,true);
 assert.equal(s.extension.handlesCrown,true);assert.equal(s.crownSlope.actualPercent,5);
 assert.ok(s.faces.every(f=>f.n[1]<.99999));
 const flat=extendedShell(6,13,3.2);assert.ok(flat.faces.some(f=>f.n[1]>.99999));
});
test('a short sweep has a paired middle arch and a longer sweep repeats pentagons',()=>{
 const short=extendedShell(8,6,3.2,undefined,true),long=extendedShell(12,6,3.2,undefined,true);
 assert.equal(short.extension.bays,1);
 assert.ok(short.faces.length<=36&&short.faces.filter(f=>f.kind==='transition').length<=6);
 assert.ok(short.extension.panelSizes.within&&short.extension.panelSizes.middle.maxArea<4);
 const middle=long.faces.filter(f=>f.middle);
 assert.ok(middle.length<70&&middle.filter(f=>f.kind==='pent').length>middle.length*.7);
 assert.ok(long.faces.every(f=>!f.middle||f.zone==='middle'));
});
test('counts and area budgets follow the actual physical module at smaller and larger scales',()=>{
 for(const [w,l,h] of [[.5,2,.81],[2,4.2,.38],[15,26,8],[6,9,10],[25,32,5]]){
  const s=extendedShell(w,l,h,undefined,true),range=s.extension.panelSizes;
  assert.ok(s.faces.every(f=>f.p.length>=4&&f.p.length<=6));
  assert.ok(range.middle.maxArea<=range.areaLimit+1e-8);
  assert.equal(range.within,range.middle.maxEdge<=range.edgeLimit+1e-8);
 }
});
test('low wide dome follows the end planes with one mirrored arch and clear 95 × 45 rails',async()=>{
 const {buildFrame}=await import('../src/model.js'),{preset}=await import('../src/composition.js');
 for(const [w,l,h] of [[9.95,7.2,2.25],[7.2,9.95,2.25],[10.1,7.2,1.9],[9.95,7.2,3],[14,7.2,2.25]]){
  const c=preset('row',1,true);c.shedCrown=true;c.stock={width:95,depth:45};
  Object.assign(c.nodes[0],{w,l,h,extendMiddle:true,quarterPosts:true});const m=buildFrame(c),s=m.parts[0].local;
  check(s,[w,l,h]);
  const kv=new Set(s.faces.flatMap(f=>f.p.map(key))),k=w>=l?0:2;
  for(const f of s.faces)for(const p of f.p){const q=p.slice();q[k]*=-1;assert.ok(kv.has(key(q)),'unpaired frame node')}
  const v=m.rails.validation;assert.deepEqual([v.invalid,v.clashes,v.noContact,v.unsupportedEnds],[0,0,0,0]);
  assert.equal(m.postStudy?.posts.length,4);assert.equal(m.drainage.counts.problemFaces,0);
  if(w===9.95&&h===2.25){
   assert.equal(s.extension.bays,1);assert.equal(s.faces.length,36);
   const min=Math.min(...m.rails.rails.map(r=>dist(r.a,r.b)));assert.ok(min>.295);
  }
  if(h===3||w===14)assert.ok(s.extension.simplifiedSills>0);
 }
});
test('the sill layout accounts for the board breadth without changing the cover planes',()=>{
 const make=width=>extendedShell(14,7.2,2.25,undefined,true,{width,depth:45});
 const narrow=make(45),wide=make(145);
 assert.ok(wide.extension.simplifiedSills>narrow.extension.simplifiedSills);
 assert.ok(wide.faces.length<narrow.faces.length);
 const planes=s=>new Set(s.faces.map(f=>key([...f.n,dot(f.n,f.p[0])])));assert.deepEqual(planes(wide),planes(narrow));
});
