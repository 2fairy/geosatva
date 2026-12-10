import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptGallerySystem,designs,makeDesign} from '../src/gallery.js';
import {alignCompound} from '../src/strict-compound.js';
import {layout} from '../src/composition.js';
import {buildFrame} from '../src/model.js';

function fitted(c){
 if(c.system==='hexa')alignCompound(c,layout(c));
 return c;
}
const systems=['hexa','tria','zome'];
for(const [id] of designs){
 if(makeDesign(id).nodes.length<2)continue;
 test(id+' keeps clear passages when switching between gallery systems',()=>{
  const templates=Object.fromEntries(systems.map(system=>[system,fitted(makeDesign(id,system))]));
  for(const [system,config] of Object.entries(templates)){
   const frame=buildFrame(config);
   assert.ok(frame.strictPanels.complete,system);
   assert.equal(frame.rails.validation.invalid,0,system);
   assert.equal(frame.rails.validation.clashes,0,system);
   assert.equal(frame.joints.length,config.nodes.length-1);
   for(const joint of frame.joints){
    const c=joint.passageClearance;
    assert.ok(c?.ok&&c.height>=2.1&&c.width>=1.2&&c.floorAllowance===.1,system+' '+JSON.stringify(c));
   }
   for(const [from,original] of Object.entries(templates)){
    if(from===system)continue;
    const input=structuredClone(original);
    input.accessories={entry:'door',position:14};
    adaptGallerySystem(input,system);
    assert.equal(input.system,system);
    assert.deepEqual(input.accessories,{entry:'door',position:14});
    assert.deepEqual(fitted(input).nodes,config.nodes,from+' → '+system);
   }
  }
 });
}
test('manual dimensions, offsets and spacing survive a system change',()=>{
 for(const patch of [{h:4},{depth:1.75},{shiftX:.21}]){
  const c=fitted(makeDesign('duet','hexa'));
  Object.assign(c.nodes[1],patch);
  const original=structuredClone(c.nodes);
  adaptGallerySystem(c,'zome');
  assert.equal(c.system,'zome');
  assert.deepEqual(c.nodes,original);
 }
});
