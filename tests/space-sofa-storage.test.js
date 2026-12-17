import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-settings.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceLiving} from '../src/space-living.js';
import {sofaStorage,podiumSupport} from '../src/space-sofa-storage.js';
import {sofaReturn,setSofa} from '../src/space-sectional.js';
import {pointInside} from '../src/space-contours.js';
import {overlaps} from '../src/space-zones.js';
import {sofaBox} from '../src/space-modules.js';

const config=catalogDesign('hd6'),m=buildFrame(config),options=normalizeAccessories(config.accessories);
const material=new T.MeshBasicMaterial(),materials=Object.fromEntries(
 ['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
const entryModel=buildEntry(deckPlan(m,options.deck),options,materials,m.faces,m);
const entry=spaceEntry({entryPreview:entryModel,glassCells:new Set()});
for(const o of [entryModel,entryModel?.userData.portal])o?.traverse(q=>q.geometry?.dispose());
material.dispose();

function checkedVertices(room,plan){
 const sofa=plan.best.sofa;
 const [l,r,a,b]=sofaBox(sofa,-sofa.width/2,sofa.width/2,0,50);
 const m=new T.Matrix4(),v=new T.Vector3();
 room.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld)}
   else m.copy(mesh.matrixWorld);
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(m);
    assert.ok(v.y>=0&&v.y<.9);
    assert.ok(v.x>=l-1e-5&&v.x<=r+1e-5&&v.z>=a-1e-5&&v.z<=b+1e-5);
    assert.ok(pointInside(plan.bands.counter,v.x,v.z),mesh.name+' clips a facet');
   }
  }
 });
}

for(const cinema of [false,true])test('HD6 · opening covers behind '+(cinema?'cinema':'wall')+' sofa',()=>{
 const plan=spaceStudy(m,{cinema},entry),c=plan.best;
 assert.equal(c.sofa.facing,cinema?'kitchen':'wall');
 const living=spaceLiving(plan),guest=new T.Group(),layers={living,guest};
 const info=living.userData.chest;
 const cabinet=living.getObjectByName('Короб за диваном');
 const drawers=living.getObjectByName('Ящики для белья');
 const moving=[],lids=[];
 living.traverse(o=>{
  if(o.name==='Крышка бельевого короба')lids.push(o);
  if(o.name==='Диван'&&!o.matrixAutoUpdate)moving.push(o);
 });
 try{
  assert.ok(info.litres>55&&info.boxes.length>=1);
  assert.equal(info.boxes.length,lids.length);assert.equal(lids.length,moving.length);
  assert.equal(info.litres,info.boxes.reduce((n,q)=>n+Math.floor(q.w*q.d*q.h*1000),0));
  assert.ok(info.boxes.every(q=>!overlaps(q.box,c.sofaBed)));
  assert.ok(!living.getObjectByName('Встроенный короб'));
  for(const t of [0,.25,.5,.75,1]){
   setSofa(layers,{chest:true},0,t);
   living.updateMatrixWorld(true);
   for(const part of [...moving,cabinet])checkedVertices(part,plan);
   if(t!==0&&t!==1)continue;
   for(const q of info.boxes){
    const [l,r,a,b]=q.box;
    const ray=new T.Raycaster(new T.Vector3((l+r)/2,.89,(a+b)/2),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(cabinet,true)[0];
    if(!t)assert.ok(Math.abs(hit.point.y-info.cap)<.0021);
    else assert.ok(hit.point.y<info.cap-.06&&hit.object.geometry.name==='Sculta · upholstery');
   }
  }
  const from=new T.Vector3(...info.view.eye),at=new T.Vector3(...info.view.target);
  assert.equal(new T.Raycaster(from,at.sub(from).normalize()).intersectObject(living,true)[0].object.geometry.name,
   'Sculta · upholstery');
  setSofa(layers,{night:true,drawer:true,chest:true});
  assert.ok(guest.visible&&drawers.position.z===0&&lids.every(o=>!o.rotation.x));
  setSofa(layers,{drawer:true});assert.equal(drawers.position.z,.295);
  setSofa(layers,{drawer:true,chest:true});assert.equal(drawers.position.z,0);
  setSofa(layers,{});
  assert.ok(moving.every(mesh=>mesh.matrix.equals(new T.Matrix4())));

  const base=new T.Group(),local=new T.Group();
  base.add(local);local.position.copy(living.children[0].position);local.rotation.copy(living.children[0].rotation);
  const returnPlan=sofaReturn(local,plan,{podium:true});
  assert.ok(returnPlan.table&&returnPlan.cap===.36&&base.userData.chest===returnPlan);
  assert.ok(Math.abs(new T.Box3().setFromObject(base).max.y-.36)<1e-5);
  setSofa({living:base},{chest:true});base.updateMatrixWorld(true);
  checkedVertices(base,plan);
  const blocked=sofaBox(c.sofa,-.36,.36,.532,2.1);
  const alt={...plan,best:{...c,secondary:{bed:blocked}}};
  assert.equal(podiumSupport(alt),false);
  assert.ok(sofaStorage(alt).boxes.every(o=>!overlaps(o.box,blocked)));
  const [l,r,a,b]=sofaBox(c.sofa,-.06,.06,.57,.60);
  const glass={key:'new window',p:[[l,.37,a],[r,.77,a],[r,.54,b]]};
  assert.equal(podiumSupport({...plan,glass:new Set([glass.key]),
   shell:{...plan.shell,triangles:[...plan.shell.triangles,glass]}}),false);
  const high={...glass,p:[[l,1.16,a],[r,1.24,a],[r,1.19,b]]};
  assert.equal(podiumSupport({...plan,glass:new Set([high.key]),
   shell:{...plan.shell,triangles:[...plan.shell.triangles,high]}}),false,'raised folded leaf must clear glazing');
  base.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
  assert.ok(!living.getObjectByName('Зеркальная вставка'));
  if(!cinema){
   const closedWall=spaceLiving({...plan,glass:new Set(),entryCells:new Set()});
   try{
    assert.ok(closedWall.getObjectByName('Зеркальная вставка'));
    setSofa({living:closedWall},{chest:true});closedWall.updateMatrixWorld(true);
    const eye=new T.Vector3(...info.view.eye),target=new T.Vector3(...info.view.target);
    const ray=new T.Raycaster(eye,target.sub(eye).normalize());
    assert.equal(ray.intersectObject(closedWall,true)[0].object.geometry.name,'Sculta · upholstery');
   }finally{
    closedWall.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
   }
  }
 }finally{
  living.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.()});
 }
});
