import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {houseStories} from '../src/house-stories.js';
import {area,pointInside} from '../src/space-contours.js';
import {projectSource,projectDetails} from '../scripts/project-source.mjs';
import {designs,projectKey} from '../scripts/project-models.mjs';
import {houseEtchings,houseSectionSvg,houseShellSvg} from '../scripts/house-etchings.mjs';
import {usableLoftRings} from '../scripts/house-etch-highlights.mjs';

function validate(plate){
 assert.equal(typeof plate,'string');
 assert.ok(plate.includes('viewBox="0 0 800 800"'));
 assert.ok(!/<image|<text|<script|foreignObject|data:image|NaN|undefined|Infinity/.test(plate));
 assert.ok(plate.endsWith('</svg>\n'));
}
const rings=d=>d.split('M').slice(1).map(s=>
 s.replace('Z','').split(' ').map(pair=>pair.split(',').map(Number)));
const ringAreas=d=>rings(d).map(area);
function evenOddArea(polygons){
 return polygons.reduce((sum,p)=>{
  const nested=polygons.filter(q=>q!==p&&pointInside(q,...p[0])).length;
  return sum+(nested%2?-1:1)*area(p);
 },0);
}
// Compare the entire print apart from the one changing group, including
// the deck, foreground, cut line, glazing, hatching and floorboards.
function withoutRoom(svg){
 const start=svg.indexOf('<g id="room">');
 if(start<0)return svg;
 let depth=0;
 for(const tag of svg.slice(start).matchAll(/<g\b[^>]*>|<\/g>/g)){
  depth+=tag[0]==='</g>'?-1:1;
  if(!depth)return svg.slice(0,start)+svg.slice(start+tag.index+tag[0].length);
 }
 assert.fail('Unclosed room group');
}
for(const item of designs)test(projectKey(item)+' prints a cut of the same assembly',async t=>{
 const source=await projectSource(item);
 t.after(source.dispose);
 const {snapshot}=projectDetails(source);
 const panels=()=>JSON.stringify([snapshot.faces.map(f=>[f.faceKey,f.p]),[...(snapshot.glassCells??[])]]);
 const before=panels();
 const {cut,empty,outside,highlights}=houseEtchings(source);
 const {stats}=source;
 for(const key of ['ground','roof','width','depth','height','standing'])assert.ok(highlights?.[key],key);
 const projected=ringAreas(highlights.ground).reduce((a,b)=>a+b,0);
 assert.ok(Math.max(...ringAreas(highlights.roof))>projected*.5,'roof must enclose the dome');
 const standing=ringAreas(highlights.standing).reduce((a,b)=>a+b,0);
 assert.ok(Math.abs(standing/projected-stats.standingArea/stats.floorArea)<.002,'projected standing area');
 if(stats.upperArea>0){
  const measured=evenOddArea(usableLoftRings(source.plan.best));
  assert.ok(Math.abs(measured-stats.upperArea)<1e-6,'loft perimeter in metres');
  const shown=evenOddArea(rings(highlights.loft))*stats.floorArea/projected;
  assert.ok(Math.abs(shown-stats.upperArea)<.03,'loft shows '+shown+' m², measured '+stats.upperArea+' m²');
 }
 assert.equal(highlights.bounds,highlights.width+highlights.depth+highlights.height);
 for(const [key,present] of Object.entries({terrace:stats.terrace>0,loft:stats.upperArea>0,
  windows:stats.glassCount>0,water:stats.waterArea>0,sauna:stats.saunaArea>0})){
  assert.equal(!!highlights[key],present,key);
 }
 for(const [key,d] of Object.entries(highlights)){
  assert.ok(!d||/^M[MZ\d., ]+$/.test(d),key);
  const values=d.match(/[\d.]+/g)??[];
  assert.ok(values.every(n=>+n<=800),key+' fits the print');
 }
 validate(empty);
 assert.ok(withoutRoom(empty)===withoutRoom(cut),'both sections must share ONE cut');
 assert.equal(empty===cut,!source.stats.hasLayout,'only actual fit-outs can change');
 assert.ok(!empty.includes('id="public-wc"'),'the activity washroom belongs to the furnished view');
 for(const fixed of ['water','sauna','outlet','terrace-set','hammock']){
  assert.equal(empty.includes('id="'+fixed+'"'),cut.includes('id="'+fixed+'"'),fixed);
 }
 validate(cut);
 assert.ok(before===panels(),'cut must not modify the source panels or window selection');
 assert.equal(cut.includes('id="room"'),source.stats.hasLayout);
 if(source.stats.hasLayout)assert.match(cut.split('id="room"')[1].split('</g>')[0],/<path /);
 assert.equal(cut.includes('id="deck"'),!source.plan.canopy);
 assert.equal(cut.includes('id="water"'),!!source.plan.best?.pool);
 assert.equal(cut.includes('id="sauna"'),!!source.plan.best?.sauna?.section);
 assert.equal(cut.includes('id="public-wc"'),!!source.plan.best?.publicWC);
 assert.equal(cut.includes('id="terrace-set"'),source.stats.hasSeating);
 assert.equal(cut.includes('id="outlet"'),!!source.stats.outlet);
 assert.equal(cut.includes('id="hammock"'),!!source.plan.best?.hammock?.nets?.length);
 assert.ok(cut.includes('id="section"'));
 const story=houseStories.find(q=>projectKey(q.items[0])===projectKey(item));
 if(!story)return;
 const {id}=story;
 validate(outside);
 assert.ok(outside===houseShellSvg(source),'the two shell entry points must be identical');
 assert.ok(cut===houseSectionSvg(source),'the catalogue and the project page should show the same section');
 for(const [suffix,plate] of [['',outside],['-cut',cut]]){
  const disk=await readFile(new URL('../assets/plates/ink-'+id+suffix+'.svg',import.meta.url),'utf8');
  assert.ok(plate===disk,'regenerate '+id+suffix);
 }
 const plinth=svg=>svg.split('<g id="shell">')[0];
 assert.ok(plinth(cut)===plinth(outside));
 const fittings=svg=>svg.split('<g id="foreground">')[1];
 assert.ok(fittings(cut)===fittings(outside));
 assert.ok(cut!==outside);
 if(id==='wings'){
  assert.equal(source.stats.parts,3);
  const flipped=houseEtchings(source,{mirror:true});
  assert.ok(houseShellSvg(source,{mirror:true})===flipped.outside);
  assert.ok(houseSectionSvg(source,{mirror:true})===flipped.cut);
  for(const [key,original] of Object.entries({outside,cut})){
   const restored=flipped[key].replace('<g transform="translate(800 0) scale(-1 1)">','').replace('</g></svg>','</svg>');
   assert.ok(restored===original,'the mirror must include the complete assembly and its cut');
  }
 }
});
