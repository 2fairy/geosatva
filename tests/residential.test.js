import test from 'node:test';
import assert from 'node:assert/strict';
import {designs,archivedDesigns,makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {autoTower} from '../src/rebuild.js';
import {checkWalkStrip} from '../src/passage-clearance.js';

for(const [id,title] of [...designs,...archivedDesigns])test('Жилой масштаб · '+title,()=>{
 const config=makeDesign(id);
 config.stock={width:95,depth:45,compensate:false,proportional:false};
 const m=buildFrame(autoTower(config));
 assert.ok(m.strictPanels.complete);
 if(designs.some(d=>d[0]===id)){
  assert.equal(m.rails.effectiveDepth,45);
  for(const key of ['invalid','clashes','noContact','unsupportedEnds','affectedSeams'])
   assert.equal(m.rails.validation[key],0,key);
  // The actual HD6 has a horizontal crown. Retain the drainage warning.
  assert.equal(m.drainage.counts.problemFaces,m.hd6Scale?1:0);
  if(m.hd6Scale){assert.equal(m.drainage.counts.flatFaces,1);assert.equal(m.drainage.counts.basins,0)}
 }
 const obstacles=m.rails.rails.concat((m.postStudy?.posts??[]).map(solid=>({solid})));
 for(const part of m.parts){
  if(part.dir==='top'){assert.equal(m.postStudy.status,'placed');continue}
  assert.ok(part.standingArea?.height>=2.2,'2 × 2 м в помещении '+part.id);
  if(!part.parent)continue;
  const j=m.joints.find(j=>j.a===part.id&&j.b===part.parent);
  assert.ok(j?.passageClearance?.ok);
  const {from,to,height}=j.passageClearance;
  const clear=checkWalkStrip({from,to},m.faces,obstacles,1.2);
  assert.ok(Math.abs(height-(clear.height-.1))<1e-6);
  assert.ok(clear.height>=2.3);
 }
 if(id==='court'){
  const [a,b]=[2,4].map(id=>m.parts.find(p=>p.id===id));
  const fourth=checkWalkStrip({from:[a.x,0,a.z],to:[b.x,0,b.z]},m.faces,obstacles,1.2);
  assert.ok(fourth.height>=2.3);
 }
});
