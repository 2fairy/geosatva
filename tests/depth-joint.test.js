import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,layout,exterior} from '../src/composition.js';
import {dot,sub} from '../src/geometry.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function check(c){
 const m=exterior(layout(c));
 for(const f of m.faces){
  assert.equal(f.p.length,f.kind==='hex'?6:5);
  for(const p of f.p)near(dot(f.n,sub(p,f.p[0])),0)
 }
 for(const j of m.joints)assert.ok(j.error<1e-7);
 for(const e of m.edges){
  if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2)
 }
 return m
}
test('глубина стыка двух куполов вычитается из габарита в метрах',()=>{
 const c=preset('row',2);
 for(const d of [0,.15,1.35,3.8,4]){
  c.nodes[1].depth=d;const m=check(c);
  near(m.dim.w,12-d);near(m.dim.h,3.2);near(m.dim.l,6);
  near(m.parts[1].jointDepth.applied,d);near(m.parts[1].assembledDimensions.w,6-d/2);
  assert.equal(m.joints.length,1);assert.equal(m.faces.length,50)
 }
 c.nodes[1].depth=100;const part=check(c).parts[1];near(part.jointDepth.applied,part.jointDepth.max);
 c.nodes[1].depth=0;near(check(c).dim.w,12)
});
test('два независимых сближения в ряду дают сумму, остальные купола не сжимаются',()=>{
 const c=preset('row',4);c.nodes[1].depth=1.5;c.nodes[2].depth=2;
 const m=check(c);near(m.dim.w,24-3.5);
 assert.equal(m.joints.length,3);near(m.parts.at(-1).assembledDimensions.w,6)
});
test('у двора каждая ветвь допускает сближение, все родительские проёмы остаются целыми',()=>{
 const c=preset('court',4),base=check(c);
 for(let i=1;i<4;i++){
  c.nodes[i].depth=1.25;const m=check(c);
  near(m.parts[i].jointDepth.applied,1.25);
  assert.ok(m.parts[i].assembledDimensions.w<base.parts[i].assembledDimensions.w-1e-5||
   m.parts[i].assembledDimensions.l<base.parts[i].assembledDimensions.l-1e-5);
  assert.deepEqual(m.parts[0].local.faces,base.parts[0].local.faces);
  for(const d of m.parts.slice(1))assert.ok(m.joints.some(j=>j.a===d.id&&j.b===d.parent));
  c.nodes[i].depth=0
 }
 c.nodes[1].depth=.8;c.nodes[2].depth=1.1;c.nodes[3].depth=1.4;
 const m=check(c);for(const d of m.parts.slice(1))near(d.jointDepth.applied,c.nodes.find(n=>n.id===d.id).depth)
});
