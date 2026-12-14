import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,MeshStandardMaterial} from 'three';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {deckPlan} from '../src/deck.js';
import {settingPlan} from '../src/setting-plan.js';
import {forestLayout} from '../src/forest-layout.js';
import {createCover} from '../src/forest-cover.js';
import {clearingGeometry} from '../src/clearing.js';
import {walkGround} from '../src/walk-ground.js';

for(const id of ['hd6','duet'])test(id+' camp plots stay apart and clear the main plot, tracks and trees',()=>{
 const m=buildFrame(makeDesign(id)),plans=deckPlan(m,2.5);
 const site=settingPlan('camp',m,plans);
 const xs=plans.flatMap(p=>p.rim.map(v=>v.x)),zs=plans.flatMap(p=>p.rim.map(v=>v.y));
 const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs);
 const centres=[{x:0,z:0},...site.placements];
 if(id==='hd6')assert.equal(site.placements.length,5);
 assert.ok(new Set(site.placements.map(p=>p.yaw)).size>=2);
 assert.ok(new Set(centres.map(p=>p.z)).size>=3);
 for(let i=1;i<centres.length;i++)for(let j=0;j<i;j++){
  const a=centres[i],b=centres[j];
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=27);
 }
 assert.ok(forestLayout(plans,null,site).every(d=>site.space(d.x,d.z)>0));
});

test('pond has a sloped shore and a walkable jetty. Clearing restores the original terrain',()=>{
 const model=buildFrame(makeDesign('hd6')),plans=deckPlan(model,2.5);
 const site=settingPlan('estate',model,plans),stage={model,plans,clearing:{setting:site}};
 const g=clearingGeometry(),ground=new Mesh(g,new MeshStandardMaterial()),before=g.attributes.position.array.slice();
 const layout=forestLayout(plans,null,site);
 const cover=createCover(plans,null,false,ground,layout,site,stage);
 const {x,y,z}=site.pond;
 assert.ok(site.height(x,z)<y&&site.blocked(x,z));
 assert.ok(!site.blocked(x-6,z));
 assert.ok(Math.abs(walkGround(stage,x-6,z)-walkGround(stage,x-6.1,z))<1e-6);
 assert.ok(site.blocked(site.fence,0));
 assert.ok(cover.getObjectByName('Зелёный периметр'));
 assert.ok(cover.getObjectByName('lagoon'));
 assert.ok(layout.every(d=>site.radius(d.x,d.z)>1));
 assert.equal(settingPlan('forest',model,plans),null);
 createCover(plans,null,false,ground);
 assert.deepEqual(g.attributes.position.array,before);
});

test('shrinking a cabin preserves the private clearings and keeps light posts off the paths',()=>{
 const make=size=>settingPlan('camp',{bounds:[[-size,size],[0,4],[-size,size]]},[]);
 const large=make(6),small=make(3);
 assert.deepEqual(large.placements,small.placements);
 assert.ok(small.lamps.length>0);
 for(const [x,z] of small.lamps){
  assert.ok(small.distance(x,z)>.2);
  assert.ok(small.blocked(x,z));
 }
 for(const p of small.placements)assert.ok(small.blocked(p.cx,p.cz));
 assert.equal(small.blocked(0,0),false);
});
