import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,MeshStandardMaterial} from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceHome,canOccupy} from '../src/space-site.js';
import {mid} from '../src/space-zones.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening} from '../src/opening-model.js';
import {walkBounds} from '../src/interior-view.js';
import {walkPassage} from '../src/walk-passage.js';

const config=catalogDesign('hd6'),model=buildFrame(config);
for(const leaf of ['wood','open'])test('generated layout leaves the actual '+leaf+' threshold open in both directions',()=>{
 const options={...config.accessories,leaf},plans=deckPlan(model,options.deck??2);
 const mat=new MeshStandardMaterial(),materials=Object.fromEntries(['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,mat]));
 const entryPreview=buildEntry(plans,options,materials,model.faces,model);
 const stage={model,plans,entryPreview,drawnFrame:withOpening(model,entryPreview)};
 const entry=spaceEntry(stage),pass=walkPassage(stage,1.62,walkBounds(model,1.62),walkBounds);
 const data=entryPreview.userData;
 if(data.swing)assert.equal(leaf,'wood');
 for(const seed of [0,3,7,9,21]){
  const p=spaceStudy(model,{seed},entry),c=p.best;
  const [x,z]=p.shell.world(...p.entry);
  assert.ok(canOccupy(p,x,z)&&pass(x,z));
  const [u,v]=p.shell.world(...p.threshold);
  if(data.swing){
   data.swing.angle=0;assert.equal(pass(u,v),false);
   data.swing.angle=Math.PI/2;
  }
  for(const sign of [-1,1])for(let i=0;i<80;i++){
   const h=(sign===1?i:79-i)*.05;
   const a=x+h*Math.sin(entry.yaw),b=z+h*Math.cos(entry.yaw);
   assert.ok(canOccupy(p,a,b)&&pass(a,b),[seed,h,a,b].join(' '));
  }
  for(const box of [c.stair??c.bed,c.wardrobe?.box,c.kitchen,c.lounge&&c.coffeeBox,c.stove?.box].filter(Boolean)){
   assert.equal(canOccupy(p,...p.shell.world(...mid(box))),false);
  }
  const wc=p.shell.world(c.sign*(c.jamb+c.door/2),c.z-.3);
  assert.equal(canOccupy(p,...wc),false);
  assert.equal(canOccupy(p,...wc,{door:true}),true);
 }
 mat.dispose();
});
test('site furniture uses the selected geometry, can be removed and leaves the original stage alone',()=>{
 const p=spaceStudy(model,{},{}),scene=new Scene(),cam=new PerspectiveCamera();
 const stage={scene,cam,r:{shadowMap:{}}};
 const h=spaceHome(stage,p,{});
 assert.equal(scene.children.length,1);
 assert.ok(h.root.getObjectByName('Санузел'));
 assert.ok(h.plan.clear(...p.shell.world(...p.entry)));
 h.dispose();assert.equal(scene.children.length,0);
});
test('all the way through HD6 Duo, the analytic split must not act as a solid wall',()=>{
 const model=buildFrame(catalogDesign('twins'));
 const p=spaceStudy(model,{people:5,second:'sleep'});
 assert.ok(p.annex);
 for(const room of p.pair.rooms){
  for(let i=0;i<=24;i++){
   const [x,z]=room.origin.map((v,k)=>v+(p.pair.seam.center[k]-v)*i/24);
   assert.ok(canOccupy(p,x,z));
  }
 }
 for(const r of p.annex.regions)assert.equal(canOccupy(p,...p.annex.shell.world(...mid(r.box))),false);
});
