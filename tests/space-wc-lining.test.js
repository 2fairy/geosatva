import test from 'node:test';
import assert from 'node:assert/strict';
import {area,cutBox} from '../src/space-contours.js';
import {fitWCWall,wcLocal,wcNiche} from '../src/space-wc-lining.js';
import {rect} from '../src/space-footprint.js';

const plan={shell:{floor:[[-4,-3],[0,-4],[4,-3],[4,3],[0,4],[-4,3]]}};
test('the opening on each plan follows the WC shelf span and stays inside the fitted return',()=>{
 for(const side of [0,-1,1]){
  const q=side?rect(side*2,0,1.9,1.25):{...rect(0,-2,1.9,1.25),radial:true};
  assert.deepEqual(wcNiche(q),[]);
  Object.assign(q,fitWCWall(plan,q));
  const local=wcNiche(q).map(p=>wcLocal(q,p));
  const span=local.map(p=>side?p[1]:p[0]),end=side?q.w/2:q.d/2;
  const depth=local.map(([x,z])=>(side?x*side:-z)-end);
  assert.ok(Math.abs(Math.max(...span)-Math.min(...span)-(side?.525:.897))<1e-8);
  assert.ok(Math.abs(Math.min(...depth)+.065)<1e-8);
  assert.ok(Math.max(...depth)>.3);
 }
});
test('a radial WC follows both creases of the dome instead of stopping at a rectangular back',()=>{
 const q={...rect(0,-2,2,1),radial:true};
 const f=fitWCWall(plan,q);
 assert.equal(f.side,0);
 assert.equal(f.builtInShape.length,5);
 assert.ok(f.builtInShape.some(([x,z])=>x===0&&z===-4));
 assert.equal(area(f.serviceShape),2.75);
 assert.equal(area(f.builtInShape),area(q.shape)+area(f.serviceShape));
});
test('mirrored end walls keep the entry aisle, extending only the outside end',()=>{
 for(const s of [-1,1]){
  const q=rect(s*2,0,2,1);
  const f=fitWCWall(plan,q);
  assert.equal(f.side,s);
  assert.equal(area(f.serviceShape),1);
  assert.equal(area(f.builtInShape),3);
  assert.ok(f.serviceShape.every(([x,z])=>s*x>=3&&Math.abs(z)<=.5));
  assert.deepEqual(fitWCWall({},q).builtInShape,q.shape);
 }
});
test('the sloping end follows the opening frame, without cutting the WC or closing the approach',()=>{
 const room={...plan,opening:{returns:[[-.85,3.2],[.85,3.2]]}};
 for(const side of [-1,1]){
  const q=rect(side*1,1.5,2,1,-side*Math.PI/2),fit=fitWCWall(room,q);
  assert.ok(fit.bevel);
  assert.deepEqual(fit.bevel.corner,[side,q.d/2]);
  assert.deepEqual(fit.bevel.edge,wcLocal(q,room.opening.returns[side>0?1:0]));
  assert.ok(Math.abs(area(fit.builtInShape)-area(q.shape)-area(fit.serviceShape))<1e-8);
  assert.ok(area(fit.serviceShape)>.5);
  assert.ok(area(cutBox(fit.builtInShape,[-.85,.85,3.2,5]))<1e-8);
  assert.ok(fit.serviceShape.some(([x,z])=>Math.abs(z+Math.abs(x)/4-4)<1e-8));
 }
});
