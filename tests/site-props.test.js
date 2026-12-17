import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {pondBoat} from '../src/pond-boat.js';
import {campPicnic} from '../src/camp-picnic.js';
import {forestBreakfast} from '../src/forest-breakfast.js';
import {estateGarden,doorstep} from '../src/estate-garden.js';
import {settingPlan} from '../src/setting-plan.js';
import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {deckPlan,deckTop,deckGround} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {gardenPlan} from '../src/garden-plan.js';

const config=makeDesign('hd6'),model=buildFrame(config),plans=deckPlan(model,2.5);
const entry=buildEntry(plans,config.accessories,{},model.faces,model);
const height=(x,z)=>.015*x+.03*z;
const camp=settingPlan('camp',model,plans,entry),estate=settingPlan('estate',model,plans,entry);
test('HD6 reserves picnic and lounge space outside the footpaths',()=>{
 const {x,z}=camp.picnic;
 assert.ok(camp.space(x,z)<0&&camp.distance(x,z)>0);
 const u=estate.pond.x-4.4,v=estate.pond.z+9.7;
 assert.ok(estate.space(u,v)<0&&estate.distance(u,v)>0&&estate.radius(u,v)>1);
 assert.equal(doorstep([],entry).children.length,0);
});
test('real KASANE shoots stay rooted inside the checked porch sleeves',()=>{
 const group=doorstep(plans,entry),m=new Matrix4(),v=new Vector3(),root=new Vector3();
 const plants=group.children.filter(o=>o.userData.kasane);
 assert.deepEqual(plants.map(m=>m.userData.kasane).sort(),['bloom','fern']);
 let triangles=0;
 for(const mesh of plants){
  assert.ok(mesh.geometry.attributes.color&&mesh.material.vertexColors);
  triangles+=mesh.count*mesh.geometry.index.count/3;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);root.setFromMatrixPosition(m);
   const size=mesh.userData.kasane==='bloom'?1.08:.70;
   assert.ok(Math.abs(root.y-(deckTop-deckGround+.527*size))<1e-5);
   const a=mesh.geometry.attributes.position;
   for(let j=0;j<a.count;j++){
    v.fromBufferAttribute(a,j).applyMatrix4(m).sub(root);
    assert.ok(Math.hypot(v.x,v.z)<=.27*size+1e-6&&v.y<=.58*size+1e-6);
   }
  }
 }
 assert.ok(triangles>1500&&triangles<=16000);
 const bank=estateGarden({...estate,height});
 assert.ok(bank.children.some(q=>q.userData.kasane==='bloom'&&q.count>=3));
});

test('turned planters leave a visible inner lip above the roots at all three scales',()=>{
 for(const [group,sizes] of [[doorstep(plans,entry),[1.08,.7]],[estateGarden({...estate,height}),[1.32,1.32,1.32]]]){
  const pot=group.children.find(o=>o.geometry.name==='Sculta · planter');
  assert.ok(pot?.material.vertexColors);
  assert.equal(pot.count,sizes.length);
  assert.ok(pot.geometry.attributes.position.count/3<=850);
  for(const [i,s] of sizes.entries()){
   const m=new Matrix4();pot.getMatrixAt(i,m);
   const ray=(point,direction=[0,-1,0])=>new Raycaster(new Vector3(...point).applyMatrix4(m),
    new Vector3(...direction).transformDirection(m)).intersectObject(pot).find(hit=>hit.instanceId===i);
   const floor=ray([.21,1,.045]),rim=ray([.935,1,.015]),wall=ray([0,.481,.019],[1,0,0]);
   assert.ok(floor?.face.normal.y>.999&&rim?.face.normal.y>.999&&wall?.face.normal.x<-.97);
   for(const {face} of [floor,rim,wall])for(const j of [face.a,face.b,face.c]){
    const n=new Vector3().fromBufferAttribute(pot.geometry.attributes.normal,j);
    assert.ok(Math.abs(n.length()-1)<1e-6&&n.dot(face.normal)>.99);
   }
   const drop=rim.point.y-floor.point.y;
   assert.ok(drop>=.01&&drop<=.02);
   const base=m.elements[13]-m.elements[5]/2;
   assert.ok(Math.abs(floor.point.y-base-.53*s)<.0001);
   assert.ok(Math.abs(m.getMaxScaleOnAxis()-.545*s)<1e-6);
   assert.equal(ray([1.003,1,0]),undefined);
   const colour=pot.geometry.attributes.color;
   assert.ok(colour.getX(floor.face.a)<colour.getX(rim.face.a)*.4);
  }
 }
});

test('pots and crowns stay clear of both ramp edges as the entry widens',()=>{
 const counts=[];
 for(const width of [.8,1.9,3]){
  const e=buildEntry(plans,{...config.accessories,approach:'ramp',rampWidth:width},{},model.faces,model);
  const group=doorstep(plans,e),m=new Matrix4(),v=new Vector3(),a=e.rotation.y;
  counts.push(group.children.find(o=>o.geometry.name==='Sculta · planter')?.count??0);
  for(const o of group.children)for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);
   const p=o.geometry.attributes.position;
   for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j).applyMatrix4(m).sub(e.position);
    const u=v.x*Math.cos(a)-v.z*Math.sin(a)-e.userData.approach.offset;
    assert.ok(Math.abs(u)>width/2+.065-1e-6);
   }
  }
 }
 assert.deepEqual(counts,[2,1,0]);
});
for(const group of [forestBreakfast(gardenPlan(plans,entry),height),pondBoat(),campPicnic({...camp,height}),estateGarden({...estate,height}),doorstep(plans,entry)]){
 test(group.name+' uses bounded batches and valid transforms',()=>{
  const box=new Box3().setFromObject(group);
  assert.ok(!box.isEmpty()&&box.min.y>-2&&box.max.y<8);
  assert.ok(group.children.length<=8);
  for(const mesh of group.children){
   assert.ok(mesh.isInstancedMesh);
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
   assert.ok(mesh.instanceColor.array.every(n=>n>=0&&n<=1));
  }
 });
}
