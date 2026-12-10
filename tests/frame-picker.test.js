import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ExteriorStage} from '../src/exterior-stage.js';
import {cladding} from '../src/exterior-materials.js';
import {makeDesign} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {boardViews} from '../src/board-drawing.js';
import {frameAudit} from '../src/frame-audit.js';

for(const system of ['hexa','tria','zome'])test('pick finished frame and sill · '+system,()=>{
 const c=makeDesign('family68',system),model=buildFrame(c);
 const mat=new T.MeshStandardMaterial(),wood=[mat,mat,mat,mat];
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new T.Scene(),fills:cladding(),profileMaterial:mat,trim:mat,wood,activeWood:wood,seamWood:wood,
  controls:{getDistance:()=>10},chosen:mat,postWood:mat,ray:new T.Raycaster(),deckFinishes:{beam:mat,steel:mat,boards:mat},
  scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 stage.setAccessories(c.accessories);stage.show(model,1);
 stage.cam=new T.PerspectiveCamera(45,1,.00001,50);
 stage.scene.updateMatrixWorld(true);
 const audit=frameAudit(stage.drawnFrame);
 assert.equal(audit.bad,0,JSON.stringify(audit.rows.filter(r=>r.issues.length)));
 const available=new Set(stage.candidates.flatMap(o=>o.userData.edgeIds??[]));
 stage.portal.traverse(o=>{if(o.isMesh)available.add(o.userData.frameIndex)});
 assert.deepEqual(available,new Set(stage.members.keys()));
 for(const r of stage.members.values()){
  const board=boardViews(r)[0];
  assert.ok(board.faces.length&&board.volume>0&&board.length>0);
  assert.ok(board.faces.flatMap(f=>f.p).flat().every(Number.isFinite));
  // Look directly at an exposed face, independent of gallery camera and occlusion.
  const picked=r.solid.surfaces.some(f=>{
   const tri=new T.Triangle(...f.slice(0,3).map(p=>new T.Vector3(...p)));
   if(tri.getArea()<1e-10)return false;
   const at=tri.getMidpoint(new T.Vector3()),n=tri.getNormal(new T.Vector3());
   stage.cam.position.copy(at).addScaledVector(n,.0003);stage.cam.lookAt(at);stage.cam.updateMatrixWorld();
   return stage.pick(0,0)?.edge===r.index;
  });
  assert.ok(picked,(r.name??r.signature)+' '+r.index);
 }
 const sill=[...stage.members.values()].find(r=>r.name?.startsWith('Подоконник'));
 stage.selectRail(sill.index);
 assert.ok(stage.highlight.geometry.attributes.position.count>0);
 stage.setAccessories({entry:'none',deck:0});
 assert.equal(stage.highlight,null);
 assert.equal(stage.members.size,model.rails.rails.length);
});
