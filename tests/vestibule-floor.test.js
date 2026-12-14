import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {constructionBase} from '../src/construction-base.js';
import {volumeDesign} from '../src/volume-series.js';
import {withOpening} from '../src/opening-model.js';
import {frameAudit} from '../src/frame-audit.js';

test('simple vestibule has one floor and a clear canopy in each system',()=>{
 for(const system of ['hexa','tria','zome']){
  const design=volumeDesign(system,4),model=buildFrame(design);
  const options={...design.accessories,entry:'door',vestibule:true,canopy:true};
  const entry=buildEntry(deckPlan(model),options,{},model.faces,model);
  assert.ok(entry?.userData.canopyFits,system);
  assert.equal(entry.userData.vestibuleFloor?.length,1,system);
  assert.ok(!entry.userData.reveals.panels.some(p=>p.kind.startsWith('cheek-')),system);
  const assembled=withOpening(model,entry);
  assert.equal(assembled.opening.fillings.filter(f=>f.name.startsWith('Тамбур · нижняя кромка')).length,2,system);
  const audit=frameAudit(assembled);
  assert.deepEqual(audit.rows.filter(r=>r.kind==='entry'&&r.issues.length).map(r=>r.name),[],system);
 }
});

test('HD7 vestibule has a continuous floor even when the terrace is removed',()=>{
 const design=catalogDesign('hd7');
 const m=buildFrame({...design,firstFloor:true,skirtHeight:2.4});
 for(const deck of [0,.25,2.5]){
  const plans=deckPlan(m,deck);
  const accessories={...design.accessories,vestibule:true,deck};
  const entry=buildEntry(plans,accessories,{},m.faces,m);
  const base=constructionBase(m,accessories,plans,entry.userData);
  assert.ok(base.thresholds.length);
  const local=entry.userData.cut.local;
  const contains=(p,x,z)=>{
   const turns=p.map(local).map(([a,,b],i,ring)=>{
    const [c,,d]=ring[(i+1)%ring.length];
    return (c-a)*(z-b)-(d-b)*(x-a);
   });
   return turns.every(v=>v>=-1e-8)||turns.every(v=>v<=1e-8);
  };
  for(const z of [.05,.23,entry.userData.seat-.01]){
   for(const x of [-.3,.07,.35]){
    assert.ok(base.vestibuleFloors.some(q=>contains(q.p,x,z)),[deck,x,z].join('/'));
    assert.ok(!base.terrace.boards.some(q=>contains(q.p,x,z)));
   }
  }
 }
});
