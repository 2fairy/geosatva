import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemo} from '../src/design-state.js';
import {layout} from '../src/composition.js';
import {buildFrame} from '../src/model.js';
import {analyzeDrainage} from '../src/roof-drainage.js';
import {dot,sub} from '../src/geometry.js';

test('двухъярусная сцена сбрасывает воду с наклонной макушки, положение куполов и число рёбер сохраняются',()=>{
 const {c}=makeDemo('rain');assert.equal(c.shedCrown,true);
 const previous={...c,shedCrown:false},old=buildFrame(previous),m=buildFrame(c);
 assert.deepEqual(layout(previous).map(p=>[p.x,p.y,p.z]),layout(c).map(p=>[p.x,p.y,p.z]));
 assert.equal(analyzeDrainage(old).counts.flatFaces,1);
 const d=analyzeDrainage(m);assert.equal(d.counts.basins,0);assert.equal(d.counts.flatFaces,0);
 assert.equal(m.edges.length,old.edges.length);
 assert.ok(m.faces.filter(f=>f.kind==='transition').every(f=>f.n[1]>0));
 for(const f of m.faces)for(const p of f.p)assert.ok(Math.abs(dot(f.n,sub(p,f.p[0])))<1e-7);
 const {invalid,clashes,noContact,unsupportedEnds}=m.rails.validation;assert.deepEqual([invalid,clashes,noContact,unsupportedEnds],[0,0,0,0]);
});

test('проверка во дворе выделяет действительные замкнутые низины даже при положительном уклоне скатов',()=>{
 const {c}=makeDemo('catchment'),m=buildFrame(c),r=analyzeDrainage(m);
 assert.equal(r.counts.flatFaces,0);assert.ok(r.counts.basins>=1);
 assert.ok(r.basinFaces.length>0&&r.basins.every(b=>b.y>0))
});
