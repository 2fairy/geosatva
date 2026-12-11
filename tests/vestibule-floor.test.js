import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {constructionBase} from '../src/construction-base.js';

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
