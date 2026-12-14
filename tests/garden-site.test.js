import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Mesh,MeshStandardMaterial} from 'three';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {forestLayout,forestClearance} from '../src/forest-layout.js';
import {createCover} from '../src/forest-cover.js';
import {clearingGeometry} from '../src/clearing.js';
import {gardenPlan} from '../src/garden-plan.js';
import {setGardenGround} from '../src/garden-site.js';
import {setMeadowProgress} from '../src/meadow.js';
import {Sightline} from '../src/sightline.js';

for(const approach of ['none','stairs','ramp'])test('garden clears the HD6 structure and '+approach,()=>{
 const c=makeDesign('hd6'),m=buildFrame(c),plans=deckPlan(m,2.5);
 const e=buildEntry(plans,{...c.accessories,approach,rampLength:10},{},m.faces,m);
 const site=gardenPlan(plans,e),free=forestClearance(plans,e);
 assert.ok(free(site.car.x,site.car.z,2.6));assert.ok(free(site.seats.x,site.seats.z,1.58));
 const layout=forestLayout(plans,e);
 assert.ok(layout.every(d=>site.distance(d.x,d.z)>0));
 if(approach!=='none')return;
 const g=clearingGeometry(),pos=g.attributes.position.array.slice();
 const cover=createCover(plans,e,false,new Mesh(g,new MeshStandardMaterial()),layout);
 for(let i=0;i<60&&setMeadowProgress(cover,1,1);i++);
 const grass=cover.getObjectByName('Kasane grass'),a=grass.instanceMatrix.array;
 let under=0;
 for(let i=0;i<grass.count;i++){
  const x=a[16*i+12],z=a[16*i+14];
  if(Math.hypot(x,z)<4)under++;
  assert.ok(site.distance(x,z)>0);
 }
 assert.ok(under>300);
 const camera=new PerspectiveCamera(38,1.78,.05,160),sight=new Sightline();
 camera.position.set(0,1.6,0);camera.updateMatrixWorld();sight.update(camera);
 const count=grass.count;
 sight.grass(cover);
 assert.ok(sight.active[0].view.count<count);
 sight.restore();assert.equal(grass.count,count);
 setGardenGround(g,null);
 assert.deepEqual(g.attributes.position.array,pos);
 assert.ok(g.attributes.wear.array.every(v=>v===-1));
});
