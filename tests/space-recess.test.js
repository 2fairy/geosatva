import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceBath,setMirror,mirrorMount} from '../src/space-bath.js';
import {bathRecesses,mirrorAccess} from '../src/space-recess.js';
import {perimeterParts,utilityStudy} from '../src/space-utility.js';
import {mirror,overlaps} from '../src/space-zones.js';
import {canOccupy} from '../src/space-site.js';

const model=buildFrame(catalogDesign('hd6'));
const entry={x:-.209198373933257,z:3.454984288639912,width:.926};
const study=(side,options={})=>spaceStudy(model,{side,windows:'wide',...options},entry);
const ray=(from,to)=>new T.Raycaster(new T.Vector3(...from),new T.Vector3(...to).sub(new T.Vector3(...from)).normalize());
const dispose=(...groups)=>groups.forEach(root=>root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()}));
for(const side of [-1,1])test('HD6 · dry storage is accessible through both actual wall skins · '+side,()=>{
 const plan=study(side,{boiler:'wood'}),c=plan.best;
 const room=spaceBath(plan),parts=perimeterParts(plan);
 try{
  const slots=bathRecesses(plan);
  assert.ok(room.getObjectByName('Рифление стекла'));
  assert.ok(room.getObjectByName('Поддон душа'));
  assert.ok(room.getObjectByName('Инсталляция'));
  assert.equal(slots.length,2);
  assert.deepEqual(room.userData.recesses,slots);
  assert.equal(parts.userData.recessLitres,slots.reduce((n,q)=>n+q.storageLitres,0));
  assert.ok(parts.userData.storageLitres>parts.userData.recessLitres);
  const [,,,b]=mirror(side,c.bath);
  for(const slot of slots){
   const {box,view,rows,out,face,z,low,top}=slot;
   assert.ok(box[3]<b-.065&&top<1.96&&low>.845);
   assert.ok(!overlaps(box,c.stair)&&!overlaps(box,c.stove.box)&&!overlaps(box,c.stove.clear));
   assert.ok(canOccupy(plan,...plan.shell.world(view.eye[0],view.eye[2]),{door:true}));
   assert.ok(slot.storageLitres>0);
   for(const row of rows){
    const y=(row.lo+row.hi)/2;
    const probe=ray([face-out*.12,y,z],[face,y,z]);
    probe.far=.12+row.depth+.012;
    assert.equal(probe.intersectObject(room,true).length,0,'blocked lining');
    const hit=probe.intersectObject(parts,true)[0];
    assert.ok(hit&&hit.distance>.12,'missing case');
    assert.ok(plan.shell.ceiling(row.box)>=row.hi);
   }
  }
 }finally{dispose(room,parts)}
});

test('a rounded bathtub leaves the shelf reveal on the dry side',()=>{
 const plan=spaceStudy(buildFrame(catalogDesign('hd7')),{bath:'tub'},entry);
 assert.ok(plan.best.tub);
 const room=spaceBath(plan),q=room.userData.recesses.find(slot=>slot.name==='laundry');
 try{
  const tub=room.getObjectByName('Ванна с радиусным торцом');
  assert.ok(tub&&!room.getObjectByName('Поддон душа'));
  const extent=new T.Box3().setFromObject(tub);
  assert.ok(Math.abs(extent.max.z-extent.min.z-1.65)<1e-5);
  if(q)assert.ok(q.box[2]-extent.max.z>.06);
 }finally{dispose(room)}
});

test('raised storage stays above the tank and does not inflate the hatch volume',()=>{
 const plan=study(1,{waterSource:'tank',days:14});
 const data=utilityStudy(plan),bay=data.bays.find(q=>q.name==='utility');
 assert.equal(bay.kind,'tank');assert.equal(bay.storageLitres,0);
 assert.equal(bay.litres,plan.best.tank.litres);
 assert.ok(bay.recess.low>.06+plan.best.tank.height+.032);
});

test('a short, glazed or obstructed end keeps its solid wall and contributes zero shelf litres',()=>{
 // Isolate the original solid wall. A walk-in changes the face datum.
 const source=study(-1,{boiler:'wood'}),c={...source.best,services:{...source.best.services,rooms:[],niches:[]}};
 const plan={...source,best:c},bay=c.bays.find(q=>q.name==='laundry');
 const slot=bathRecesses(plan).find(q=>q.name==='laundry');
 const changed=(changes,opts={})=>({...plan,...opts,best:{...c,...changes}});
 const barrier=[slot.box[0],slot.box[1],slot.box[2],slot.box[3]];
 const face={key:'new',p:[[slot.face,1.3,slot.z],[slot.face,1.7,slot.z],[slot.face,1.4,slot.z+.04]]};
 for(const p of [
  changed({bays:[{...bay,box:[...bay.box.slice(0,3),slot.z-.08]}]}),
  changed({occupied:[...c.occupied,barrier]}),
  changed({}, {shell:{...plan.shell,triangles:[...plan.shell.triangles,face]},glass:new Set(['new'])})
 ]){
  const info=utilityStudy(p).bays.find(q=>q.name==='laundry');
  assert.equal(info.recess,undefined);assert.ok(info.recessReason);assert.equal(info.storageLitres,0);
  const room=spaceBath(p),probe=ray([slot.face-slot.out*.12,1.36,slot.z],[slot.face,1.36,slot.z]);
  assert.ok(probe.intersectObject(room,true)[0].distance<.14);
  dispose(room);
 }
});

test('the entire mirror swings clear of its service opening and returns to its exact position',()=>{
 for(const side of [-1,1]){
  const plan=study(side),room=spaceBath(plan),q=mirrorAccess(plan);
  const carrier=mirrorMount(room),p=new T.Vector3(...room.userData.mirror.at);
  assert.ok(q.depth>=.04&&q.back===plan.best.bath[2]);
  assert.ok(Math.abs(q.x-q.hinge[0])>room.userData.mirror.radius+.018+.009);
  for(const t of [0,.5,1,0]){
   setMirror(room,t);
   const moved=carrier.localToWorld(p.clone());
   if(t===0)assert.ok(moved.distanceTo(p)<1e-6);
   else assert.ok(moved.z>p.z);
   const probe=ray([q.x,q.y,q.z+.42],[q.x,q.y,q.z]);
   probe.far=q.z+.42-q.back+.003;
   if(t===1)assert.equal(probe.intersectObject(room,true).length,0);
   if(t===0)assert.ok(probe.intersectObject(room,true).length);
  }
  dispose(room);
 }
});
