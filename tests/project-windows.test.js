import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSource,projectFiles} from '../scripts/project-source.mjs';
import {houses,interiors} from '../src/showcase.js';
import {windowPdf} from '../scripts/project-windows.mjs';
import {projectKey} from '../scripts/project-models.mjs';

for(const id of ['glade','library','tent'])test('Printable clear glass schedule · '+id,async t=>{
 const source=await projectSource([...houses,...interiors].find(x=>x.id===id));
 t.after(source.dispose);
 const glass=source.stats.daylight;
 if(id==='tent'){
  assert.equal(glass.count,0);
  assert.equal(await windowPdf(source),null);
  return;
 }
 const file=Buffer.from(await windowPdf(source)).toString('latin1');
 assert.match(file,/^%PDF-/);
 assert.match(file,/\/FontFile2/);
 assert.equal(file.match(/\/Type \/Page\b/g)?.length,Math.ceil(glass.groups.length/16));
 const targets=[...file.matchAll(/\/URI\s*\(([^)]+)\)/g)].map(m=>m[1]);
 const {panelPages}=await projectFiles(source);
 assert.deepEqual(targets,glass.groups.map(row=>'https://2fairy.github.io/geosatva/projects/files/'+projectKey(source.item)+'/frame.pdf#page='+panelPages[row.label]));
 assert.doesNotMatch(file,/\b(NaN|Infinity|undefined)\b/);
});
