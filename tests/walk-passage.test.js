import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {walkBounds} from '../src/interior-view.js';
import {walkPassage} from '../src/walk-passage.js';

for(const [system,position,leaf] of [['hexa',0,'wood'],['tria',25,'round'],['zome',0,'open']]){
 test(system+' walk through actual doorway, keeping jambs, side glazing and shell solid',()=>{
  const hd6=system==='hexa',design=makeDesign(hd6?'hd6':'vaulted',system);
  const options=hd6?design.accessories:{entry:'door',position,leaf,vestibule:!!position,porchDepth:.9};
  const model=buildFrame(design),plans=deckPlan(model,options.deck??2);
  const entryPreview=buildEntry(plans,options,{},model.faces,model);
  const drawnFrame=withOpening(model,entryPreview),data=entryPreview.userData;
  const sill=data.fillings.find(f=>f.name==='Коробка · порог').node;
  const {x,z}=sill.position,width=sill.geometry.parameters.width;
  assert.equal(!!data.swing,leaf!=='open');
  if(hd6)assert.ok(data.reference&&data.dimensions.sidelightWidth>0);
  const clear=walkBounds(model,1.62);
  const can=walkPassage({model,drawnFrame,plans,entryPreview},1.62,clear,walkBounds);
  function at(dx,dz,check=can){
   const p=entryPreview.localToWorld(new Vector3(x+dx,0,z+dz));
   return check(p.x,p.z);
  }
  assert.ok(Array.from({length:50},(_,i)=>at(0,-i*.05,clear)).includes(false));
  if(data.swing){
   assert.ok(!at(0,0));
   data.swing.angle=Math.PI/4;
   assert.ok(!at(0,width/2));
   data.swing.angle=Math.PI/2;
   assert.ok(!at(-width/2,width*.7));
  }
  for(let i=-45;i<=100;i++)assert.ok(at(0,i*.05),'distance '+i*.05);
  if(data.swing){
   data.swing.angle=0;
   assert.ok(!at(0,.1));
   data.swing.angle=Math.PI/2;
   for(let i=100;i>=-45;i--)assert.ok(at(0,i*.05),'return '+i*.05);
  }
  assert.ok(!at(width/2,0));
  if(data.dimensions.sidelightWidth)assert.ok(!at((data.dimensions.width+data.dimensions.sidelightWidth)/2,0));
  assert.ok(Array.from({length:100},(_,i)=>at(1.6,-i*.05)).includes(false));
  assert.ok(!at(0,120));
 });
}
