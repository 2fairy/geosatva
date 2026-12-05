import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyPanels,strictLocalFamily} from '../src/strict-panels.js';
import {contours,exterior,layout,preset} from '../src/composition.js';
const n=[0,0,1],p=(x,y)=>[x,y,0],regular=k=>Array.from({length:k},(_,i)=>p(Math.cos(2*Math.PI*i/k),Math.sin(2*Math.PI*i/k)));
function inspect(polys,extra={},parts=[],edgeChange=x=>x){
 const faces=polys.map(r=>({n,faceKey:'1/0/0',id:1,p:r,...extra}));
 return classifyPanels({faces,parts,edges:edgeChange(contours(faces))}).get('1/0/0');
}
test('genuine convex pentagons and hexagons are allowed, including coplanar split cells with one outer outline',()=>{
 for(const sides of [5,6]){
  const ring=regular(sides),result=inspect([ring.slice(0,3),[ring[0],...ring.slice(2)]]);
  assert.equal(result.allowed,true);assert.equal(result.corners,sides);
 }
 const square=[p(0,0),p(.5,0),p(1,0),p(1,1),p(.5,1),p(0,1)];
 assert.deepEqual([inspect([square]).allowed,inspect([square]).corners],[false,4]);
 assert.equal(inspect([regular(3)],{kind:'half'}).allowed,false);
 assert.equal(strictLocalFamily({p:regular(5),n}),'pent');
 assert.equal(strictLocalFamily({p:square,n}),null);
});
test('folds, self-crossing stars, concavity, disconnected and missing contours fail closed',()=>{
 const folded=regular(6);folded[2][2]+=.01;
 const r=regular(5);const star=[r[0],r[2],r[4],r[1],r[3]];
 for(const face of [star,folded,[p(0,0),p(2,0),p(2,2),p(1,1),p(0,2)]]){
  assert.equal(inspect([face]).allowed,false)
 }
 assert.equal(inspect([r,r.map(([x,y])=>p(x+5,y))]).allowed,false);
 assert.equal(inspect([r],{},[],x=>x.slice(1)).allowed,false);
});
test('a ground trapezoid must trace to an actual bisected original; a rectangle, shallow trim or raised quadrilateral never passes',()=>{
 const full=[p(-2,0),p(-1,-1),p(1,-1),p(2,0),p(1,1),p(-1,1)];
 const half=[p(-2,0),p(2,0),p(1,1),p(-1,1)];
 assert.equal(inspect([half],{kind:'half'}).allowed,false);
 assert.deepEqual([inspect([half],{sourcePanel:full}).family,inspect([half],{sourcePanel:full}).corners],['half',4]);
 const parts=[{id:1,x:0,y:0,z:0,local:{faces:[{kind:'half',p:half}]}}];
 assert.equal(inspect([half],{},parts).allowed,true);
 assert.equal(inspect([[p(-1.9,0),...half.slice(1)]],{},parts).allowed,false);
 const rectangle=[p(-1,0),p(1,0),p(1,1),p(-1,1)];
 assert.equal(inspect([rectangle],{sourcePanel:full}).allowed,false);
 assert.equal(inspect([half],{sourcePanel:full.map(v=>v[1]<0?p(v[0],-2):v)}).allowed,false);
 assert.equal(inspect([half.map(([x,y])=>p(x,y+.4))],{sourcePanel:full}).allowed,false);
});
test('all native dome panels survive at base and enlarged dimensions, including recognisable ground halves',()=>{
 for(const [w,l,h] of [[6,6,3.2],[15,11,6]]){
  const c=preset('row',1,true);Object.assign(c.nodes[0],{w,l,h});
  const m=exterior(layout(c)),r=[...classifyPanels(m).values()];
  assert.equal(r.length,m.faces.length);assert.ok(r.every(p=>p.allowed));
  assert.ok(r.filter(p=>p.family==='half').length>=5)
 }
});
