import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';
import {dot,sub} from '../src/geometry.js';

test('Duet uses one stock size and seats incoming rails on both sides of the valley',()=>{
 const config=autoTower(makeDesign('duet'));
 assert.equal(config.stock.compensate,false);
 const m=buildFrame(config);
 const rails=m.rails.rails,seams=rails.filter(r=>r.seam);
 assert.ok(seams.length>0);
 assert.ok(rails.every(r=>Math.max(r.width,r.depth)===95&&Math.min(r.width,r.depth)===45));
 assert.ok(seams.every(r=>r.remaining>45&&r.edgewise));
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
