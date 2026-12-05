import test from 'node:test';
import assert from 'node:assert/strict';
import {groundGap,railProblem} from '../src/joint-focus.js';
const part=(x,z)=>({x,y:0,z,local:{floor:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]}});
test('clear distance at ground measures a diagonal corner and a side gap',()=>{
 assert.ok(Math.abs(groundGap(part(0,0),part(4,5))-5)<1e-8);
 assert.equal(groundGap(part(0,0),part(3,.2)),2);
 assert.equal(groundGap(part(0,0),{...part(3,.2),dir:'top'}),null);
});
test('render and inspector both flag insufficient stock and unsupported ends',()=>{
 const r={fit:true,clashes:[],noContact:0,solid:{valid:true}};
 assert.ok(!railProblem(r));assert.ok(railProblem({...r,fit:false}));
 assert.ok(railProblem({...r,solid:{valid:true,endAContact:{contactArea:0}}}));
});
