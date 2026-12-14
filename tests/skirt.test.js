import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {projectFile,readProject} from '../src/project-file.js';
for(const system of ['hexa','tria','zome'])for(const id of ['satva','duet']){
 test(id+' '+system+' raises the exterior only',()=>{
  const c={...makeDesign(id,system),skirtHeight:0,autoSkirt:false},a=buildFrame(c),b=buildFrame({...c,skirtHeight:.7});
  assert.ok(Math.abs(b.dim.h-a.dim.h-.7)<1e-6);
  assert.equal(deckPlan(a).length,deckPlan(b).length);
  assert.equal(b.faces.filter(f=>f.skirt).length,a.edges.filter(e=>[e.a,e.b].every(p=>Math.abs(p[1])<1e-6)&&Object.keys(e.faceDirections).length===1).length);
  assert.ok(b.edges.every(e=>Math.max(e.a[1],e.b[1])<1e-6||Object.values(e.faceDirections).length===2&&Object.values(e.faceDirections).reduce((a,b)=>a+b)===0));
  assert.ok(b.volume>a.volume);
  assert.ok(b.joints.every(j=>j.passageClearance?.ok));
 });
}
test('HD6 preserves 61 uncut panels, 15 lower cassettes and the exact 297 mm change',()=>{
 const c=makeDesign('hd6'),a=buildFrame(c),b=buildFrame({...c,skirtHeight:.7});
 assert.equal(a.hd6,true);assert.equal(a.faces.filter(f=>f.skirt).length,15);
 assert.equal(a.faces.length,76);assert.ok(Math.abs(a.dim.h-4.472732)<1e-6);
 assert.ok(Math.abs(b.dim.h-a.dim.h-.297)<1e-7);
 assert.deepEqual(a.faces.filter(f=>!f.skirt).map(f=>f.p.map(([x,,z])=>[x,z])),b.faces.filter(f=>!f.skirt).map(f=>f.p.map(([x,,z])=>[x,z])));
 assert.equal(readProject(projectFile({c,active:1})).c.skirtHeight,.403);
});
import {classifyPanels} from '../src/strict-panels.js';
import {catalogue} from '../src/sheets.js';
import {foldStudy} from '../src/panel-stock.js';
import {constructionBase} from '../src/construction-base.js';
import {skirtFacets,skirtFinish} from '../src/skirt-finish.js';
import {MeshBasicMaterial} from 'three';
import {volumeDesign} from '../src/volume-series.js';
import {modelSKP} from '../src/model-skp.js';
import * as writer from 'openskp';
import {dist} from '../src/geometry.js';
test('reference glass, mitered sill and 20 mm sheet margins are geometry-dependent',()=>{
 const c=makeDesign('hd6'),m=buildFrame(c);
 m.glassCells=new Set(m.faces.filter(f=>f.referenceWindow).map(f=>f.faceKey));
 const cat=catalogue(m),base=constructionBase(m,c.accessories);
 assert.equal(cat.items.filter(p=>p.glass).length,2);
 assert.ok(cat.groups.every(g=>g.items.every(p=>p.glass===g.sample.glass)));
 assert.equal(base.starters.length,15);
 assert.ok(base.starters.every(p=>p.width===.065&&p.thickness===.129));
 assert.deepEqual([...new Set(base.starters.map(p=>Math.round(p.length*1000)))].sort(),[1414,1432,831]);
 const a=cat.groups.find(g=>g.sample.kind==='pent'&&!g.sample.glass);
 const tabs=foldStudy(a.sample);
 assert.equal(tabs.length,5);
 assert.ok(Math.abs(dist(tabs[0][0],tabs[0][1])-Math.hypot(.03,.02))<1e-8);
 assert.equal(foldStudy(cat.items.find(p=>p.glass)),null);
});
for(const system of ['hexa','tria','zome'])test('separate cut and wall elevations · '+system,()=>{
 const c={...makeDesign('hd6',system),cutHeight:.2};
 const m=buildFrame(readProject(projectFile({c,active:1})).c);
 assert.ok(Math.abs(m.dim.h-(c.nodes[0].h+.403-.2))<1e-7);
 assert.ok(m.faces.some(f=>f.floorTrim));
 assert.ok([...classifyPanels(m).values()].every(q=>q.allowed));
 assert.equal(deckPlan(m,0).length,1);
 assert.equal(m.rails.validation.invalid,0);
 assert.equal(m.rails.validation.clashes,0);
 assert.throws(()=>readProject(projectFile({c:{...c,skirtHeight:-.1},active:1})));
 assert.throws(()=>readProject(projectFile({c:{...c,cutHeight:9},active:1})));
});

test('nominal HD6 belt reproduces the reference cassette corners and handed marks',async()=>{
 const {hd6Reference}=await import('../src/hd6-reference.js');
 const r=hd6Reference(),m=buildFrame(makeDesign('hd6'));
 const skirt=m.faces.filter(f=>f.skirt);
 for(const panel of r.belt){
  const vertices=panel.p.map(([x,y,z])=>[x,y+r.sectionHeight,z]);
  const matches=skirt.filter(f=>f.hd6Type===panel.type&&vertices.every(p=>f.p.some(q=>dist(p,q)<1e-7)));
  assert.equal(matches.length,1,panel.type);
 }
});

test('high skirt uses the fewest shared horizontal courses that fit the panel area',()=>{
 const c=makeDesign('hd6'),m=buildFrame({...c,skirtHeight:2.4,maxCellArea:1.82});
 const cells=m.faces.filter(f=>f.skirt),classes=classifyPanels(m);
 assert.equal(cells.length,30);
 for(const f of cells){
  assert.ok(classes.get(f.faceKey)?.allowed);
  assert.equal(f.hd6Type,undefined);
  assert.ok(dist(f.p[0],f.p[1])*dist(f.p[1],f.p[2])<=1.82+1e-8);
 }
 assert.ok(m.lowerBelt.panels.every(p=>Math.abs(p.height-1.2)<1e-7));
 assert.ok(m.lowerBelt.panels.some(p=>p.bottom>1&&p.clear?.bottom>=p.bottom));
});

test('ZOME skirt panels become four shallow triangles and clear an entrance cell',()=>{
 const model=buildFrame(volumeDesign('zome',4));
 const bay=model.faces.find(f=>f.kind==='skirt');
 const finish=new MeshBasicMaterial();
 const materials=[finish,finish,finish,finish];
 const complete=skirtFinish(model,new Set(),materials);
 const cleared=skirtFinish(model,new Set([bay.faceKey]),materials);
 assert.ok(complete.children.length>0);
 assert.equal(complete.children.length-cleared.children.length,4);
 assert.ok(complete.children.every(mesh=>mesh.name==='Треугольный рельеф панели юбки'));
 const facets=skirtFacets(bay);
 assert.equal(facets.length,4);
 assert.equal(complete.children.filter(mesh=>mesh.userData.faceKey===bay.faceKey).length,4);
 assert.ok(complete.children.every(mesh=>mesh.geometry.attributes.position.count===3&&mesh.geometry.attributes.uv.count===3));
 const peak=facets[0][2],base=bay.p[0];
 const depth=(peak[0]-base[0])*bay.n[0]+(peak[2]-base[2])*bay.n[2];
 assert.ok(depth>.035&&depth<.09);
 assert.ok(facets.every((triangle,i)=>triangle[2]===peak&&triangle[0]===bay.p[i]&&triangle[1]===bay.p[(i+1)%4]));
 for(const mesh of cleared.children){
  const positions=mesh.geometry.attributes.position.array;
  assert.ok(positions.every(Number.isFinite));
  for(let i=1;i<positions.length;i+=3)assert.ok(positions[i]>=-1e-6&&positions[i]<=model.skirtHeight+1e-6);
 }
 assert.equal(skirtFinish({...model,system:'tria'},new Set(),materials).children.length,0);
});

test('ZOME SKP keeps the raised triangles inside one skirt panel group',()=>{
 const model=buildFrame(volumeDesign('zome',4));
 const face=model.faces.find(f=>f.kind==='skirt');
 const bytes=modelSKP(model,writer);
 assert.ok(writer.checkIntegrity(bytes));
 const file=writer.parseSkp(bytes);
 const panel=file.root.instances.find(i=>i.attributeDictionaries?.['Грань']?.faceKey===face.faceKey);
 assert.ok(panel);
 assert.equal(file.definitions.get(panel.refIdx).faces.length,4);
});
