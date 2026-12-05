import assert from 'node:assert/strict';
import test from 'node:test';
import {adaptiveShell} from '../src/modular-shell.js';
import {facePairs, planGap} from '../src/docking.js';
import {add,sub,dist,dot,mean,mul} from '../src/geometry.js';
import {placeFreeSide,placeFreeTop} from '../src/free-placement.js';

const xyz=p=>[p.x,p.y,p.z];
const world=(p,v)=>add(xyz(p),v);
const part=(id,w,l,h)=>({id,w,l,h,x:0,y:0,z:0,local:adaptiveShell(w,l,h)});
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} / ${expected}`);
const nearPoint=(actual,expected)=>near(dist(actual,expected),0);

test('разные купола соприкасаются основаниями выбранных половинок, сохраняя блоки',()=>{
 const parent={...part(1,6,6,3.2),x:2,z:-1},child=part(2,8,2,4.7);
 for(const bearing of [-157,-92,-27,0,42,112,179]){
  const placed=placeFreeSide(parent,child,bearing),link=placed.link;
  assert.equal(placed.joint,'free');
  assert.equal(facePairs(parent,placed).length,0);
  assert.equal(link.parent,parent.id);assert.equal(link.child,child.id);
  const a=parent.local.faces[link.parentFace],b=placed.local.faces[link.childFace];
  assert.equal(a.kind,'half');assert.equal(b.kind,'half');
  near(dot(a.n,b.n),-1);
  for(const [p,f] of [[parent,a],[placed,b]]){
   const base=f.p.filter(v=>Math.abs(v[1])<1e-8);
   assert.equal(base.length,2);
   nearPoint(world(p,mean(base)),link.anchor)
  }
  near(planGap(parent.local.floor.map(v=>world(parent,v)),placed.local.floor.map(v=>world(placed,v))),0);
  for(const [i,f] of placed.local.faces.entries()){
   const original=child.local.faces[i];
   assert.equal(f.kind,original.kind);
   for(const [k,v] of f.p.entries()){
    const next=(k+1)%f.p.length;
    near(dist(v,f.p[next]),dist(original.p[k],original.p[next]));
    near(v[1],original.p[k][1])
   }
  }
  assert.deepEqual([placed.w,placed.l,placed.h],[8,2,4.7])
 }
});

test('отрицательная глубина раздвигает, положительная сближает по свободному азимуту',()=>{
 const a=part(1,6,6,3.2),b=part(2,7,5,4.2),bearing=37;
 const start=placeFreeSide(a,b,bearing);
 const floor=p=>p.local.floor.map(v=>world(p,v));
 assert.ok(planGap(floor(a),floor(placeFreeSide(a,{...b,depth:-2.4},bearing)))>0);
 assert.ok(planGap(floor(a),floor(placeFreeSide(a,{...b,depth:2.4},bearing)))<0);
 for(const [depth,offset] of [[2.3,-1.7],[-2.4,1.9],[100,-50]]){
  const next=placeFreeSide(a,{...b,depth,offset},bearing),d=sub(xyz(next),xyz(start));
  assert.equal(next.link.depth,depth);
  assert.equal(next.link.offset,offset);
  near(dot(d,start.link.normal),-depth);
  near(dot(d,start.link.tangent),offset);
  near(Math.atan2(start.link.normal[2],start.link.normal[0])*180/Math.PI,bearing);
  assert.deepEqual(next.local,start.local)
 }
});

test('дочерняя ветвь следует за переносом своего родителя',()=>{
 const root=part(1,6,6,3.2),a=part(2,7,5,4.2),b={...part(3,4,8,2.1),depth:-1.6,offset:2};
 const parent=placeFreeSide(root,a,-15),child=placeFreeSide(parent,b,90);
 const moved=placeFreeSide(root,{...a,depth:2.3,offset:-.9},-15);
 const grandchild=placeFreeSide(moved,b,90),shift=sub(xyz(moved),xyz(parent));
 nearPoint(sub(xyz(grandchild),xyz(child)),shift);
 nearPoint(sub(grandchild.link.anchor,child.link.anchor),shift);
 nearPoint(sub(grandchild.link.nominal,child.link.nominal),shift);
 nearPoint(xyz(root),[0,0,0]);
 nearPoint(sub(xyz(grandchild),grandchild.link.nominal),
  add(mul(grandchild.link.normal,-b.depth),mul(grandchild.link.tangent,b.offset)))
});

test('верхний купол следует вертикальной глубине и свободному горизонтальному азимуту',()=>{
 const a={...part(1,6,6,3.2),x:.6,y:1.2,z:-1.3},b=part(2,2.4,2.1,3.8),bearing=123;
 const start=placeFreeTop(a,b,bearing);
 near(start.y,4.55);
 assert.ok(a.local.faces[start.link.parentFace].n[1]>.8);
 assert.equal(start.local.faces[start.link.childFace].kind,'half');
 for(const [request,offset] of [[-.8,.2],[1.7,-2.4],[100,4]]){
  const next=placeFreeTop(a,{...b,depth:request,offset},bearing);
  const depth=Math.min(request,start.y),movement=sub(xyz(next),xyz(start));
  assert.equal(next.link.floorLimited,depth<request);
  near(next.link.requestedDepth,request);near(next.link.depth,depth);
  near(dot(movement,[0,1,0]),-depth);
  near(dot(movement,[Math.cos(bearing*Math.PI/180),0,Math.sin(bearing*Math.PI/180)]),offset);
  assert.deepEqual(next.local,start.local);
  assert.ok(next.y>=0)
 }
});
