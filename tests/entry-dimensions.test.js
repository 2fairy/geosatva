import test from 'node:test';
import assert from 'node:assert/strict';
import {Triangle,Vector3} from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {hd6Reference} from '../src/hd6-reference.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {readProject,projectFile} from '../src/project-file.js';

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const build=(m,options)=>buildEntry(deckPlan(m,0),options,{},m.faces,{system:m.system,hd6:m.hd6,skirtHeight:m.skirtHeight});
const area=p=>p.slice(2).reduce((s,c,i)=>s+new Triangle(...[p[0],p[i+1],c].map(q=>new Vector3(...q))).getArea(),0);

test('HD6 replaces the central cassettes with measured jambs and five roof panels',()=>{
 const c=makeDesign('hd6'),r=hd6Reference();
 let nominalGlass,nominalEave;
 for(const h of [.403,.7]){
  const m=buildFrame({...c,skirtHeight:h}),entry=build(m,c.accessories);
  const model=withOpening(m,entry),o=model.opening;
  assert.equal(o.reference,true);
  for(const name of ['Г1','Г2','Ж1','Ж2'])assert.equal(model.faces.filter(f=>f.hd6Type===name).length,1);
  assert.deepEqual(o.panels.canopy.map(p=>p.kind),['Н','О','П','Р','С']);
  assert.ok(o.panels.reveals.some(p=>p.kind==='М1'));
  close(o.dimensions.canopyWidth,1.705);
  close(o.dimensions.height,2.16);
  if(h===.403)close(o.panels.canopy[2].triangles[0].sides.reduce((a,b)=>a+b),1.705+1.648*2);
  const grossArea=o.panels.grossReveals.find(p=>p.kind==='М1').area;
  close(grossArea,.652*h);
  const fittedArea=o.panels.reveals.find(p=>p.kind==='М1').area;
  assert.ok(fittedArea>0&&fittedArea<=grossArea);
  const expected=[...r.panels,...r.entry.modules.filter(f=>'ГЖ'.includes(f.type[0]))].reduce((s,p)=>s+area(p.p),0)
    +r.belt.reduce((s,p)=>s+area(p.p),0)*h/r.sectionHeight;
  close(model.area,expected);
  const [side,transom]=['Боковое окно','Фрамуга'].map(name=>o.fillings.find(p=>p.name===name&&p.material==='glass'));
  assert.ok(side&&transom);
  const glassHeight=Math.max(...transom.surfaces.flat().map(p=>p[1]));
  const eave=o.panels.canopy[2].triangles[0].points[1][1];
  if(h===.403){nominalGlass=glassHeight;nominalEave=eave}
  else {close(glassHeight,nominalGlass);close(eave,nominalEave)}

  const pts=part=>part.surfaces.flat();
  const door=o.fillings.filter(p=>p.name.startsWith('Дверь')).flatMap(pts);
  assert.ok(Math.max(...door.map(p=>p[0]))<Math.min(...pts(side).map(p=>p[0])));
  assert.ok(Math.max(...door.map(p=>p[1]))<Math.min(...pts(transom).map(p=>p[1])));
  assert.ok(o.members.every(p=>Number.isFinite(p.volume)&&p.volume>0));
  const resized=build(m,{...c.accessories,canopyWidth:1.9,canopyRun:1.15}).userData;
  assert.equal(resized.roof.panels.length,5);
  close(resized.dimensions.canopyWidth,1.9);close(resized.projection,1.15);
  assert.equal(build(m,{...c.accessories,position:30}).userData.reference,false);
 }
});

for(const system of ['hexa','tria','zome'])test(system+' custom opening spans the lower belt and is saved with the canopy',()=>{
 const c={...makeDesign('satva',system),skirtHeight:.7,accessories:normalizeAccessories({
   opening:'facet',openingWidth:1.19,openingHeight:2.22,canopy:true,canopyWidth:1.81,canopyRun:.83,position:0
 })};
 const m=buildFrame(c),o=withOpening(m,build(m,c.accessories)).opening;
 assert.deepEqual(readProject(projectFile({c,active:1})).c.accessories,c.accessories);
 close(o.dimensions.width,1.19);close(o.dimensions.height,2.42);
 close(o.dimensions.canopyWidth,1.81);close(o.projection,.83);
 assert.ok(o.changed.length&&o.panels.canopy.length);
 assert.ok(o.changed.some(({index})=>[m.rails.rails[index].a,m.rails.rails[index].b].some(p=>p[1]<.01)));
 const invalid=build(m,{...c.accessories,canopyWidth:1});
 assert.equal(invalid.userData.canopyFits,false);assert.equal(invalid.userData.roof,undefined);
});
