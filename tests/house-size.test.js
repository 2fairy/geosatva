import test from 'node:test';import assert from 'node:assert/strict';
import {preset,layout,exterior,append} from '../src/composition.js';
import {dist,dot,sub,mul,cross,unit} from '../src/geometry.js';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' != '+y);
test('×2 и ×3: те же габаритные пропорции, один физический шаблон и точные подрезки',()=>{
 const c=preset('row',1),orig=exterior(layout(c)),crown=orig.faces.find(f=>f.p.every(p=>Math.abs(p[1]-3.2)<1e-7)).p;
 for(const k of [2,3]){c.nodes[0].size=k;const m=exterior(layout(c)),local=m.parts[0].local,t=m.parts[0].template;
 assert.equal(m.parts.length,1);near(m.dim.w,k*6);near(m.dim.h,k*3.2);near(m.dim.l,k*6);near(m.area,orig.area*k*k);near(m.volume,orig.volume*k**3);near(m.footprint,orig.footprint*k*k);
 for(const f of local.faces){const master=f.master;for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)near(dist(master[i],master[j]),dist(crown[i],crown[j]));
 for(const p of f.p){near(dot(sub(p,master[0]),f.n),0);assert.ok(master.every((v,i)=>dot(cross(sub(master[(i+1)%6],v),sub(p,v)),f.n)>-1e-7),'выход за размер шаблона')}
 }assert.ok(t.whole>0&&t.cut>0);assert.equal(t.whole+t.cut,new Set(m.faces.map(f=>f.faceKey)).size);
 for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2,'открытая грань');
 const key=p=>p.map(x=>Math.round(x*1e6)).join('/'),edge=(a,b)=>[key(a),key(b)].sort().join('|'),edges=new Set(m.edges.map(e=>edge(e.a,e.b)));
 for(const i of [0,2]){const flip=p=>p.map((x,j)=>i===j?-x:x);assert.ok(m.edges.every(e=>edges.has(edge(flip(e.a),flip(e.b)))),'симметрия оси '+i)}
 }});
test('удлинённый дом сохраняет пропорции при ×3, сосед сохраняет размер и присоединяется к новой оболочке',()=>{
 const c=preset('row',1),n=c.nodes[0];Object.assign(n,{bays:3,w:5.7,l:6.5,h:3.7});const base=exterior(layout(c));n.size=3;const m=exterior(layout(c));near(m.dim.l,base.dim.l*3);near(m.area,base.area*9);near(m.volume,base.volume*27);
 append(c,'right');const both=exterior(layout(c));near(both.parts[1].w,6);assert.ok(both.seams>0);assert.ok(both.volume>m.volume)
});
test('целые секции: у каждого из девяти повторов все стороны и диагонали совпадают с шаблоном ×1',()=>{
 const c=preset('row',1);c.nodes[0].kit=true;const m1=exterior(layout(c)),refs=new Map(m1.faces.map(f=>[f.ref,f.p]));
 for(const k of [2,3]){c.nodes[0].size=k;const m=exterior(layout(c)),cnt=new Map();near(m.area,k*k*m1.area);near(m.volume,k**3*m1.volume);
 assert.equal(m.parts[0].template.cut,0);assert.equal(m.parts[0].template.carriers,k*k*m1.parts[0].template.carriers);assert.equal(m.faces.length,refs.size*k*k);
 for(const f of m.faces){const p=refs.get(f.ref);assert.equal(f.p.length,p.length);
 for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)near(dist(p[i],p[j]),dist(f.p[i],f.p[j]));
 cnt.set(f.ref,(cnt.get(f.ref)||0)+1)}
 assert.ok([...cnt.values()].every(v=>v===k*k));for(const e of m.edges)if(Math.max(e.a[1],e.b[1])>1e-6)assert.equal(e.signature.split(',').length,2)
 }});
