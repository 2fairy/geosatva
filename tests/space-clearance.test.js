import test from 'node:test';
import assert from 'node:assert/strict';
import {circulation,floorSweep} from '../src/space-circulation.js';
import {rect} from '../src/space-footprint.js';

const plan={entry:[0,1.1],width:.85,bands:{standing:[[-2,-2],[2,-2],[2,2],[-2,2]]}};
test('a blind room behind a continuous service wall cannot count as accessible area',()=>{
 const walk=circulation(plan,{occupied:[[-2,2,-1,-.90]]});
 assert.equal(walk.voids.length,1);
 assert.ok(Math.abs(walk.enclosed-4)<.001);
 assert.ok(walk.voids[0].center[1]<-1);
 assert.ok(walk.unusable);
});
test('a continuous opening restores the room and narrow reachable edges are separate',()=>{
 const open=circulation(plan,{occupied:[[-2,-.55,-1,-.9],[.55,2,-1,-.9]]});
 assert.equal(open.enclosed,0);
 assert.equal(open.unusable,false);
 assert.ok(open.reachable>14);
 const seam=circulation(plan,{occupied:[[-2,2,-1.975,-1.85]]});
 assert.equal(seam.unusable,false);
 assert.ok(seam.pockets>0);
});
test('a remote pocket connected only through a slot is also refused',()=>{
 const slot=circulation(plan,{occupied:[[-2,-.15,-1,-.9],[.15,2,-1,-.9]]});
 assert.equal(slot.enclosed,0);
 assert.ok(slot.stranded>.1);
 assert.equal(slot.unusable,true);
});
test('a passage exactly one person wide survives changing the domestic wall layout',()=>{
 for(const width of [.85,.9,1]){
  const sweep=floorSweep({...plan,width});
  const hall=w=>({occupied:[[-2,-w/2,-1,-.9],[w/2,2,-1,-.9]]});
  const first=sweep(hall(width));
  assert.equal(first.unusable,false);
  assert.equal(sweep(hall(width-.051)).unusable,true);
  assert.deepEqual(sweep(hall(width)),first);
 }
});
test('rotated obstacles retain the original 50 mm cell coverage at a re-entrant crease',()=>{
 const standing=[[-2,-2],[-.7,-2.36],[.05,-1.64],[.83,-2.1],[2.12,-1.89],[2,1.82],[0,2.4],[-1.93,2.11]];
 const layout={occupied:[[-.2,.2,-.7,.1]],
  shapes:[rect(1.05,.28,.59,.65,1.11).shape,rect(-1.04,.47,.55,.46,-2.007).shape]};
 // Reference counts from the cell-by-cell scan including a non-grid entry.
 for(const [width,open,missed,strips] of [[.85,2688,3705,112],[.9,2661,3736,145],[1,2642,3755,146]]){
  const sweep=floorSweep({entry:[.037,1.28],width,bands:{standing}});
  const walk=sweep(layout);
  assert.equal(Math.round(walk.reachable/walk.step**2),open);
  assert.equal(Math.round(walk.pockets/walk.step**2),missed);
  assert.equal(walk.strips.length,strips);
  sweep({occupied:[]});
  assert.deepEqual(sweep(layout),walk);
 }
});
