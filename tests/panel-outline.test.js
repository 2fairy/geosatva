import test from 'node:test';
import assert from 'node:assert/strict';
import {cornerFamily,transitionInventory} from '../src/panel-outline.js';
const n=[0,0,1],p=(x,y)=>[x,y,0],ring=k=>Array.from({length:k},(_,i)=>p(Math.cos(i*2*Math.PI/k),Math.sin(i*2*Math.PI/k)));
test('only actual convex planar corners count in the joint inventory',()=>{
 assert.equal(cornerFamily(ring(5),n),'pent');assert.equal(cornerFamily(ring(6).reverse(),n),'hex');
 assert.equal(cornerFamily([p(0,0),p(.5,0),p(1,0),p(1,1),p(0,1)],n),'other');
 const folded=ring(5);folded[3][2]+=.01;assert.equal(cornerFamily(folded,n),'other');
 const concave=[p(0,0),p(2,0),p(2,2),p(1,1),p(0,2)];assert.equal(cornerFamily(concave,n),'other');
});
test('a split hexagon contributes one panel to the selected pair',()=>{
 const r=ring(6),f={kind:'transition',owners:[7,3],n,faceKey:'join'};
 const faces=[{...f,p:r.slice(0,4)},{...f,p:[r[3],r[4],r[5],r[0]]}];
 const edges=r.map((a,i)=>({a,b:r[(i+1)%6],signature:'join'}));
 const result=transitionInventory({faces,edges});assert.deepEqual(result.byJoint.get('3/7'),{hex:1,pent:0,other:0});
 assert.deepEqual(result.total,result.byJoint.get('3/7'))
});
