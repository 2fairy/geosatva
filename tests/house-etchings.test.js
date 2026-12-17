import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {houseStories} from '../src/house-stories.js';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {designs,projectKey} from '../scripts/project-models.mjs';
import {houseEtchings,houseSectionSvg} from '../scripts/house-etchings.mjs';

const extra=houseStories.slice(6);
function validate(plate){
 assert.ok(plate.includes('viewBox="0 0 800 800"'));
 assert.ok(!/<image|<text|<script|foreignObject|data:image|NaN|undefined|Infinity/.test(plate));
 assert.ok(plate.endsWith('</svg>\n'));
}
for(const item of designs)test(projectKey(item)+' prints a cut of the same assembly',async t=>{
 const source=await projectSource(item);
 t.after(source.dispose);
 const {snapshot}=projectDetails(source);
 const panels=()=>JSON.stringify([snapshot.faces.map(f=>[f.faceKey,f.p]),[...(snapshot.glassCells??[])]]);
 const before=panels();
 const cut=houseSectionSvg(source);
 validate(cut);
 assert.ok(before===panels(),'cut must not modify the source panels or window selection');
 assert.equal(cut.includes('id="room"'),source.stats.hasLayout);
 if(source.stats.hasLayout)assert.match(cut.split('id="room"')[1].split('</g>')[0],/<path /);
 assert.equal(cut.includes('id="deck"'),!source.plan.canopy);
 assert.equal(cut.includes('id="water"'),!!source.plan.best?.pool);
 assert.equal(cut.includes('id="sauna"'),!!source.plan.best?.sauna?.section);
 assert.equal(cut.includes('id="hammock"'),!!source.plan.best?.hammock?.nets?.length);
 assert.ok(cut.includes('id="section"'));
 const story=extra.find(q=>projectKey(q.items[0])===projectKey(item));
 if(!story)return;
 const {id}=story;
 const {outside,cut:alternate}=houseEtchings(source);
 validate(outside);
 assert.ok(cut===alternate,'the catalogue and the project page should show the same section');
 for(const [suffix,plate] of [['',outside],['-cut',cut]]){
  const disk=await readFile(new URL('../assets/plates/ink-'+id+suffix+'.svg',import.meta.url),'utf8');
  assert.ok(plate===disk,'regenerate '+id+suffix);
 }
 const plinth=svg=>svg.split('<g id="shell">')[0];
 assert.ok(plinth(cut)===plinth(outside));
 assert.ok(cut!==outside);
 if(id==='wings'){
  assert.equal(source.stats.parts,3);
  const flipped=houseEtchings(source,{mirror:true});
  for(const [key,original] of Object.entries({outside,cut})){
   const restored=flipped[key].replace('<g transform="translate(800 0) scale(-1 1)">','').replace('</g></svg>','</svg>');
   assert.ok(restored===original,'the mirror must include the complete assembly and its cut');
  }
 }
});
