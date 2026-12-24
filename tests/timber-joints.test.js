import test from 'node:test';
import assert from 'node:assert/strict';
import {cross,dot,mean,sub} from '../src/geometry.js';
import {timberAssembly} from '../src/timber-assembly.js';
import {fitTimberJoints} from '../src/timber-joints.js';
import {buildSaucer} from '../src/timber-saucer.js';

function verify(r){
 const {surfaces,pieces,valid}=r.solid,vertices=surfaces.flat(),center=mean(vertices);
 assert.ok(valid);
 assert.equal(pieces[0],surfaces);
 const ends=vertices.map(p=>dot(p,r.frame.u));
 assert.ok(Math.abs(Math.max(...ends)-Math.min(...ends)-r.length)<1e-8);
 const edges=new Map();
 const key=p=>p.map(x=>Math.round(x*1e7)).join(',');
 for(const face of surfaces){
  const [a,b,c]=face,n=cross(sub(b,a),sub(c,a));
  assert.ok(dot(n,sub(a,center))>1e-12,r.id);
  assert.ok(vertices.every(p=>dot(n,sub(p,a))<1e-8));
  for(const [i,p] of face.entries()){
   const edge=[key(p),key(face.at(i-1))].sort().join('/');
   edges.set(edge,(edges.get(edge)??0)+1);
  }
 }
 assert.ok([...edges.values()].every(count=>count===2));
}

test('two matching mitres extend the outer arris, a joist stops on the inside face',()=>{
 const b=timberAssembly();
 const rim=b.beam([0,0,0],[2,0,0],.2,.3,'base','ring');
 b.beam([2,0,0],[2,0,2],.2,.3,'base','ring');
 const joist=b.beam([1,0,0],[1,0,1.5],.1,.2,'base','joist');
 const {beams}=b.finish();
 assert.deepEqual(fitTimberJoints(beams),{fitted:3,unresolved:[]});
 assert.ok(Math.abs(rim.length-2.1)<1e-8);
 assert.ok(Math.abs(joist.length-1.4)<1e-8);
 beams.forEach(verify);
});

test('through-crossings stay unresolved and existing solids stay untouched',()=>{
 const b=timberAssembly();
 b.beam([-1,0,0],[1,0,0],.1,.1,'wood','a');
 b.beam([0,0,-1],[0,0,1],.1,.1,'wood','b');
 b.edge([1,0,0],[2,0,0],[0,1,0]);
 const {beams}=b.finish(),saved=beams[2].solid;
 const {fitted,unresolved}=fitTimberJoints(beams);
 assert.equal(fitted,0);
 assert.equal(unresolved.length,1);
 assert.equal(beams[2].solid,saved);
});

test('saucer direct beams remain convex and closed at extreme proportions',()=>{
 for(const diameter of [8,12])for(const height of [3.6,6.4]){
  const b=timberAssembly();
  buildSaucer({diameter,height,profile:'radial'},b);
  const rails=b.finish().beams.filter(r=>!r.solid);
  assert.deepEqual(fitTimberJoints(rails).unresolved,[]);
  rails.filter(r=>r.solid).forEach(verify);
 }
});
