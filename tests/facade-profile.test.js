import test from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,Scene,PerspectiveCamera,Raycaster,BackSide} from 'three';
import {cladding} from '../src/exterior-materials.js';
import {ExteriorStage} from '../src/exterior-stage.js';
import {facadeProfile} from '../src/facade-profile.js';

const pane={id:1,faceKey:'pane',p:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],n:[0,0,1]};
test('the facade profile follows the perimeter without fan diagonals',()=>{
 const material=new MeshStandardMaterial();
 for(const glass of [false,true]){
  const mesh=facadeProfile([pane],new Set(glass?['pane']:[]),material);
  const a=mesh.geometry.attributes.position;
  assert.equal(a.count,4*6*(glass?6:2));
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i);
   assert.ok(Math.max(Math.min(x,1-x),Math.min(y,1-y))<=(glass?.053:.01));
  }
 }
});
test('glazing rebuilds the combined profile, keeps pick IDs and passes sunlight',()=>{
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new Scene(),fills:cladding(),profileMaterial:new MeshStandardMaterial(),
  scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 stage.setFilled(true);
 stage.show({parts:[],rails:{rails:[]},faces:[pane]},1,false,false,new Set());
 const profile=stage.profile;
 assert.ok(profile.visible && stage.panels[0].castShadow);
 assert.equal(stage.fills[0].roughnessMap,stage.fills[1].roughnessMap);
 assert.ok(stage.fills[0].roughnessMap.generateMipmaps);
 stage.r.shadowMap.needsUpdate=false;
 stage.setGlazing(new Set(['pane']));
 assert.equal(profile.parent,null);
 assert.equal(stage.candidates.length,1);
 assert.deepEqual(stage.panels[0].userData.cells,Array(12).fill('pane'));
 const glass=stage.panels[0].geometry;
 glass.computeBoundingBox();
 assert.ok(Math.abs(glass.boundingBox.max.z+.032)<1e-6);
 assert.ok(Math.abs(glass.boundingBox.min.z+.056)<1e-6);
 assert.ok(Math.abs(glass.boundingBox.min.x-.052)<1e-6);
 assert.equal(glass.attributes.normal.getZ(0),1);
 assert.equal(glass.attributes.normal.getZ(3),-1);
 stage.controls={getDistance:()=>1};
 stage.cam=new PerspectiveCamera(50,1,.01,10);
 stage.ray=new Raycaster();
 for(const [x,z] of [[.5,1],[.5,-1],[.022,1]]){
  stage.cam.position.set(x,.5,z);stage.cam.lookAt(x,.5,0);stage.cam.updateMatrixWorld();
  assert.equal(stage.pick(0,0)?.cell,'pane');
 }
 assert.equal(stage.panels[0].castShadow,false);
 assert.equal(stage.r.shadowMap.needsUpdate,true);
 assert.equal(stage.panels[0].material.depthWrite,false);
 stage.setFilled(false);
 assert.equal(stage.profile.visible,false);
 stage.setFilled(true);
 assert.equal(stage.profile.visible,true);
 assert.equal(stage.panels[0].castShadow,false);
});

test('reserved entry cells use the ordinary solid seam even with saved glazing',()=>{
 const material=new MeshStandardMaterial(),keys=new Set(['pane']);
 const solid=facadeProfile([pane],new Set(),material);
 const entry=facadeProfile([pane],keys,material,keys);
 for(const key of ['position','color'])assert.deepEqual(entry.geometry.attributes[key].array,solid.geometry.attributes[key].array);
});

import {buildFrame} from '../src/model.js';
import {makeDesign} from '../src/gallery.js';
import {buildEntry} from '../src/entry-preview.js';
import {deckPlan} from '../src/deck.js';
import {Vector3} from 'three';
test('vaulted entry and five canopy panels use the facade finish, borders and texture scale',()=>{
 const c=makeDesign('vaulted'),m=buildFrame(c);
 const skin=cladding()[1],profile=new MeshStandardMaterial({vertexColors:true});
 const entry=buildEntry(deckPlan(m),c.accessories,{skin,profile},m.faces,m);
 const [door,roof]=entry.userData.shellMeshes;
 for(const mesh of [door,roof]){
  assert.equal(mesh.material,skin);
  assert.equal(mesh.children.length,1);
  assert.equal(mesh.children[0].material,profile);
  const {position,uv}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i+=3)for(let k=1;k<=2;k++){
   const length=new Vector3().fromBufferAttribute(position,i).distanceTo(new Vector3().fromBufferAttribute(position,i+k));
   assert.ok(Math.abs(Math.hypot(uv.getX(i)-uv.getX(i+k),uv.getY(i)-uv.getY(i+k))-1.6*length)<1e-5);
  }
 }
 assert.equal(roof.children[0].geometry.attributes.position.count,5*3*2*6);
});

test('ZD8 lapped glazing closes against the jamb and neighbouring diamonds from both sides',async()=>{
 const {volumeDesign}=await import('../src/volume-series.js');
 const m=buildFrame(volumeDesign('zome',8));
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  model:m,group:new Scene(),panels:[],candidates:[],filled:true,fills:cladding(),
  profileMaterial:new MeshStandardMaterial(),innerTrim:new MeshStandardMaterial({side:BackSide}),
  entryPreview:buildEntry(deckPlan(m),{entry:'door',position:0,canopy:true},{},m.faces,m)
 });
 stage.buildPanels(null);
 const windows=m.faces.filter(f=>stage.glassCells.has(f.faceKey)&&f.kind==='diamond');
 assert.ok(windows.length>0);
 const ray=new Raycaster(),v=a=>new Vector3(...a);
 ray.far=.8;
 for(const f of windows)for(let i=0;i<4;i++){
  const a=v(f.p[i]),b=v(f.p[(i+1)%4]),normal=v(f.n);
  const inward=normal.clone().cross(b.clone().sub(a)).normalize();
  for(const slope of [-1.4,-.5,.5,1.4])for(const side of [-1,1]){
   const point=a.clone().lerp(b,.5).addScaledVector(inward,.003);
   const dir=normal.clone().multiplyScalar(side).addScaledVector(inward,slope).normalize();
   ray.set(point.clone().addScaledVector(dir,.4),dir.negate());
   assert.ok(ray.intersectObjects(stage.group.children,true).length,f.faceKey+' edge '+i+' slope '+slope+' side '+side);
  }
 }
});

test('inner panel and window share the 103 mm seat with no projecting frame',()=>{
 const wall={...pane,faceKey:'wall',p:pane.p.map(([x,y,z])=>[x+1,y,z])};
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  model:{faces:[pane,wall]},group:new Scene(),panels:[],candidates:[],filled:true,fills:cladding(),
  profileMaterial:new MeshStandardMaterial(),innerTrim:new MeshStandardMaterial({side:BackSide})
 });
 stage.buildPanels(new Set(['pane']));
 const [trim,lining]=stage.interior.children;
 assert.ok(lining);
 for(const p of lining.geometry.attributes.position.array.filter((_,i)=>i%3===2))assert.ok(Math.abs(p+.103)<1e-6);
 const points=trim.geometry.attributes.position;
 for(let i=0;i<30*4;i++)assert.ok(points.getZ(i)>=-.103001);
 assert.ok(Math.abs(points.getZ(0)+.103)<1e-6);
});
