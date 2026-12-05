import test from 'node:test';
import assert from 'node:assert/strict';
import {planQuarterPosts} from '../src/quarter-posts.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
const eps=1e-6,near=(a,b)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`),stock={width:95,depth:45};
const root={id:1,x:0,y:0,z:0,parent:0,local:{floor:[[-4,0,-4],[-4,0,4],[4,0,4],[4,0,-4]]}};
function timber(x,z,h,slope=0){
 const base=[[-.3,-.25],[.3,-.25],[.3,.25],[-.3,.25]].map(([a,b])=>[x+a,h+a*slope,z+b]);
 const top=base.map(([a,b,c])=>[a,b+.15,c]);
 const surfaces=[base,top.toReversed(),...base.map((a,i)=>[a,top[i],top[(i+1)%4],base[(i+1)%4]])];
 return {a:[x-.3,h,z],b:[x+.3,h,z],owners:[1],solid:{valid:true,surfaces,pieces:[surfaces]}}
}
const model=()=>({parts:[root],rails:{rails:[[2,2],[-2,2],[-2,-2],[2,-2]].map(([x,z])=>timber(x,z,3,.2))}});
test('four feet lie at the plan quarters and bear on the actual sloping undersides',()=>{
 const m=model(),r=planQuarterPosts(m,root,stock);assert.equal(r.status,'placed');assert.equal(r.posts.length,4);
 for(const p of r.posts){
  assert.deepEqual(p.base,p.target);near(p.height,3);near(p.displacement,0);
  near(p.contactFraction,1);near(p.contactArea,stock.width*stock.depth*Math.hypot(1,.2));
  for(const a of p.contactPolygon)near(a[1],3+(a[0]-p.base[0])*.2);
  assert.ok(p.surfaces[0].every(a=>a[1]===0));assert.equal(p.surfaces.length,6);
  assert.equal(otherRailIntersections([],[
   {valid:true,pieces:[p.surfaces],surfaces:p.surfaces},...m.rails.rails.map(rail=>rail.solid)
  ]).length,0)
 }
});
test('a missing landing or an obstructed vertical path omits the whole set',()=>{
 const a=model();a.rails.rails.pop();assert.equal(planQuarterPosts(a,root,stock).reason,'no-four-seats');
 const b=model();b.rails.rails.push({...timber(2,2,1),fit:false});
 const r=planQuarterPosts(b,root,stock);assert.equal(r.reason,'no-four-seats');assert.deepEqual(r.posts,[])
});
test('a shifted set of contacts yields four reflected feet, even when the head heights differ',()=>{
 const m=model();
 m.rails.rails=[[2.4,2.1],[-2.4,2.1],[-2.4,-2.1],[2.4,-2.1]].map(([x,z])=>timber(x,z,z>0?3:2.8));
 const r=planQuarterPosts(m,root,stock);assert.equal(r.posts.length,4);const [a,b,c,d]=r.posts;
 near(a.base[0],-b.base[0]);near(a.base[2],-d.base[2]);near(c.base[0],-d.base[0]);
 assert.ok(a.displacement>0);near(a.height-b.height,0);near(a.height-d.height,.2)
});
test('invalid stock, a branch and an elevated base are ineligible',()=>{
 const m=model();assert.equal(planQuarterPosts(m,root,{width:0}).reason,'stock');
 assert.equal(planQuarterPosts({...m,parts:[root,root]},root).reason,'single-ground-dome');
 assert.equal(planQuarterPosts(m,{...root,y:.3}).reason,'single-ground-dome')
});
test('a stretched 12 × 6 m single dome has four seats on finished rails and keeps its quarter points',async()=>{
 const {makeDemo}=await import('../src/design-state.js'),{buildFrame}=await import('../src/model.js');
 const {c}=makeDemo('extend');Object.assign(c.nodes[0],{w:12,l:6,quarterPosts:true});
 const m=buildFrame(c),r=m.postStudy;assert.equal(r.status,'placed');assert.equal(r.posts.length,4);
 for(const p of r.posts){
  assert.ok(p.displacement<1e-5);assert.ok(p.contactArea>0);assert.ok(m.rails.rails[p.railIndex].solid.valid);
  assert.ok(p.contactFraction>.5&&p.contactFraction<=1+eps);
  assert.equal(p.owner,m.parts[0].id);
 }
});
