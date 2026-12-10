import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptGallerySystem,designs,makeDesign} from '../src/gallery.js';
import {compensatedDimensions,standingVolume} from '../src/volume-fit.js';
import {buildFrame} from '../src/model.js';

test('standing space excludes low storage and integrates sloping ceilings',()=>{
 const faces=[{p:[[0,1,0],[0,1,2],[4,5,2],[4,5,0]]}];
 assert.deepEqual(standingVolume(faces,3),{area:4,volume:16});
});
for(const [id] of designs.filter(([id])=>makeDesign(id).shellFamily==='hd6')){
 test('preserve standing volume and stock joints on '+id,()=>{
  const base=makeDesign(id,'hexa'),hexa=buildFrame(base);
  const target=standingVolume(hexa.faces);
  const switched=structuredClone(base);
  for(const system of ['tria','zome','hexa']){
   const direct=makeDesign(id,system);
   adaptGallerySystem(switched,system);
   assert.deepEqual(switched.nodes,direct.nodes);
   const m=buildFrame(switched),v=standingVolume(m.faces);
   assert.ok(v.volume>=target.volume-1e-8&&v.volume<target.volume*1.02,system+' '+v.volume+' / '+target.volume);
   assert.equal(m.strictPanels.complete,true);
   for(const k of ['invalid','clashes','unsupportedEnds','noContact'])assert.equal(m.rails.validation[k],0,system+' '+k);
   if(id==='family68'){
    assert.equal(direct.accessories.canopy,true);
    assert.equal(direct.skirtHeight,.403);
    assert.ok(Math.abs(hexa.dim.h-4.403)<1e-8);
   }
  }
 });
}
test('manual dimensions, changed skirt, old layouts and HD6 reference remain untouched',()=>{
 for(const id of ['family68','hd6','home']){
  for(const mode of ['edit','skirt','legacy','trim']){
   const c=makeDesign(id,'hexa');
   if(mode==='edit')c.nodes[0].w+=.17;
   if(mode==='skirt')c.skirtHeight=.6;
   if(mode==='legacy')delete c.shellFamily;
   if(mode==='trim')c.cutHeight=.1;
   const before=structuredClone(c.nodes);
   adaptGallerySystem(c,'zome');assert.deepEqual(c.nodes,before);
  }
 }
 assert.deepEqual(compensatedDimensions('hexa',{w:6,l:8,h:4}),{w:6,l:8,h:4});
});
