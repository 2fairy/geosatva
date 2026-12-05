import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,layout,exterior} from '../src/composition.js';
import {sub,dot} from '../src/geometry.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' / '+b);
function verify(m){
 for(const f of m.faces){assert.equal(f.p.length,f.kind==='hex'?6:5);for(const v of f.p)near(dot(f.n,sub(v,f.p[0])),0)}
 for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-7)assert.equal(e.signature.split(',').length,2)
}
test('moving an adjacent centre forward and backward keeps its full portal and floor',()=>{
 const c=preset('row',2);c.nodes[1].depth=4;
 for(const offset of [-.65,.65,0,500]){
  c.nodes[1].offset=offset;const m=exterior(layout(c)),[a,b]=m.parts;
  const {applied,max}=b.jointOffset;near(applied,Math.min(offset,max));near(b.z-a.z,applied);near(m.dim.w,8);
  assert.equal(m.joints.length,1);near(m.joints[0].error,0);verify(m)
 }
});
test('a closed courtyard can stagger its rows without opening the other portals',()=>{
 const c=preset('court',4);c.nodes[1].offset=.8;
 const m=exterior(layout(c));assert.equal(m.joints.length,4);assert.equal(m.parts[1].jointOffset.shared,true);
 near(m.parts[1].z-m.parts[0].z,.8);verify(m)
});
