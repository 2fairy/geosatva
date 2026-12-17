import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {dist} from '../src/geometry.js';
import {canopySKP} from '../src/space-canopy-skp.js';

const model=buildFrame(catalogDesign('hd6'));
const meta=node=>node.attributeDictionaries['Грань'];
const inch=.0254;
const m=({x,y,z})=>[x*inch,z*inch,-y*inch];
const bounds=p=>[0,1,2].map(i=>[Math.min(...p.map(v=>v[i])),Math.max(...p.map(v=>v[i]))]);
const near=(a,b)=>assert.ok(dist(a,b)<1e-7,JSON.stringify([a,b]));

for(const cover of ['canvas','film'])test('native '+cover+' tent preserves panel keys, grouped flap, portal and all physical axes',()=>{
 const plan=spaceStudy(model,{cover,purpose:'empty'}),c=plan.canopy;
 // A rotated, translated frame catches accidental use of the local points.
 if(cover==='film')plan.shell={...plan.shell,world:(x,z)=>[.8*x+.6*z+.43,.8*z-.6*x-.29]};
 const world=([x,y,z])=>{const [u,v]=plan.shell.world(x,z);return [u,y,v]};
 const bytes=canopySKP(plan,writer);
 assert.ok(bytes instanceof Uint8Array&&writer.checkIntegrity(bytes));
 assert.ok(bytes.length<500000);
 const file=writer.parseSkp(bytes);
 assert.equal(meta(file).cover,cover);
 assert.ok(Math.abs(meta(file).axisLengthMM-c.length*1000)<1e-6);
 assert.equal(file.root.faces.length+file.root.edges.length,0);
 const groups=new Map(file.root.instances.map(i=>[meta(i).type,file.definitions.get(i.refIdx)]));
 assert.deepEqual([...groups.keys()].sort(),['axes','flap','panels','portal','ribs']);
 const surfaces=[];
 for(const [name,source] of [['panels',c.panels],['flap',c.door]]){
  const g=groups.get(name);
  assert.equal(g.faces.length,source.length);
  assert.deepEqual(g.faces.map(f=>meta(f).faceKey),source.map(q=>q.key));
  const points=source.flatMap(p=>p.p.map(world)),saved=g.vertices.map(m);
  for(const [left,right] of [[points,saved],[saved,points]])for(const p of left)
   assert.ok(right.some(q=>dist(p,q)<1e-7));
  for(const face of g.faces)assert.equal(face.materialId,face.backMaterialId);
  surfaces.push(...saved);
 }
 const extents=bounds(c.panels.concat(c.door).flatMap(f=>f.p.map(world)));
 bounds(surfaces).forEach((range,i)=>near(range,extents[i]));
 const axes=groups.get('axes');
 assert.ok(file.layers.find(l=>l.name==='Оси рёбер').hidden);
 assert.equal(axes.edges.length,c.bars.length);
 const points=new Map(axes.vertices.map(q=>[q.id,m(q)]));
 let total=0;
 for(const [n,e] of axes.edges.entries()){
  const a=points.get(e.v1Id),b=points.get(e.v2Id),bar=c.bars[n];
  near(a,world(bar.a));near(b,world(bar.b));total+=dist(a,b);
 }
 assert.ok(Math.abs(total-c.length)<1e-7);
 for(const [name,portal] of [['ribs',false],['portal',true]]){
  const items=groups.get(name).instances;
  assert.equal(items.length,c.bars.filter(q=>!!q.edge===portal).length);
  for(const item of items){
   const bar=c.bars[meta(item).number-1],def=file.definitions.get(item.refIdx);
   assert.equal(!!bar.edge,portal);
   assert.equal(def.faces.length,8);
   assert.equal(def.vertices.length-def.edges.length+def.faces.length,2);
   assert.ok(Math.abs(meta(item).axisLengthMM-bar.length*1000)<1e-6);
   const v=item.matrix,z=[v[2],v[5],v[8]];
   assert.ok(Math.abs(Math.hypot(...z)-bar.length)<1e-7);
   for(const {x,y,z} of def.vertices){
    const p=m({x:v[0]*x+v[1]*y+v[2]*z+v[9],y:v[3]*x+v[4]*y+v[5]*z+v[10],z:v[6]*x+v[7]*y+v[8]*z+v[11]});
    for(let i=0;i<3;i++)assert.ok(p[i]>=extents[i][0]-1e-7&&p[i]<=extents[i][1]+1e-7);
   }
  }
 }
});
