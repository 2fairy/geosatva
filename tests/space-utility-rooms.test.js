import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceEntry} from '../src/space-settings.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {spaceBath} from '../src/space-bath.js';
import {perimeterParts} from '../src/space-utility.js';
import {canOccupy} from '../src/space-site.js';
import {pointInside} from '../src/space-contours.js';
import {overlaps} from '../src/space-zones.js';
import {utilityRooms} from '../src/space-utility-rooms.js';

function exercise(id,people){
 const config=catalogDesign(id),m=buildFrame(config),options=normalizeAccessories(config.accessories);
 const material=new T.MeshBasicMaterial(),materials=Object.fromEntries(
  ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
 const e=buildEntry(deckPlan(m,options.deck),options,materials,m.faces,m);
 const entry=spaceEntry({entryPreview:e,glassCells:new Set()});
 const plan=spaceStudy(m,{seed:0,people,guests:1},entry);
 for(const root of [e,e?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
 material.dispose();
 return plan;
}

function inspect(plan,q,parts,bath){
 const c=plan.best,doorX=c.sign*(c.jamb+c.door/2);
 const can=(x,z)=>canOccupy(plan,...plan.shell.world(x,z),{door:true});
 const path=q.access==='bath'?[[doorX,c.z+.37],[doorX,q.route[0][1]],...q.route]:q.route;
 assert.ok(can(q.view.eye[0],q.view.eye[2]));
 assert.ok(c.occupied.includes(q.box));
 assert.ok(q.rows.length&&q.clearArea>0);
 assert.equal(q.storageLitres,q.rows.reduce((sum,row)=>sum+row.litres,q.shoeLitres??0));
 for(const row of q.rows){
  assert.ok(!overlaps(row.box,c.stair));
  for(const item of [c.stove,c.boiler])if(item)assert.ok(!overlaps(row.box,item.box));
  assert.ok(!q.machine||row.lo>.9||!overlaps(row.box,q.machine.box));
  if(c.services.panel)assert.ok(!overlaps(row.box,c.services.panel.box));
 }
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[u,v]=path[i],d=Math.hypot(u-a,v-b);
  for(let n=0;n<=40;n++)assert.ok(can(a+(u-a)*n/40,b+(v-b)*n/40),q.name+' route '+i+'/'+n);
  // The cut has to exist in both the tile and the partition, not just
  // in the walker's collision data.
  for(const height of [.32,1,1.7,1.97]){
   const ray=new T.Raycaster(new T.Vector3(a,height,b),new T.Vector3(u-a,0,v-b).normalize(),0,d);
   assert.equal(ray.intersectObjects([bath,parts],true).length,0,q.name+' blocked at '+height);
  }
 }
 const unit=parts.getObjectByName(q.name==='utility'?'Постирочная по скату':'Гардеробная по скату');
 assert.ok(unit);
 const back=unit.getObjectByName('Спинка по обшивке');
 assert.ok(back);
 // A washer occupies the first 922 mm. Do not put joinery through its feet.
 if(q.rows.some(row=>row.lo<.1)){
  const g=unit.getObjectByName('Общий цоколь').geometry;
  const cuts=g.userData.scultaCuts;
  assert.ok(cuts?.length,'Each plinth blank keeps an independent Sculta range');
  assert.equal(cuts.at(-1),g.attributes.position.count);
  assert.ok(cuts.every((end,i)=>end%3===0&&end>(cuts[i-1]??0)));
 }
 else assert.ok(q.machine&&q.rows.every(row=>row.lo>=.922)&&!unit.getObjectByName('Общий цоколь'));
 for(const {box:[l,r,a,b],lo,hi,kind} of q.rows){
  // The cutaway cannot see the towels through the exterior. From the
  // opposite side the first hit must be contents within the open shelf.
  const inner=r-l-.032;
  const n=kind==='rail'?Math.max(2,Math.floor(inner/.095)):kind==='supplies'?Math.floor(inner/.105):1;
  const x=(l+r)/2+(n%2?0:inner/(2*n)),y=kind==='rail'?(hi+lo)/2:lo+.116;
  const see=(z,sign)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,sign))
   .intersectObject(unit,true)[0];
  const rear=see(-10,1),inside=see(b+.018,-1);
  assert.ok(rear?.object===back&&rear.point.z<a,'open back');
  assert.ok(inside?.object!==back&&inside?.point.z>a&&inside?.point.z<b,
    q.name+' '+kind+' front '+inside?.point.z+' outside '+a+'..'+b);
 }
 let count=0;
 unit.traverse(mesh=>{
  if(!mesh.isInstancedMesh)return;
  const matrix=new T.Matrix4();mesh.geometry.computeBoundingBox();
  for(let i=0;i<mesh.count;i++){
   count++;mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
   const {min,max}=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
   const ring=max.y<=.90001?plan.bands.counter:max.y<=1.55001?plan.bands.seated:plan.bands.standing;
   assert.ok(min.y>=-1e-5&&max.y<2);
   for(const x of [min.x,max.x])for(const z of [min.z,max.z])assert.ok(pointInside(ring,x,z),q.name+' clips shell');
  }
 });
 assert.ok(count>0);
}

for(const [id,people] of [['hd6',2],['hd7',3],['hd8',4]])test(id+' · real access and contents in both returns',()=>{
 const plan=exercise(id,people),c=plan.best,bath=spaceBath(plan),parts=perimeterParts(plan);
 try{
  for(const child of bath.children)if(child.userData.slideX)child.position.x=child.userData.slideX;
  bath.updateMatrixWorld(true);
  const {rooms,clearArea}=c.services;
  assert.equal(rooms.length,2);
  const wet=rooms.find(q=>q.name==='utility'),side=rooms.find(q=>q.name==='laundry');
  assert.equal(wet.access,'bath');assert.ok(wet.filters||c.services.panel);
  assert.equal(side.access,id==='hd6'?'bath':'aisle');
  if(id!=='hd6')assert.ok(wet.machine);
  assert.ok(clearArea>(id==='hd6'?1:2.4));
  assert.equal(parts.userData.storageLitres,parts.userData.recessLitres+rooms.reduce((s,q)=>s+q.storageLitres,0));
  for(const q of rooms)inspect(plan,q,parts,bath);
  const bay=c.bays.find(b=>b.name==='utility');
  const tank={...plan,best:{...c,tank:{height:.31}}};
  assert.equal(utilityRooms(tank,[bay]).length,0);
  const x=wet.side*(wet.inner+.13),z=wet.opening.end-.20;
  const window={key:'glass',p:[[x,.5,z],[x,1.6,z],[x,.95,z-.10]]};
  const glazed={...plan,glass:new Set(['glass']),shell:{...plan.shell,triangles:[...plan.shell.triangles,window]}};
  assert.equal(utilityRooms(glazed,[bay]).length,0);
 }finally{
  for(const root of [bath,parts])root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
 }
});
