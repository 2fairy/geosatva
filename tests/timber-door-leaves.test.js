import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTimberFrame} from '../src/timber-model.js';
import {surfaces,clearance} from '../src/timber-checks.js';
import {boxOf} from '../src/timber-assembly.js';
import {clip} from '../src/room-envelope.js';
import {partTriangles} from '../src/timber-mesh.js';

const counts={saucer:2,wing:2,garden:2,alpine:2,bay:1,bridge:2,court:6,wings:6};
for(const [type,count] of Object.entries(counts))test(type+' · entrance leaves and open paths',()=>{
 const model=buildTimberFrame({type}),faces=surfaces(model);
 const doors=model.panels.filter(p=>p.kind==='door'||p.name==='Сдвинутая створка входа');
 assert.equal(doors.length,count);
 for(const path of model.levels.openings)assert.deepEqual(clearance(path,faces).hits,[],path.name);
 // Solid leaves and their hardware are axis-aligned. Clip the rest of the
 // scene to the interior of each box; bearing against a face is allowed.
 const hardware=model.beams.filter(r=>['Ручка створки','Крепление ручки','Кромка двери','Профиль сгиба','Стойка коробки','Верх коробки'].includes(r.name));
 assert.equal(hardware.filter(r=>r.name==='Крепление ручки').length,2*hardware.filter(r=>r.name==='Ручка створки').length);
 for(const part of [...doors.filter(p=>p.thickness),...hardware]){
  const box=boxOf(partTriangles(part).flat());
  const hits=new Set();
  for(const {part:other,p} of faces){
   if(other===part||box.some(([lo,hi],i)=>p.every(v=>v[i]<=lo+.00001)||p.every(v=>v[i]>=hi-.00001)))continue;
   const overlap=box.reduce((poly,[lo,hi],i)=>clip(clip(poly,i,lo+.00001,1),i,hi-.00001,-1),p);
   if(overlap.length)hits.add(other.id+' '+other.name);
  }
  assert.deepEqual([...hits],[],part.id+' '+part.name);
 }
});
