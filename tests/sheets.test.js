import test from 'node:test';import assert from 'node:assert/strict';
import {catalogue,projection} from '../src/sheets.js';
import {preset,layout,exterior} from '../src/composition.js';
test('лист квадратного модуля имеет четыре стороны по метру и четыре угла 90°',()=>{
 const p=[[0,0,0],[0,0,1],[1,0,1],[1,0,0]],face={id:1,faceKey:'1/a',p,n:[0,1,0]};
 const m={faces:[face],edges:p.map((a,i)=>({a,b:p[(i+1)%4],signature:'1/a'}))};const cat=catalogue(m);
 assert.equal(cat.groups.length,1);assert.equal(cat.items[0].edges.length,4);for(const e of cat.items[0].edges){assert.equal(e.angle,90);assert.equal(Math.hypot(...e.a.map((v,i)=>v-e.b[i])),1)}
 const v=projection(m,[0,1,0]);assert.equal(v.lines.length,4);assert.ok(v.visible([.5,0,.5]));assert.ok(!v.visible([.5,-1,.5]));
});
test('технические части целой плоской грани не становятся модулями в документе',()=>{
 const c=preset('row',1);c.nodes[0].bays=1;const a=catalogue(exterior(layout(c)));assert.equal(a.items.length,26);
 assert.equal(a.groups.reduce((n,g)=>n+g.items.length,0),26);assert.ok(a.groups.length<26);assert.ok(a.items.every(p=>p.edges.length>=3&&p.edges.every(e=>Number.isFinite(e.angle))));
});
test('каждый видимый контур составного купола попадает в каталог',()=>{
 const c=preset('temple',4);c.nodes[0].bays=2;const m=exterior(layout(c)),cat=catalogue(m);
 const keys=new Set(m.faces.filter(f=>!f.bottom).map(f=>f.faceKey));assert.equal(cat.items.length,keys.size);
 assert.ok(cat.items.every(p=>p.edges.length===(p.kind==='hex'?6:5)&&p.fragments.length===1));assert.equal(cat.groups.reduce((n,g)=>n+g.items.length,0),keys.size);
});
