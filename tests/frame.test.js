import test from 'node:test';
import assert from 'node:assert/strict';
import {preset} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const model=(dims={},stock={},type='row')=>{const c=preset(type,type==='row'?1:4);c.stock=stock;for(const n of c.nodes)Object.assign(n,dims);return buildFrame(c)};
test('flat roofs can have positive residual wood and still collide elsewhere',()=>{
 const full=model(),flat=model({h:1});near(full.rails.summaries.all.minRemaining,28.0221,.01);
 assert.equal(full.rails.validation.clashes+full.rails.validation.invalid+full.rails.validation.noContact,0);
 assert.ok(flat.rails.summaries.all.minRemaining>0);assert.ok(flat.rails.validation.clashes>0);
});
test('four-dome seam profiles break through the blank; compensation restores the target depth',()=>{
 const initial=model({}, {},'court'),solved=model({}, {compensate:true},'court');
 assert.equal(initial.rails.validation.affectedSeams,16);assert.equal(initial.rails.validation.invalid,16);
 assert.ok(initial.rails.validation.noContact>0);
 assert.equal(solved.rails.validation.invalid+solved.rails.validation.clashes+solved.rails.validation.noContact,0);
 near(solved.rails.summaries.all.minRemaining,45);assert.deepEqual(initial.joints,solved.joints);
 assert.ok(solved.rails.validation.groundCuts>0);
 for(const r of solved.rails.rails){assert.ok(r.stockLength>0);
  for(const p of r.solid.surfaces.flat())assert.ok(p[1]>=-1e-7);
  for(const p of [...r.solid.endAPlanes,...r.solid.endBPlanes]){assert.ok(Number.isFinite(p.miter+p.tilt));if(p.neighbour!==null)assert.ok(p.contactArea>0&&p.contactArea<=p.area+1e-6)}
 }
});
test('repeated cells and uniform magnification apply different stock factors',()=>{
 const scaled=model({size:3,growth:'scale'},{proportional:true}),added=model({size:3},{proportional:true});
 near(scaled.rails.summaries.all.width,285);near(scaled.rails.summaries.all.depth,135);
 assert.ok(added.rails.summaries.all.scale<1.2);assert.ok(added.rails.summaries.all.scale>.8)
});
test('narrow footprint, high and long forms return diagnosed finite geometry',()=>{
 for(const dim of [{w:1},{w:.1,h:9,l:.5},{w:12,h:.1,l:16},{w:4,h:9,l:12,bays:5}]){
  const m=model(dim);assert.equal(m.rails.rails.length,m.edges.length);assert.ok(m.rails.rails.every(r=>Number.isFinite(r.width+r.depth)));
  if(dim.w===1)assert.ok(m.rails.validation.invalid>0);
  for(const r of m.rails.rails){if(!r.solid.valid){assert.equal(r.solid.surfaces.length,0);continue}
   assert.ok(r.solid.surfaces.flat(2).every(Number.isFinite))
  }
 }
});
test('convex SAT rejects a rotated near-miss even when bounding boxes overlap',()=>{
 const solid=(cx,cz)=>{const cs=Math.SQRT1_2,p=[];for(const z of [-.1,.1])for(const y of [0,.5])for(const x of [-2,2])p.push([cx+(x-z)*cs,y,cz+(x+z)*cs]);
  const faces=[[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[0,4,5,1],[2,3,7,6]].map(face=>face.map(i=>p[i]));return {valid:true,pieces:[faces],surfaces:faces}};
 const rails=[{a:[0,0,0],b:[2,0,2]},{a:[1,0,1],b:[3,0,3]}];
 assert.deepEqual(otherRailIntersections(rails,[solid(0,0),solid(.5,-.5)]),[]);
 assert.deepEqual(otherRailIntersections(rails,[solid(0,0),solid(.04,-.04)]),[[0,1]]);
});
