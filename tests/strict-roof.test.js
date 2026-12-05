import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {layout,contours} from '../src/composition.js';
import {sourceBody,measureBodies} from '../src/free-exterior.js';
import {strictLocalFamily,classifyPanels} from '../src/strict-panels.js';
import {planStrictRoof} from '../src/strict-roof.js';
import {analyzeDrainage} from '../src/roof-drainage.js';
import {mean,dist,dot,sub} from '../src/geometry.js';
const key=p=>p.map(x=>Math.round(x/1e-7)).join('/');
function matching(demo){
 const {c}=makeDemo(demo);c.strictPanels=true;c.stock={width:95,depth:45};const [base,child]=layout(c),seat=base.local.faces[child.link.parentFace].p;
 const span=k=>Math.max(...seat.map(q=>q[k]))-Math.min(...seat.map(q=>q[k]));
 Object.assign(c.nodes[1],{w:span(0),l:span(2),depth:child.y-mean(seat)[1]});
 return c
}
test('an exactly seated cap uses 11 planar pentagons and one open shared ring on a flat or sloping parent roof',()=>{
 for(const scene of ['lantern','rain']){
  const c=matching(scene),parts=layout(c),bodies=parts.map(sourceBody),hostFace=bodies[0][parts[1].link.parentFace],before=structuredClone(bodies[0]);
  const fit=planStrictRoof(parts,bodies,contours);assert.ok(fit);assert.deepEqual(fit.bodies[0],before);
  const upper=fit.bodies[1].filter(f=>!f.bottom);assert.equal(upper.length,11);
  const originalTop=Math.max(...bodies[1].flatMap(f=>f.p.map(p=>p[1])));
  assert.ok(Math.abs(Math.max(...upper.flatMap(f=>f.p.map(p=>p[1])))-originalTop)<1e-8);
  assert.ok(Math.abs(fit.info.topGrade-.05)<1e-8);
  const counts=new Map();
  for(const f of upper){
   assert.equal(strictLocalFamily(f),'pent');
   for(const [i,p] of f.p.entries()){
    assert.ok(Math.abs(dot(sub(p,f.p[0]),f.n))<1e-8,'planarity');
    const k=[key(p),key(f.p[(i+1)%5])].sort().join('|');counts.set(k,(counts.get(k)??0)+1)
   }
  }
  for(const [i,p] of hostFace.p.entries()){
   const k=[key(p),key(hostFace.p[(i+1)%5])].sort().join('|');
   assert.equal(counts.get(k),1);counts.delete(k)
  }
  for(const n of counts.values())assert.equal(n,2,'open edge inside cap');
  const m=measureBodies(parts,fit.bodies,[{a:parts[1].id,b:parts[0].id,kind:'touch'}],contours);
  assert.ok(!m.faces.some(f=>f.faceKey===hostFace.faceKey||f.faceKey.endsWith('crown-base')));
  assert.ok([...classifyPanels(m).values()].every(f=>f.allowed));
  assert.equal(m.seams,5);
  assert.equal(analyzeDrainage(m).counts.problemFaces,0)
 }
});
test('existing lantern, displaced bases and unsuitable fabrications do not move or fabricate the child',()=>{
 for(const variant of ['original','side','gap','yaw','short','manual']){
  const c=variant==='original'?makeDemo('lantern').c:matching('lantern'),n=c.nodes[1];
  if(variant==='side')n.offset=.3;if(variant==='gap')n.depth=-.1;if(variant==='yaw')n.bearing=30;
  if(variant==='short')n.h=.65;if(variant==='manual')n.parentFace=0;
  const ps=layout(c),bodies=ps.map(sourceBody),pose=[ps[1].x,ps[1].y,ps[1].z];
  assert.equal(planStrictRoof(ps,bodies,contours),null,variant);
  assert.equal(dist(pose,[ps[1].x,ps[1].y,ps[1].z]),0)
 }
});
