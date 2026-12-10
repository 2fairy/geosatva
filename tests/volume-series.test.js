import test from 'node:test';
import assert from 'node:assert/strict';
import {volumeSteps,volumeDesign,seriesStep,targetVolume} from '../src/volume-series.js';
import {standingVolume} from '../src/volume-fit.js';
import {buildFrame} from '../src/model.js';
import {panelSizes} from '../src/modular-shell.js';
import {hd6Limits} from '../src/house-shell.js';
import {readProject,projectFile} from '../src/project-file.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';

for(const system of ['hexa','tria','zome'])test(system+' increases usable and gross volume without oversized panels',()=>{
 let last=0;
 for(const step of volumeSteps){
  const c=readProject(projectFile({c:volumeDesign(system,step),active:1})).c;
  assert.equal(seriesStep(c),step);
  const m=buildFrame(c),v=standingVolume(m.faces),size=panelSizes(m.faces);
  assert.ok(m.strictPanels.complete&&m.volume>last&&m.volume>=v.volume,step+' gross');
  assert.ok(Math.abs(v.volume-targetVolume(step))<=.25,step+' usable '+v.volume);
  assert.ok(size.maxArea<=hd6Limits.maxArea+1e-7&&size.maxSpan<=hd6Limits.maxSpan+1e-7,step+' panel span '+size.maxSpan);
  assert.equal(m.rails.validation.invalid+m.rails.validation.clashes+m.rails.validation.noContact,0,step+' frame');
  assert.ok(buildEntry(deckPlan(m),{entry:'door',canopy:true},{},m.faces,m)?.userData.roof,step+' canopy');
  if(system==='hexa'&&step===4)assert.ok(m.hd6);
  last=m.volume;
  c.nodes[0].w+=.1;
  assert.equal(seriesStep(c),null);
 }
});
