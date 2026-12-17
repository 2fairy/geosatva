import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {weave} from '../src/room-weave.js';

test('background and fallback material tiles preserve the original procedural samples',async()=>{
 const tile=weave(512);
 assert.equal(createHash('sha256').update(tile).digest('hex'),'aabc4db05fbc68a0dfc0f36ef7af90f80cc2ec1e09175037a04b89aa1078dcd4');
 const {prepareTile}=await import('../src/hd6-surfaces.js');
 const failed={terminate(){this.closed=true}};
 const blocked=prepareTile(()=>failed);
 failed.onerror({preventDefault(){}});
 await blocked;
 assert.ok(failed.closed);
 let opened=0;
 const job={terminate(){this.closed=true}};
 const run=()=>{opened++;return job};
 const a=prepareTile(run),b=prepareTile(run);
 job.onmessage({data:tile});
 await Promise.all([a,b]);
 await prepareTile(run);
 assert.equal(opened,1);
 assert.ok(job.closed);
});
