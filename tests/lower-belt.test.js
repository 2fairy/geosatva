import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign,designs} from '../src/gallery.js';
import {append} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {serviceBays} from '../src/lower-belt.js';
import {projectFile,readProject} from '../src/project-file.js';
import {checkWalkStrip} from '../src/passage-clearance.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {deckPlan} from '../src/deck.js';
import {modelSKP} from '../src/model-skp.js';
import * as writer from 'openskp';
test('every gallery family starts with a variable belt',()=>{
 for(const [id] of designs)for(const sys of ['hexa','tria','zome']){
  const c=makeDesign(id,sys);assert.ok(c.skirtHeight>0);assert.equal(c.autoSkirt,true);
 }
});
test('a low joint is raised by the measured deficit and checked against finished stock',()=>{
 // Keep the original low 6 m shell here. The compensated ZOME already clears the passage.
 const c=makeDesign('home','zome');
 Object.assign(c.nodes[0],{w:6,l:6,h:3.2-c.skirtHeight});
 append(c,'right',1).depth=1.8;
 const before=buildFrame({...c,autoSkirt:false}),after=buildFrame(c);
 assert.equal(before.lowerBelt.status,'low');assert.equal(after.lowerBelt.status,'raised');
 assert.equal(after.skirtHeight,before.lowerBelt.required);
 assert.ok(after.skirtHeight>c.skirtHeight);
 const [p,q]=after.parts;
 const result=checkWalkStrip({from:[p.x,0,p.z],to:[q.x,0,q.z]},after.faces,after.rails.rails,after.lowerBelt.routes[0].width);
 assert.ok(result.height>=2.2&&result.height<2.201);
 assert.equal(after.rails.validation.clashes,0);
 c.nodes[1].depth=-1;
 const gap=buildFrame(c);assert.equal(gap.lowerBelt.status,'gap');assert.equal(gap.skirtHeight,c.skirtHeight);
});
test('reserve excludes openings and glass, follows rail cross sections and SKP',()=>{
 const c={...makeDesign('hd6'),serviceHeight:.2};
 const m=buildFrame(readProject(projectFile({c,active:1})).c);
 const e=buildEntry(deckPlan(m,0),c.accessories,{},m.faces,m);
 const part=withOpening(m,e),bays=serviceBays(part);
 assert.ok(bays.length>0&&bays.length<15);
 assert.ok(bays.every(b=>b.fit&&b.free>.25&&b.free<.27));
 part.glassCells=new Set([bays[0].key]);
 assert.equal(serviceBays(part).length,bays.length-1);
 const file=writer.parseSkp(modelSKP(part,writer,c.accessories));
 assert.equal(file.root.instances.filter(i=>i.attributeDictionaries?.['Грань']?.type==='service-zone').length,bays.length-1);
 assert.ok(serviceBays(buildFrame({...c,serviceHeight:.35})).every(b=>!b.fit));
 assert.deepEqual(serviceBays(buildFrame({...c,skirtHeight:0})),[]);
});
