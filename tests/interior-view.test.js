import test from 'node:test';
import assert from 'node:assert/strict';
import {walkBounds,walkStart} from '../src/interior-view.js';
import {volumeSteps,volumeDesign} from '../src/volume-series.js';
import {buildFrame} from '../src/model.js';

for(const system of ['hexa','tria','zome'])test(system+' interior starts within walkable space and stops at shell',()=>{
 for(const size of volumeSteps){
  const m=buildFrame(volumeDesign(system,size));
  const {x,z,eye}=walkStart(m,m.parts[0].id,new Set());
  const clear=walkBounds(m,eye);
  assert.equal(eye,1.62);
  assert.ok(clear(x,z));
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8;
   let d=0;
   while(d<20&&clear(x+d*Math.cos(angle),z+d*Math.sin(angle)))d+=.07;
   assert.ok(d<20,'open perimeter '+size+' '+i);
  }
 }
});
