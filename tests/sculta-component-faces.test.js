import test from 'node:test';
import assert from 'node:assert/strict';
import {triangulateFace} from '../scripts/component-faces.mjs';
import parts from '../src/sculta-parts.js';

test('a recessed Sculta face keeps the notch and its winding in all three projections',()=>{
 const outline=[[0,0],[4,0],[4,4],[3,4],[3,1],[1,1],[1,4],[0,4]];
 for(const axis of [0,1,2])for(const direction of [1,-1]){
  const points=outline.flatMap(([u,v])=>{
   const p=[u,v];p.splice(axis,0,1+.2*u-.1*v);return p;
  });
  const face=outline.map((_,i)=>direction>0?i:outline.length-i-1);
  const indices=triangulateFace(points,face);
  assert.equal(indices.length,18);
  let area=0;
  for(let i=0;i<indices.length;i+=3){
   const [a,b,c]=indices.slice(i,i+3).map(j=>outline[j]);
   const signed=((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2;
   assert.ok(signed*direction>0);
   const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3;
   assert.ok(x<1||x>3||y<1);
   area+=signed;
  }
  assert.equal(area,direction*10);
 }
});

test('baked planter has a closed oriented wall and a single recessed floor',()=>{
 const {indices,points}=parts.planter;
 const edges=new Set();
 let soil=0;
 for(let i=0;i<indices.length;i+=3){
  const tri=indices.slice(i,i+3);
  for(let j=0;j<3;j++){
   const key=tri[j]+','+tri[(j+1)%3];
   assert.ok(!edges.has(key));edges.add(key);
  }
  if(tri.every(j=>points[3*j+1]===.4725)){
   const [[x,,z],[u,,v],[a,,b]]=tri.map(j=>points.slice(3*j,3*j+3));
   const area=((v-z)*(a-x)-(u-x)*(b-z))/2;
   assert.ok(area>0);soil+=area;
  }
 }
 for(const key of edges)assert.ok(edges.has(key.split(',').reverse().join(',')));
 assert.ok(Math.abs(soil-16*.867**2*Math.sin(Math.PI/16))<1e-5);
});

test('a convex quad keeps the Sculta diagonal and collapsed faces fail the bake',()=>{
 const points=[0,0,0,1,0,0,1,1,0,0,1,0,2,0,0];
 assert.deepEqual(triangulateFace(points,[0,1,2,3]),[0,1,2,0,2,3]);
 for(const f of [[0,1,4],[0,1,2,0],[0,8,2],[0,2,1,3]])assert.throws(()=>triangulateFace(points,f));
});

test('turned bath jug, bottle, stopper and cup have closed, consistently oriented rims',()=>{
 for(const id of ['flask','stopper','tumbler','bathPitcher']){
  const {indices,points}=parts[id];
  const edges=new Set(),y=new Set();
  for(let i=0;i<indices.length;i+=3){
   for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3];
    assert.notEqual(a,b);y.add(points[a*3+1]);
    assert.ok(!edges.has(a+','+b));edges.add(a+','+b);
   }
  }
  assert.ok(y.size>=5);
  for(const key of edges)assert.ok(edges.has(key.split(',').reverse().join(',')));
  assert.equal(Math.max(...y)-Math.min(...y),1);
 }
});
