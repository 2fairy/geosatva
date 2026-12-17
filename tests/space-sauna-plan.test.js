import test from 'node:test';
import assert from 'node:assert/strict';
import {rect} from '../src/space-footprint.js';
import {pointInside} from '../src/space-contours.js';
import {saunaGeometry,saunaTouch,saunaView} from '../src/space-sauna-plan.js';

for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI/6,-Math.PI/6,.683])test('sauna walk, view and drawing share the rotated cabin · '+yaw,()=>{
 const s={...rect(-1.73,2.38,2.1,1.84,yaw),h:2.25};
 const at=(u,v)=>[s.x+s.u*u+s.v*v,s.z-s.v*u+s.u*v];
 const {outer,benches,seats,door,heater,guard}=saunaGeometry(s);
 assert.ok(Math.abs(Math.hypot(door[0][0]-door[1][0],door[0][1]-door[1][1])-.8)<1e-8);
 for(const [i,p] of outer.entries())assert.ok(Math.hypot(p[0]-s.shape[i][0],p[1]-s.shape[i][1])<1e-8);
 for(const board of [...benches,heater,guard])assert.ok(board.every(p=>pointInside(outer,...p)));
 assert.ok(seats.every(p=>pointInside(benches[0],...p)&&saunaTouch(s,...p)));
 for(const u of [-.155,0,.155])for(let i=0;i<=60;i++)
  assert.ok(!saunaTouch(s,...at(u,1.57*i/60)));
 for(const p of [[0,-.55],[-.5,.36],[.66,.35],[.88,.84],[-1.02,-.16]])assert.ok(saunaTouch(s,...at(...p),.02));
 // Corners sawn off the benches remain usable.
 assert.ok(!saunaTouch(s,...at(.935,-.325),.01));
 const threshold=at(0,.865);
 assert.ok(!saunaTouch(s,...threshold,.24));
 assert.ok(saunaTouch(s,...threshold,.24,.5));
 assert.ok(saunaTouch(s,...threshold,.24,0));
 assert.ok(!saunaTouch(s,...at(0,1.57),.24,0));
 const {eye:[x,,z],target:[u,,v]}=saunaView(s);
 assert.ok(!saunaTouch(s,x,z)&&pointInside(outer,x,z));
 assert.ok(pointInside(benches[0],u,v));
 s.open=0;
 assert.ok(saunaTouch(s,...threshold));
 const {leaves}=saunaGeometry(s);
 assert.deepEqual(leaves[0][0],leaves[1][0]);
});
