import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {spaceHeating} from '../src/space-heating.js';

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-6,value+' ≠ '+expected);
const center=[.83,-1.27];
function reservation(width,depth,face){
 const [x,z]=center,[u,v]=face;
 const dx=(width*Math.abs(v)+depth*Math.abs(u))/2,dz=(width*Math.abs(u)+depth*Math.abs(v))/2;
 return {box:[x-dx,x+dx,z-dz,z+dz],face};
}
function bounds(o,face){
 const [nx,nz]=face;
 const box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
 return {width:Math.abs(nz)*size.x+Math.abs(nx)*size.z,depth:Math.abs(nx)*size.x+Math.abs(nz)*size.z,
  offset:(c.x-center[0])*nx+(c.z-center[1])*nz,side:(c.x-center[0])*nz-(c.z-center[1])*nx,
  bottom:box.min.y,top:box.max.y};
}
test('no equipment outside the selected reservations',()=>{
 assert.equal(spaceHeating({best:{}}).children.length,0);
});
test('switching energy source cannot leave a stove or bind a wood stack to a boiler',()=>{
 const stove=reservation(.76,.72,[0,1]),boiler=reservation(.60,.34,[0,1]);
 for(const [source,kind,expected] of [
  ['wood','wood','Печь'],['gas','gas','Газовый котёл · эскиз'],
  ['electric','wood','Электрокотёл'],['shared-gas','gas',null],['shared-wood','wood',null],
  ['gas','wood',null]
 ]){
  const scene=spaceHeating({settings:{boiler:source},best:{stove,boiler,flue:{kind}}});
  try{
   assert.equal(scene.children.length,expected?1:0,source);
   if(expected)assert.ok(scene.getObjectByName(expected),expected);
  }finally{
   scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
  }
 }
});
for(const face of [[1,0],[-1,0],[0,1],[0,-1]])test('appliance envelopes face '+face,()=>{
 for(const kind of ['stove','boiler']){
  const stove=kind==='stove';
  const slot=stove?reservation(.76,.72,face):reservation(.60,.34,face);
  const scene=spaceHeating({best:{[kind]:slot}});
  assert.equal(scene.children.length,1);
  const group=scene.children[0],hardware=group.getObjectByName(stove?'Печь':'Электрокотёл');
  assert.ok(hardware);
  const axis=new T.Vector3(0,0,1).transformDirection(group.matrixWorld);
  near(axis.x,face[0]);near(axis.z,face[1]);
  const b=bounds(hardware,face);
  near(b.side,0);near(b.width,stove?.495:.43);near(b.depth,stove?.44:.26);
  near(b.bottom,stove?.01:1);near(b.top-b.bottom,stove?1.066:.775);
  if(stove){
   near(b.offset,0);
   const base=bounds(group.getObjectByName('Каменная подложка'),face);
   near(base.bottom,0);near(base.top,b.bottom);
   assert.ok(base.width<=.760001&&base.depth<=.720001);
  }else near(b.offset-b.depth/2,-.34/2);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   assert.equal(o.material.emissive.getHex(),0);
   assert.ok(['METAL','STONE'].includes(o.userData.finish));
   o.geometry.dispose();o.material.dispose();o.dispose?.();
  });
 }
});
