import test from 'node:test';
import assert from 'node:assert/strict';
import {preset,addWings,syncWings,layout} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';
function pair(){
 const c=preset('row',1,true);c.strictPanels=c.shedCrown=true;c.stock={width:95,depth:45};
 addWings(c,1);return c
}
test('paired wings produce a closed mirrored final frame',()=>{
 const m=buildFrame(pair()),pts=m.faces.flatMap(f=>f.p);
 assert.ok(m.strictPanels.complete&&pts.length);
 assert.equal(m.rails.validation.invalid+m.rails.validation.clashes,0);
 for(const [x,y,z] of pts)assert.ok(pts.some(([a,b,c])=>Math.hypot(a+x,b-y,c-z)<1e-6))
});
test('both directions of paired editing reflect the full wings',()=>{
 const c=pair();
 for(const n of c.nodes.slice(1)){
  Object.assign(n,{w:5.2,h:3.6,shiftX:.45,shiftZ:.35,bearing:35});syncWings(c,n);
  const [,a,b]=layout(c);assert.equal(a.x,-b.x);assert.equal(a.z,b.z);
  assert.equal(a.w,b.w);assert.equal(a.h,b.h)
 }
});
test('reset tower shifts returns to original shared ring',()=>{
 const c=preset('temple',2,true);c.strictPanels=c.shedCrown=true;
 const t=autoTower(c),n=t.nodes[1],p=layout(t)[1];
 n.shiftX=.2;n.shiftZ=-.3;const q=layout(t)[1];
 assert.ok(Math.abs(q.x-p.x-.2)<1e-7&&Math.abs(q.z-p.z+.3)<1e-7);
 n.shiftX=n.shiftZ=0;assert.equal(buildFrame(t).seams,5)
});
