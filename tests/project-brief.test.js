import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {houses,interiors} from '../src/showcase.js';
import {projectSource} from '../scripts/project-source.mjs';
import {briefPdf} from '../scripts/project-brief.mjs';

const root='https://2fairy.github.io/geosatva/projects/';
const picture=name=>readFile(new URL('../assets/stories/'+name+'.jpg',import.meta.url));
const media={photo:await picture('pair-s'),exterior:await readFile(new URL('../assets/sites/example-11.jpg',import.meta.url))};
async function document(t,id){
 const source=await projectSource([...houses,...interiors].find(item=>item.id===id));
 t.after(source.dispose);
 const data=await briefPdf(source,media);
 assert.ok(data instanceof Uint8Array);
 const file=Buffer.from(data),pdf=file.toString('latin1');
 assert.match(pdf,/^%PDF-/);
 assert.equal(pdf.match(/\/Type \/Page\b/g)?.length,1);
 assert.equal(pdf.match(/\/Subtype \/Image\b/g)?.length,2);
 assert.match(pdf,/\/Width 720\s+\/Height 480\s+\/ColorSpace \/DeviceRGB/);
 assert.ok(file.includes(media.photo)&&file.includes(media.exterior),'both original JPEG streams are preserved');
 assert.match(pdf,/\/FontFile2/);
 assert.doesNotMatch(pdf,/\b(NaN|Infinity|undefined)\b/);
 const links=[...pdf.matchAll(/\/URI\s*\(([^)]+)\)/g)].map(m=>m[1]);
 assert.equal(pdf.match(/\/Subtype \/Link/g)?.length,links.length);
 return links;
}

test('A joined home has an individual card and the same drawing set as its second view',async t=>{
 const links=await document(t,'pair');
 assert.deepEqual(links.sort(),[root+'pair/',root+'files/example-11/frame.pdf',root+'files/example-11/systems.pdf',root+'files/example-11/interior.pdf'].sort());
});
test('A PDF for a room leads straight to that room in the house',async t=>{
 const links=await document(t,'yoga');
 assert.ok(links.includes(root+'glade/yoga.html'));
 assert.ok(links.includes(root+'files/example-6/interior.pdf'));
});
test('A shell keeps its code and never claims an interior download',async t=>{
 const links=await document(t,'td6');
 assert.deepEqual(links.sort(),[root+'td6/',root+'files/td6/frame.pdf',root+'files/td6/systems.pdf'].sort());
});
test('The empty tent has a floor diagram even though no furniture is installed',async t=>{
 const links=await document(t,'tent');
 assert.deepEqual(links.sort(),[root+'tent/',root+'files/example-9/frame.pdf',root+'files/example-9/systems.pdf',root+'files/example-9/interior.pdf'].sort());
});
