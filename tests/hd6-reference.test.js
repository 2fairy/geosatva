import assert from 'node:assert/strict';
import test from 'node:test';
import {cross,dist,dot,sub,unit} from '../src/geometry.js';
import {hd6Reference,hd6Finish} from '../src/hd6-reference.js';

const edges=p=>p.map((q,i)=>dist(q,p[(i+1)%p.length])*1000).sort((a,b)=>a-b);
const expectLengths=(p,values,tolerance=2)=>{
 const actual=edges(p),expected=values.toSorted((a,b)=>a-b);
 assert.equal(actual.length,expected.length);
 actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<=tolerance,`${v} versus ${expected[i]} mm`));
};

test('the HD6 spherical shell matches the six independently dimensioned panel families',()=>{
 const ref=hd6Reference();
 const sample=type=>ref.panels.find(p=>p.type===type).p;
 expectLengths(sample('А'),[885,885,885,885,885]);
 expectLengths(sample('Б'),[837,837,837,837,837,837]);
 expectLengths(sample('В'),[891,837,699,885,699,837]);
 expectLengths(sample('И'),[1450,403,837,837,403]);
 for(const type of ['К','Л'])expectLengths(sample(type),[1432,403,837,891,460]);
 assert.equal(ref.rim.length,15);
 assert.equal(ref.belt.length,13);
 assert.ok(ref.panels.every(f=>f.p.every(p=>Math.abs(dot(sub(p,f.p[0]),f.n))<1e-8)));
});

test('HD6 door and canopy retain the independent measurements of each source plate',()=>{
 const ref=hd6Reference();
 const panels=ref.entry.modules.concat(ref.entry.canopy);
 const p=type=>panels.find(p=>p.type===type).p;
 for(const side of ['1','2']){
  expectLengths(p('Г'+side),[1318,885,885,699,837],7);
  expectLengths(p('Ж'+side),[1589,885,699,837]);
  expectLengths(p('Д'+side),[1589,1569,543,702]);
  expectLengths(p('Е'+side),[702,478,652,403],3);
  expectLengths(p('М'+side),[652,652,403,403]);
 }
 expectLengths(p('Н'),[1432,1647,1969]);
 expectLengths(p('О'),[1318,1648,1648]);
 expectLengths(p('П'),[1705,1648,1648]);
 expectLengths(p('Р'),[1318,1648,1648]);
 expectLengths(p('С'),[1432,1648,1969]);
 for(const {p} of panels){
  const normal=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  assert.ok(p.every(q=>Math.abs(dot(sub(q,p[0]),normal))<1e-8));
 }
});

test('HD6 floor has nine piles, fifteen board sectors and a 103 mm layer build-up',()=>{
 const {piles,joists,subfloor}=hd6Reference();
 assert.equal(piles.length,9);
 assert.equal(piles.filter(p=>p.central).length,1);
 assert.equal(joists.length,15);
 assert.equal(subfloor.length,270);
 assert.deepEqual(['А','Б','В','Г','Д'].map(t=>subfloor.filter(b=>b.type===t).length),[90,72,72,18,18]);
 assert.ok(Math.abs(hd6Finish.reduce((s,f)=>s+f.depth,0)-.103)<1e-10);
});
