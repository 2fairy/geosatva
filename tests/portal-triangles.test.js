import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign,exampleDesign} from '../src/house-catalog.js';
import {projectExample} from '../src/space-use.js';
import {previewTriangle} from '../src/entry-cut.js';
import {buildFrame} from '../src/model.js';
import {ExteriorStage} from '../src/exterior-stage.js';
import {cladding} from '../src/exterior-materials.js';
import {loadSculta} from 'sculta-3d';
import {layer} from '../scripts/sculta-house.mjs';

function preview(t,design=catalogDesign('hd6')){
 const mat=new T.MeshStandardMaterial(),wood=Array(4).fill(mat);
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new T.Scene(),fills:cladding(),profileMaterial:mat,trim:mat,wood,activeWood:wood,seamWood:wood,
  controls:{getDistance:()=>10},ray:new T.Raycaster(),deckFinishes:{beam:mat,steel:mat,boards:mat},
  scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 t.after(()=>{stage.group?.traverse(o=>o.geometry?.dispose());mat.dispose()});
 stage.setAccessories(design.accessories);
 stage.setFilled(true);
 stage.show(buildFrame(design),1);
 stage.group.updateMatrixWorld(true);
 return stage;
}

test('TD7 preview and GLB use the same identifiable surfaces at the base of each rib',t=>{
 const stage=preview(t,exampleDesign(projectExample('24')));
 const view=new Set(),tri=new T.Triangle();
 for(const mesh of stage.candidates){
  if(!mesh.isMesh||!mesh.userData.edgeIds)continue;
  const {position,uv}=mesh.geometry.attributes;
  const ids=mesh.userData.edgeIds;
  assert.equal(uv.count,position.count);
  assert.equal(3*ids.length,position.count);
  for(let i=0;i<ids.length;i++){
   tri.a.fromBufferAttribute(position,i*3);
   tri.b.fromBufferAttribute(position,i*3+1);
   tri.c.fromBufferAttribute(position,i*3+2);
   assert.ok(previewTriangle(tri),'sliver on rib '+ids[i]);
   view.add(ids[i]);
  }
 }
 for(const r of stage.drawnFrame.rails.rails)if(r.solid.valid)assert.ok(view.has(r.index),'rib '+r.index);
});

test('HD6 fitted portal keeps its nominal faces and pick IDs without submicron rendering slivers',t=>{
 const stage=preview(t);
 const {members}=stage.drawnFrame.opening,ids=new Set();
 stage.portal.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const id=mesh.userData.frameIndex,member=members[-1-id];
  assert.equal(member.name,mesh.name);
  ids.add(id);
  if(member.portalSide!=null)return;
  const {position:p,uv,normal,jointEdges,jointBary}=mesh.geometry.attributes;
  for(const a of [uv,normal,jointEdges,jointBary])assert.equal(a.count,p.count);
  let visible=0,nominal=0;
  for(let i=0;i<p.count;i+=3){
   const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,i+j).applyMatrix4(mesh.matrixWorld));
   const area=new T.Triangle(a,b,c).getArea();
   const span=Math.max(a.distanceTo(b),a.distanceTo(c),b.distanceTo(c));
   assert.ok(2*area>span*1e-6,member.name+' #'+i/3+' (height '+2*area/span+' m)');
   visible+=area;
  }
  for(const f of member.surfaces)for(let i=2;i<f.length;i++)
   nominal+=new T.Triangle(...[f[0],f[i-1],f[i]].map(q=>new T.Vector3(...q))).getArea();
  assert.ok(visible>0&&Math.abs(visible-nominal)<1e-6,member.name);
 });
 assert.deepEqual(ids,new Set(members.map((_,i)=>-1-i)));
 stage.setFilled(false);
 stage.cam=new T.PerspectiveCamera(45,1,.00001,50);
 stage.scene.updateMatrixWorld(true);
 const post=members.findIndex(q=>q.name==='Стойка входа · правая');
 assert.ok(post>=0);
 assert.ok(members[post].surfaces.some(f=>{
  const face=new T.Triangle(...f.slice(0,3).map(q=>new T.Vector3(...q)));
  if(face.getArea()<1e-6)return false;
  const at=face.getMidpoint(new T.Vector3());
  stage.cam.position.copy(at).addScaledVector(face.getNormal(new T.Vector3()),.0003);
  stage.cam.lookAt(at);stage.cam.updateMatrixWorld();
  return stage.pick(0,0)?.edge===-1-post;
 }));
});

test('clipped HD6 seams submit exactly the triangles that survive Sculta OBJ welding',async t=>{
 const {profile}=preview(t);
 const p=profile.geometry.attributes.position,positions=p.array.slice(),cells=profile.userData.cells.slice();
 const data=layer(profile);
 const session=(await loadSculta()).createSession();
 t.after(()=>session.free());
 session.insertAsset('seams.obj',data.bytes);
 const {parts:{seams}}=session.eval('seams = load("seams.obj")',{strict:false});
 assert.equal(seams.tris,data.triangles);
 assert.equal(seams.degenerate_faces,0);
 assert.equal(data.welded,12);
 assert.equal(data.triangles+data.welded,p.count/3);
 assert.deepEqual(p.array,positions);
 assert.deepEqual(profile.userData.cells,cells);
});

test('only edges in one weld cell collapse, including near the sign change in OBJ space',()=>{
 const mesh=new T.Mesh(new T.BufferGeometry());
 const triangle=(a,b,z)=>[a,0,z,b,0,z,a,1,z];
 try{
  const acrossZero=triangle(-.0000049,.0000049,0);
  const edge=triangle(.000004,.000006,.1);
  const tie=triangle(0,-.000005,.2);
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([...acrossZero,...edge,...tie],3));
  const data=layer(mesh);
  assert.equal(data.welded,1);
  assert.equal(data.triangles,2);
  mesh.geometry.setDrawRange(0,3);
  assert.throws(()=>layer(mesh),/collapse at Sculta weld precision/);
 }finally{mesh.geometry.dispose();mesh.material.dispose()}
});

test('structural Sculta layers preserve fine clips at metre bounds after unit conversion',async t=>{
 const {profile}=preview(t),original=profile.geometry.attributes.position.array.slice();
 const cli=await import('../scripts/sculta-house.mjs');
 const session=(await loadSculta()).createSession();
 t.after(()=>session.free());
 for(const key of ['frame','seams']){
  const data=cli.houseLayer(key,profile);
  assert.equal(data.welded,0);
  assert.equal(data.triangles,original.length/9);
  session.insertAsset(key+'.obj',data.bytes);
  const cmd=key+' = load("'+key+'.obj")'+data.transform;
  const part=session.eval(cmd,{strict:false}).parts[key];
  assert.equal(part.tris,data.input);
  assert.equal(part.degenerate_faces,0);
  const bounds=new T.Box3().setFromObject(profile);
  const [x,y,z]=part.bbox_max;
  assert.ok(Math.abs(x-bounds.max.x)<1e-6&&Math.abs(z-bounds.max.y)<1e-6&&Math.abs(y+bounds.min.z)<1e-6);
 }
 assert.deepEqual(profile.geometry.attributes.position.array,original);
});
