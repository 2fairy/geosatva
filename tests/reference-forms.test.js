import test from 'node:test';
import assert from 'node:assert/strict';
import {volumeDesign,volumeSteps} from '../src/volume-series.js';
import {layout} from '../src/composition.js';

for(const step of volumeSteps){
 test('TRIA has a five-way crown and staggered foot triangles '+step,()=>{
  const {faces,floor}=layout(volumeDesign('tria',step))[0].local;
  const top=Math.max(...faces.flatMap(f=>f.p.map(p=>p[1])));
  assert.equal(faces.filter(f=>f.p.some(p=>p[1]===top)).length,5);
  const base=faces.filter(f=>f.p.filter(p=>p[1]===0).length===2);
  assert.equal(base.length,floor.length);
  for(const f of base){
   const [a,b]=f.p.filter(p=>!p[1]),tip=f.p.find(p=>p[1]);
   const t=((tip[0]-a[0])*(b[0]-a[0])+(tip[2]-a[2])*(b[2]-a[2]))/((b[0]-a[0])**2+(b[2]-a[2])**2);
   assert.ok(t>.2&&t<.8,'offset '+t);
  }
 });
 test('ZOME has upright triangular infill at the foot '+step,()=>{
  const {faces,floor}=layout(volumeDesign('zome',step))[0].local;
  const base=faces.filter(f=>f.kind==='triangle');
  assert.equal(base.length,floor.length);
  assert.ok(base.every(f=>Math.abs(f.n[1])<1e-8));
 });
}

import {zomeSkin} from '../src/zome-skin.js';
import {buildFrame} from '../src/model.js';
import {panelSizes} from '../src/modular-shell.js';
import {hd6Limits} from '../src/house-shell.js';
import {dot,sub,unit} from '../src/geometry.js';
import {modelSKP} from '../src/model-skp.js';
import * as writer from 'openskp';

for(const step of volumeSteps)test('ZOME glass and opaque panels have planar laps, flashing and a raised cap '+step,()=>{
 const m=buildFrame(volumeDesign('zome',step));
 const diamonds=m.faces.filter(f=>f.kind==='diamond');
 m.glassCells=new Set(diamonds.filter((_,i)=>i%2).map(f=>f.faceKey));
 const {panels,flashing}=zomeSkin(m);
 assert.equal(panels.size,diamonds.length);
 assert.ok(flashing.length>2*diamonds.length);
 assert.ok(Math.max(...flashing.flat().map(p=>p[1]))>m.dim.h);
 assert.ok(flashing.flat(2).every(Number.isFinite));
 const sizes=panelSizes([...panels.values()]);
 assert.ok(sizes.maxSpan<=hd6Limits.maxSpan+1e-8&&sizes.maxArea<=hd6Limits.maxArea);
 for(const face of diamonds){
  const skin=panels.get(face.faceKey),order=face.p.map((p,i)=>i).sort((a,b)=>face.p[b][1]-face.p[a][1]);
  const a=order[0],b=order[3],fall=unit(sub(face.p[b],face.p[a]));
  const shift=sub(skin.p[b],face.p[b]);
  assert.ok(dot(shift,face.n)>.03&&dot(shift,fall)>.02);
  assert.ok(skin.p.every(p=>Math.abs(dot(sub(p,skin.p[0]),skin.n))<1e-8));
 }
 const entrance=diamonds.at(-1).faceKey;
 assert.ok(!zomeSkin(m,new Set([entrance])).panels.has(entrance));
 if(step===4)assert.ok(writer.checkIntegrity(modelSKP(m,writer)));
});
