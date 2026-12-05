import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior} from '../src/composition.js';
import {referenceShell,modularShell} from '../src/modular-shell.js';
import {dist,dot,sub,build,defaults} from '../src/geometry.js';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' != '+y);
test('каждая половинка происходит из полного зеркального шестиугольника, основание делит его пополам',()=>{
 for(const level of [1,2,3]){const source=referenceShell(level),m=build({...defaults,cut:0},source);
 assert.equal(m.loose,0);assert.equal(m.invalid,0);assert.ok(m.flat<1e-6&&m.gap<1e-6);
 for(const p of source){if(!p.some(v=>v[1]<0))continue;assert.equal(p.length,6);assert.equal(p.filter(v=>v[1]>0).length,3);
 for(const [x,y,z] of p)assert.ok(p.some(q=>dist(q,[x,-y,z])<1e-8))}
 }});
test('число блоков растёт при сходных длинах сторон, масштаб блоков сохраняет каждый контур',()=>{
 const c=preset('row',1),orig=exterior(layout(c)),n=c.nodes[0];for(const k of [1,2,3]){n.size=k;delete n.growth;
 const m=exterior(layout(c)),t=m.parts[0].template;assert.deepEqual(t,{hex:[10,65,160][k-1],pent:6,half:10*k});
 near(m.dim.w,k*6);near(m.dim.h,k*3.2);near(m.dim.l,k*6);
 for(const f of m.faces){assert.equal(f.p.length,f.kind==='hex'?6:5);
 if(f.kind==='hex')for(let i=0;i<6;i++)assert.ok(dist(f.p[i],f.p[(i+1)%6])>.70&&dist(f.p[i],f.p[(i+1)%6])<1.31)}
 n.growth='scale';const s=exterior(layout(c));s.faces.forEach((f,i)=>f.p.forEach((v,j)=>near(dist(v,f.p[(j+1)%f.p.length]),k*dist(orig.faces[i].p[j],orig.faces[i].p[(j+1)%f.p.length]))));
 near(s.area,k*k*orig.area);near(s.volume,k**3*orig.volume)
 }});
test('плоские блоки и парные кромки при вытянутых и сплюснутых формах, включая прежние настройки',()=>{
 for(const dims of [[12,2,.1],[.3,25,9]])for(const kit of [true,false]){
 const c=preset('row',1);Object.assign(c.nodes[0],{w:dims[0],l:dims[1],h:dims[2],kit,bays:5,size:3});
 const m=exterior(layout(c));assert.equal(m.faces.length,196);for(const f of m.faces)for(const p of f.p)near(dot(f.n,sub(p,f.p[0])),0);
 for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2)}
});
test('мастерская реек и главный экран используют те же контуры',async()=>{
 const {workshopShell}=await import('../src/modular-shell.js');const w=workshopShell({scale:100,count:1,breadth:95,thick:45}),m=modularShell(6,6,3.2,1);
 assert.equal(w.panels.length,m.faces.length);w.panels.forEach((f,i)=>f.p.forEach((p,j)=>p.forEach((x,k)=>near(x,m.faces[i].p[j][k]*1000))));assert.equal(w.invalid+w.loose,0)
});
