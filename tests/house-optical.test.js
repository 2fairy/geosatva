import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {houseStories} from '../src/house-stories.js';

// SVGs rendered on white at 800 px. Measure the central 95% of the ink
// across X, the sum of first-to-last painted pixel spans per row, and
// sum(1 - grey/255). Blend front/cut 9:1 for the resting catalogue.
// The last two values are the furthest painted X/Y from the centre of
// EITHER plate. Refresh this small fixture when the drawings change.
const samples={
 pair:[669,228601,69812,381,212],
 water:[674,284264,57151,381,268],
 library:[700,380065,83968,381,358],
 glade:[636,279900,77315,381,268],
 longhall:[673,257057,64124,381,242],
 film:[711,385178,44798,381,321],
 td6:[670,272916,64962,381,259],
 zd7:[668,265352,76817,381,252],
 duet:[669,225744,69116,381,238],
 wings:[665,200881,71280,381,194],
 tent:[715,369780,36378,379,314],
 music:[668,395057,82713,381,370],
 office:[677,300654,57743,381,290],
 plunge:[687,281601,51097,381,266]
};

test('the 14 house plates balance projected size and ink coverage at a single scale per house',()=>{
 assert.deepEqual(Object.keys(samples).sort(),houseStories.map(h=>h.id).sort());
 const sizes=houseStories.map(({id,plateScale})=>{
  const [width,area,ink]=samples[id];
  // Compare linear dimensions. Silhouette gets three times the weight
  // of apparent width or ink, so a light tent can still read as large.
  const size=width**.2*area**.3*ink**.1;
  assert.ok(plateScale>.75&&plateScale<=1,id);
  return size*plateScale;
 });
 assert.ok(Math.max(...sizes)/Math.min(...sizes)<1.02);
 assert.equal(Math.max(...houseStories.map(h=>h.plateScale)),1);
});

test('facade and cut retain registered foregrounds and clear margins in the 1.045 crop',async()=>{
 for(const {id,plateScale} of houseStories){
  const [,,,x,y]=samples[id];
  assert.ok(400-plateScale*x>=16&&400/1.045-plateScale*y>=16,id);
  const shared=async suffix=>{
   const path=new URL('../assets/plates/ink-'+id+suffix+'.svg',import.meta.url);
   const svg=await readFile(path,'utf8');
   assert.match(svg,/^<svg [^>]+viewBox="0 0 800 800"/);
   const [base,shell]=svg.split('<g id="shell">');
   const foreground=shell?.split('<g id="foreground">')[1];
   assert.ok(foreground,id);
   return base+foreground;
  };
  assert.ok(await shared('')===await shared('-cut'),id);
 }
});
