import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {clearingGeometry} from '../src/clearing.js';
import {forestClearance,forestLayout} from '../src/forest-layout.js';
import {meadow,surfaceHeight} from '../src/meadow.js';

for(const approach of ['stairs','ramp'])test('HD6 meadow follows terrain and clears the 2.5 m deck and '+approach,()=>{
 const c=makeDesign('hd6'),m=buildFrame(c),plans=deckPlan(m,2.5);
 const entry=buildEntry(plans,{...c.accessories,deck:2.5,approach,rampLength:10},{},m.faces,m);
 const terrain=clearingGeometry(),height=surfaceHeight(terrain);
 const free=forestClearance(plans,entry),descriptors=forestLayout(plans,entry);
 // Probe beyond the terrace to ensure this fixture actually protects the approach.
 const foot=entry.localToWorld(new Vector3(0,0,approach==='stairs'?4:13));
 assert.ok(forestClearance(plans)(foot.x,foot.z));
 assert.ok(!free(foot.x,foot.z));

 const matrix=new Matrix4(),p=new Vector3(),reference=new Vector3();
 let full;
 for(const compact of [false,true]){
  const group=meadow(terrain,free,descriptors,compact);
  const grass=group.getObjectByName('Kasane grass');
  assert.ok(grass.count>0&&grass.count<=(compact?10500:24000));
  assert.ok(grass.geometry.index.count*grass.count/3<=(compact?147000:336000));
  assert.ok(group.children.length<=3);
  if(!compact)full=grass;
  else assert.ok(grass.count<full.count*.65);
  for(const mesh of group.children){
   const points=mesh.geometry.attributes.position;
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
    if(mesh===grass){
     assert.ok(Math.abs(p.y-height(p.x,p.z))<.015);
     if(compact){
      reference.fromArray(full.instanceMatrix.array,16*i+12);
      assert.ok(reference.equals(p),'compact tufts keep their centres');
     }
    }
    // A clear root alone does not guarantee that inclined tips clear the deck.
    for(let k=0;k<points.count;k++){
     p.fromBufferAttribute(points,k).applyMatrix4(matrix);
     assert.ok(free(p.x,p.z),mesh.name);
    }
   }
  }
 }
});
