import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from 'three';
import {campUnits,paintCamp} from '../src/camp-units.js';
import {deckPlan,deckGround} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';

const plots=Array.from({length:12},(_,i)=>({x:i*15,y:i*.2,z:-21}));
for(const id of ['hd6','duet'])test(id+' camp reuses one shell for the full row, including entry and deck',()=>{
 const design=makeDesign(id),m=buildFrame(design),plans=deckPlan(m,2.5);
 const entry=buildEntry(plans,design.accessories??{entry:'door'}, {},m.faces,m);
 const model={...withOpening(m,entry),plans};
 const group=campUnits(model,plots,'silver',true);
 assert.equal(group.children.length,3);
 for(const mesh of group.children){
  assert.ok(mesh.isInstancedMesh);
  assert.equal(mesh.count,plots.length);
  const a=new Matrix4();mesh.getMatrixAt(3,a);
  assert.equal(a.elements[12],plots[3].x);assert.equal(a.elements[14],plots[3].z);
  assert.ok(Math.abs(a.elements[13]-plots[3].y+deckGround)<1e-6);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
  const colors=mesh.geometry.attributes.color;
  if(colors)assert.ok(colors.array.every(v=>v>=0&&v<=1),"HDR reflections require linear albedo in [0,1]");
 }
 const shell=group.getObjectByName('campShell'),pane=group.getObjectByName('campGlass');
 const pos=shell.geometry.attributes.position;
 const maxY=Math.max(...m.faces.flatMap(f=>f.p.map(p=>p[1])));
 shell.geometry.computeBoundingBox();
 assert.ok(Math.abs(shell.geometry.boundingBox.max.y-maxY)<.001);
 assert.ok(pane.material.emissive.getHex()>0);
 assert.ok(pos.count<160*m.faces.length);
 paintCamp(group,'gold');
 assert.equal(shell.geometry.attributes.position,pos);
 assert.equal(shell.material.color.getHex(),0xe2c585);
 assert.equal(pane.material.color.getHex(),0x28414c);
});
test('camp accepts plain polygons without opening or frame',()=>{
 const face={faceKey:'x',p:[[0,0,1],[1,0,0],[0,1,0]]};
 const model={faces:[face],glassCells:new Set(['x'])};
 assert.equal(campUnits(model,[]).children.length,0);
 assert.equal(campUnits(model,plots).children[0].name,'campGlass');
});
