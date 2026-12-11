import test from 'node:test';
import assert from 'node:assert/strict';
import * as writer from 'openskp';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {serviceBays} from '../src/lower-belt.js';
import {catalogue} from '../src/sheets.js';
import {beltDrawings} from '../src/belt-drawings.js';
import {modelSKP} from '../src/model-skp.js';
for(const [system,id] of [['hexa','hd6'],['tria','td6'],['zome','zd6']]){
 test(id+' first-floor panels use their real polygon for dimensions, reserves and elevations',()=>{
  const m=buildFrame({...catalogDesign(id,system),firstFloor:true,skirtHeight:2.5,autoSkirt:false,serviceHeight:.12});
  const all=m.lowerBelt.panels,bays=serviceBays(m),sectors=new Set(all.map(p=>p.bay));
  assert.ok(all.some(p=>p.top<2.49));
  assert.ok(bays.some(p=>p.fit)&&sectors.size>3);
  for(const p of bays){
   const {polygon:outline,clear}=p;
   assert.ok(p.height===p.top-p.bottom&&p.width>0);
   for(const x of [clear.left,clear.right])for(const y of [clear.top,clear.bottom]){
    const sides=outline.map(([a,b],i)=>{
     const [c,d]=outline[(i+1)%outline.length];return (c-a)*(y-b)-(d-b)*(x-a);
    });
    assert.ok(sides.every(v=>v>=-1e-8)||sides.every(v=>v<=1e-8));
   }
  }
  const texts=[],polys=[],heads=[];
  beltDrawings(m,catalogue(m),{fmt:x=>String(x),text:s=>texts.push(String(s)),head:s=>heads.push(s),
   line(){},poly:p=>polys.push(p),fit:()=>p=>p});
  assert.equal(heads.filter(s=>s==='Развёртки стен первого этажа').length,Math.ceil(sectors.size/6));
  assert.ok(polys.every(poly=>poly.flat().every(Number.isFinite)));
  assert.ok(texts.some(s=>s.startsWith('Высота стен '))&&!texts.some(s=>s.includes('undefined')));
  if(system==='hexa'){
   const skp=writer.parseSkp(modelSKP(m,writer));
   const records=skp.root.instances.map(i=>i.attributeDictionaries?.['Грань']);
   assert.equal(records.filter(q=>q?.firstFloor===1&&q.wallBay).length,all.length);
   assert.equal(records.filter(q=>q?.type==='service-zone').length,bays.filter(b=>b.fit).length);
  }
 });
}
