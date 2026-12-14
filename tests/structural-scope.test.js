import test from 'node:test';
import assert from 'node:assert/strict';
import {structuralModel} from '../src/structural-model.js';
import {structuralSettings,structuralDefaults} from '../src/structural-settings.js';
const frame=()=>({faces:[],rails:{rails:[{a:[0,0,0],b:[0,1,0],width:95,depth:45,remaining:35,frame:{side:[1,0,0]},solid:{valid:true}}]},dim:{h:1}});
test('valid solids with reduced width cannot pass as full structural sections',()=>{
 const m=frame();m.rails.rails[0].solid.limitedSection=true;m.rails.rails[0].solid.sectionWidthLoss=2.385;
 assert.ok(structuralModel(m).issues.includes('trimmed-section'));
});
test('canopy-only and vestibule configurations do not permit full-house auto application',()=>{
 assert.equal(structuralModel(frame(),{accessories:{opening:'none',canopy:true}}).extras,true);
 assert.equal(structuralModel(frame(),{accessories:{opening:'none',vestibule:true}}).extras,true);
 assert.equal(structuralModel(frame(),{accessories:{opening:'none',canopy:false}}).extras,false);
});
test('null settings use explicit reference defaults without throwing',()=>{
 assert.deepEqual(structuralSettings(null),structuralDefaults);
});
