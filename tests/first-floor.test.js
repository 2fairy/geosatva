import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {cross,sub,dot} from '../src/geometry.js';

for(const [system,id,sides] of [['hexa','hd6',6],['zome','zd6',4],['tria','td6',3]])test(system+' vertical first floor shares its boundary and preserves the roof',()=>{
 const c={...catalogDesign(id,system),skirtHeight:2.4,autoSkirt:false};
 const simple=buildFrame(c),floor=buildFrame({...c,firstFloor:true});
 const cells=floor.faces.filter(f=>f.firstFloor);
 assert.ok(cells.some(f=>f.p.length===sides));
 assert.deepEqual(floor.dim,simple.dim);
 assert.ok(Math.abs(floor.area-simple.area)<1e-6);
 for(const f of cells){
  assert.ok(Math.abs(f.n[1])<1e-8);
  assert.ok(dot(cross(sub(f.p[1],f.p[0]),sub(f.p[2],f.p[0])),f.n)>0);
 }
 for(const edge of floor.edges.filter(e=>e.signature.includes('/skirt/')&&Math.min(e.a[1],e.b[1])>1e-6))
  assert.ok(edge.signature.split(',').length>=2,edge.signature);
});

test('a wide upper course respects the configured panel area',async()=>{
 const {wallPanels}=await import('../src/house-shell.js');
 for(const system of ['hexa','tria','zome']){
  const cells=wallPanels([0,0,0],[4,0,0],3,system,1.25);
  let total=0;
  for(const p of cells){
   const area=p.slice(2).reduce((sum,q,i)=>sum+Math.abs(cross(sub(p[i+1],p[0]),sub(q,p[0]))[2])/2,0);
   assert.ok(area<=1.25+1e-8);
   total+=area;
  }
  assert.ok(Math.abs(total-12)<1e-8);
 }
});

test('tall HEXA and ZOME bays meet floor and roof with one full panel edge',async()=>{
 const {wallPanels}=await import('../src/house-shell.js');
 for(const system of ['hexa','zome']){
  const cells=wallPanels([0,0,0],[2,0,0],2.4,system,2);
  assert.equal(cells.length,7);
  for(const height of [0,2.4]){
   const boundary=cells.flatMap(poly=>poly.flatMap((p,i)=>{
    const q=poly[(i+1)%poly.length];
    return Math.abs(p[1]-height)<1e-8&&Math.abs(q[1]-height)<1e-8?[p,q]:[];
   }));
   assert.deepEqual(boundary.map(p=>p[0]).sort((a,b)=>a-b),[0,2]);
  }
 }
});

test('unequal adjoining HEXA bays share all junction heights',async()=>{
 const {wallPanels}=await import('../src/house-shell.js');
 const A=[0,0,0],B=[2,0,0],C=[2,0,.7];
 const joints=cells=>[...new Set(cells.flat().filter(p=>p[0]===2&&p[2]===0).map(p=>p[1]))].sort((a,b)=>a-b);
 assert.deepEqual(joints(wallPanels(A,B,2.4,'hexa',2,2)),joints(wallPanels(B,C,2.4,'hexa',2,2)));
});
