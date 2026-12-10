import test from 'node:test';
import assert from 'node:assert/strict';
import {profileEstimate} from '../src/profile-estimate.js';
import {makeDesign} from '../src/gallery.js';
import {readProject,projectFile} from '../src/project-file.js';
test('hollow section counts each axis once, independently of timber pieces',()=>{
 const rails=[{a:[0,0,0],b:[3,4,0],bundle:{}},{a:[3,4,0],b:[3,4,1]}];
 const s=profileEstimate(rails,'steel','40×40×2');
 assert.equal(s.area,304);
 assert.equal(s.length,6);
 assert.ok(Math.abs(s.mass-14.3184)<1e-8);
 assert.equal(profileEstimate(rails,'aluminium','40×40×2').perMetre,.8208);
 assert.equal(profileEstimate(rails,'steel','10×10×6'),null);
});
test('comparison survives project load without changing timber stock',()=>{
 const c=makeDesign('satva'),tube={kind:'steel',size:'60×40×2'};
 const saved=readProject(projectFile({c,active:1,material:{tube}}));
 assert.deepEqual(saved.material.tube,tube);
 assert.equal(saved.c.stock.width,95);
 tube.kind='invalid';
 assert.equal(readProject(projectFile({c,material:{tube}})).material.tube,undefined);
});
