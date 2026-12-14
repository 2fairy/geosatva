import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFrame} from '../src/model.js';
import {volumeDesign,volumeSteps} from '../src/volume-series.js';
import {referenceGlazing} from '../src/reference-glazing.js';

for(const step of volumeSteps)for(const system of ['tria','zome'])test(`${system} ${step} starts with a bounded reference window group`,()=>{
 const model=buildFrame(volumeDesign(system,step)),selected=referenceGlazing(model);
 assert.equal(selected.size,system==='tria'?10:1);
 const faces=model.faces.filter(f=>selected.has(f.faceKey));
 assert.equal(faces.length,selected.size);
 assert.ok(faces.every(f=>f.kind===(system==='tria'?'triangle':'diamond')&&
  (system==='tria'?f.n[2]<-.4:f.n[2]>.4)));
 assert.ok(faces.every(f=>!f.skirt));
});
