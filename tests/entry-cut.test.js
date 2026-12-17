import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {aperture,cutMesh,locateEntry,perimeter,reveals} from '../src/entry-cut.js';
import {entryAnchor,buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {normalizeAccessories} from '../src/accessory-state.js';

test('a vertical entrance follows all three real shells, including corners',()=>{
 for(const system of ['hexa','tria','zome']){
  const model=buildFrame({...makeDesign('satva'),system}),plans=deckPlan(model);
  const path=perimeter(plans[0]);
  for(let position=0;position<100;position+=5){
   const anchor=entryAnchor(plans,{entry:'door',position});
   assert.ok(anchor.point.distanceTo(path.point(path.length*position/100))<1e-6);
   const p=locateEntry(plans,anchor.point).position;
   assert.ok(Math.min(Math.abs(p-position),100-Math.abs(p-position))<1e-5);
   for(const facet of [false,true])assert.ok(reveals(model.faces,aperture(anchor,facet)),system+' '+position);
  }
  const short=model.faces.map(f=>({...f,p:f.p.map(([x,y,z])=>[x,y*.3,z])}));
  assert.equal(buildEntry(plans,{entry:'door',position:0},{},short),null);
 }
});

test('the opening removes the near wall only and restoring it preserves pick IDs',()=>{
 const cut=aperture({point:new T.Vector2(),axis:new T.Vector2(0,1)},false);
 const geo=new T.PlaneGeometry(4,4).toNonIndexed().translate(0,2,0);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
 mesh.userData.cells=['a','b'];
 const hit=x=>new T.Raycaster(new T.Vector3(x,1,1),new T.Vector3(0,0,-1)).intersectObject(mesh).length;
 assert.ok(hit(0));
 cutMesh(mesh,cut);
 assert.equal(hit(0),0);
 assert.ok(hit(.54));
 assert.equal(mesh.userData.cells.length,mesh.geometry.attributes.position.count/3);
 cutMesh(mesh,null);
 assert.equal(mesh.geometry,geo);
 assert.deepEqual(mesh.userData.cells,['a','b']);
 assert.ok(hit(0));
 geo.translate(0,0,-4);
 cutMesh(mesh,cut);
 assert.equal(mesh.geometry,geo);
});

test('door, aperture, placement and vestibule persist independently',()=>{
 const settings=normalizeAccessories({opening:'facet',leaf:'round',position:33.27,vestibule:true});
 assert.equal(settings.position,33.3);
 assert.deepEqual(normalizeAccessories(JSON.parse(JSON.stringify(settings))),settings);
 const other=normalizeAccessories({...settings,leaf:'open',vestibule:false});
 assert.equal(other.opening,'facet');
 assert.equal(other.leaf,'open');
 assert.equal(other.position,settings.position);
});

test('the portal reserves whole panels and follows the shell in both views',async()=>{
 const {ExteriorStage}=await import('../src/exterior-stage.js');
 const {cladding}=await import('../src/exterior-materials.js');
 const mat=new T.MeshStandardMaterial(),wood=[mat,mat,mat,mat];
 for(const system of ['hexa','tria','zome']){
  const model=buildFrame({...makeDesign('satva'),system});
  const all=new Set(model.faces.map(f=>f.faceKey));
  const stage=Object.assign(Object.create(ExteriorStage.prototype),{
   scene:new T.Scene(),fills:cladding(),profileMaterial:mat,trim:mat,wood,activeWood:wood,seamWood:wood,
   deckFinishes:{beam:mat,steel:mat,boards:mat},scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
  });
  stage.setFilled(false);
  stage.show(model,1,false,false,all);
  const rails=stage.candidates.filter(o=>o.userData.edgeIds);
  stage.setAccessories({entry:'door',position:0,opening:'facet'});
  assert.ok(stage.entryRails.size&&stage.portal?.visible,system);
  const strips=stage.portal.children.filter(o=>o.userData.strip);
  assert.ok(strips.length>=5);
  assert.ok(strips.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)));
  assert.equal(new Set(strips.map(o=>o.userData.frameIndex)).size,strips.length);
  assert.ok(rails.length&&rails.every(o=>!o.parent));
  assert.ok(stage.drawnFrame.opening.changed.length);
  const blocked=stage.entryCells;
  assert.ok(blocked.size>1);
  stage.setFilled(true);
  assert.ok(stage.candidates.filter(o=>o.userData.owners).every(o=>!o.visible));
  assert.ok(stage.interior.visible);
  stage.controls={getDistance:()=>10};
  stage.cam=new T.PerspectiveCamera(45,1,.01,100);
  const door=stage.entryPreview,normal=new T.Vector3(0,0,1).applyQuaternion(door.quaternion);
  const target=door.position.clone().add(new T.Vector3(0,1,0));
  stage.cam.position.copy(target).addScaledVector(normal,8);stage.cam.lookAt(target);
  stage.cam.updateMatrixWorld();
  stage.ray=new T.Raycaster();
  stage.scene.updateMatrixWorld(true);
  assert.equal(stage.pick(0,0),undefined,'door shields rear glazing');
  for(const key of blocked)assert.ok(!stage.glassCells.has(key));
  assert.equal(stage.glassCells.size+blocked.size,all.size);
  assert.ok(stage.panels.filter(o=>o.material.transparent).every(o=>!o.userData.uncut));
  stage.setGlazing(new Set(stage.requestedGlassCells));
  stage.setAccessories({entry:'door',position:50,opening:'rect'});
  for(const key of blocked)assert.ok(stage.glassCells.has(key));
  stage.setFilled(false);
  assert.ok(stage.candidates.filter(o=>o.userData.owners).every(o=>o.visible));
  assert.ok(!stage.interior.visible);
  stage.setAccessories({entry:'none'});
  assert.ok(!stage.portal);
  assert.deepEqual(stage.glassCells,all);
  assert.equal(stage.drawnFrame,model);
  assert.equal(stage.candidates.filter(o=>o.userData.edgeIds).length,rails.length);
 }
});

test('folded canopy follows the facade, reserves solid anchors and clears the door',()=>{
 const material=new T.MeshStandardMaterial(),materials={beam:material,lining:material,trim:material,steel:material,glass:material,boards:material};
 for(const system of ['hexa','tria','zome']){
  const model=buildFrame({...makeDesign('satva'),system}),plans=deckPlan(model);
  for(const opening of ['rect','facet'])for(let position=0;position<100;position+=5){
   const options={entry:'door',position,opening,canopy:true,vestibule:position===25};
   const entry=buildEntry(plans,options,materials,model.faces,{system});
   assert.ok(entry?.userData.canopyFits,system+' '+opening+' '+position);
   const {portal,seat,cut,entryCells}=entry.userData;
   const roof=entry.children.at(-1),p=roof.geometry.attributes.position;
   assert.ok(portal.children.some(o=>o.children.length>=8));
   assert.ok(p.array.every(Number.isFinite));
   assert.ok(entryCells.size>1);
   const tip=new T.Vector3().fromBufferAttribute(p,1);
   assert.ok(tip.z>=seat+.33&&tip.y>cut.top);
   if(options.vestibule){
    assert.ok(seat<.7&&tip.z-seat<.5);
    assert.ok(Math.abs(tip.x)>.7);
   }
   assert.ok(p.count>36);
  }
 }
});

test('one planar portal has two jambs and one header, regardless of fan origin',async()=>{
 const {portalGeometry}=await import('../src/entry-cut.js');
 const {solidMeasure}=await import('../src/timber.js');
 const anchor={point:new T.Vector2(),axis:new T.Vector2(0,1)};
 const p=[[-2,0,0],[2,0,0],[2,3,0],[-2,3,0]];
 for(const facet of [false,true])for(let i=0;i<4;i++){
  p.push(p.shift());
  const inner=aperture(anchor,facet,0,{}),outer=aperture(anchor,facet,.095,{});
  const band=portalGeometry([{p,faceKey:'wall'}],inner,outer,.045);
  const strips=band.frame().children.map(o=>o.userData.strip);
  assert.deepEqual(strips.map(q=>q.side),facet?[0,1,3,4,5]:[0,1,3]);
  const area=cut=>2*cut.half*cut.top-cut.bevel**2;
  const volume=strips.flatMap(q=>q.pieces).reduce((v,p)=>v+solidMeasure(p).volume,0);
  assert.ok(Math.abs(volume-(area(outer)-area(inner))*.045)<1e-10);
 }
});
test('clipped HD6 facade retains panel IDs and UVs without zero-width fan triangles',()=>{
 const c=makeDesign('hd6','hexa'),model=buildFrame(c);
 const e=buildEntry(deckPlan(model),c.accessories,{},model.faces,model);
 const g=new T.BufferGeometry(),positions=[],ids=[];
 for(const face of model.faces)for(let i=2;i<face.p.length;i++){
  positions.push(...face.p[0],...face.p[i-1],...face.p[i]);ids.push(face.faceKey);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(positions.filter((x,i)=>i%3!==1),2));
 const obj=new T.Mesh(g);
 obj.userData.cells=ids;
 cutMesh(obj,e.userData.cut);
 const {position:p,uv}=obj.geometry.attributes;
 assert.equal(obj.userData.cells.length,p.count/3);assert.equal(uv.count,p.count);
 const pts=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
 const tri=new T.Triangle(...pts),bad=[];
 for(let i=0;i<p.count;i+=3){
  pts.forEach((v,j)=>v.fromBufferAttribute(p,i+j));
  if(tri.getArea()*2<=1e-6*Math.max(...pts.map((v,k)=>v.distanceTo(pts.at(k-1)))))bad.push(obj.userData.cells[i/3]);
 }
 assert.deepEqual(bad,[]);
 cutMesh(obj,null);
 assert.equal(obj.geometry,g);assert.deepEqual(obj.userData.cells,ids);
});
