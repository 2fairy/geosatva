import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';
import {frameStudy} from '../src/frame-study.js';
import {dot,sub} from '../src/geometry.js';

test('Duet uses one stock size and seats incoming rails on both sides of the valley',()=>{
 // Preserve the independent mass reference for the original roof without a wall belt.
 const config=autoTower({...makeDesign('duet'),skirtHeight:0,autoSkirt:false});
 assert.equal(config.stock.compensate,false);
 const m=buildFrame(config);
 const rails=m.rails.rails,seams=rails.filter(r=>r.seam);
 assert.ok(seams.length>0);
 assert.ok(rails.filter(r=>!r.seam).every(r=>r.width===95&&r.depth===45));
 assert.equal(seams.length,9);
 for(const r of seams){
  assert.deepEqual([r.width,r.depth],[90,140]);
  assert.deepEqual(r.bundle,{width:95,depth:45});
  assert.ok(r.remaining>98&&r.edgewise);
  assert.equal(r.solid.pieces.length,3);
  assert.equal(r.pieceLengths.length,3);
  for(const [i,piece] of r.solid.pieces.entries()){
   const pts=piece.flat(),span=axis=>{
    const coords=pts.map(p=>dot(sub(p,r.a),axis)*1000);
    return Math.max(...coords)-Math.min(...coords);
   };
   assert.ok(Math.abs(span(r.frame.side)-(i===2?90:45))<1e-5);
   assert.ok(Math.abs(span(r.frame.n)-(i===2?45:95))<1e-5);
   assert.ok(Math.abs(span(r.frame.u)-r.pieceLengths[i])<1e-5);
  }
 }
 assert.ok(m.joints[0].passageClearance.ok);
 // Independently integrated by signed surface triangles, including all 27 arch blanks.
 assert.ok(Math.abs(frameStudy(m).mass-649.06507)<.001);
 const seats=rails.flatMap(r=>[...r.solid.endAPlanes,...r.solid.endBPlanes]).filter(p=>p.butt);
 assert.ok(seats.length>=seams.length*2);
 for(const p of seats){
  assert.ok(p.contactArea>0&&p.contactRatio>0.99999&&p.contactRatio<=1);
  const beam=rails[p.neighbour];
  assert.ok(beam.edgewise);
  assert.ok(beam.solid.sideContacts.some(c=>c.contactArea>0));
  for(const point of p.contactPolygons.flat())
   assert.ok(Math.abs(Math.abs(dot(sub(point,beam.a),beam.frame.side))-beam.width/2000)<1e-7);
 }
 for(const key of ['invalid','clashes','unsupportedEnds','noContact','affectedSeams'])assert.equal(m.rails.validation[key],0,key);
});
