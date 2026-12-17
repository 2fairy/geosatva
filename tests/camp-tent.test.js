import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Raycaster,Vector3,Texture} from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {projectExample} from '../src/space-use.js';
import {spaceStudy} from '../src/space-windows.js';
import {campUnits,paintCamp} from '../src/camp-units.js';
import {populate} from '../src/setting-scene.js';
import {deckPlan,deckGround} from '../src/deck.js';
import {settingPlan} from '../src/setting-plan.js';
import {envelope} from '../src/room-envelope.js';
import {canopyPlan} from '../src/space-canopy.js';

const plots=[{x:21,y:.47,z:-18,yaw:-.89},{x:-26,y:-.39,z:-17,yaw:.61}];
function example(number){
 const {id,settings}=projectExample(number),model=buildFrame(catalogDesign(id));
 const study=spaceStudy(model,settings);
 return {model,study,canopy:study.canopy,plans:deckPlan(model,1.25)};
}
const canvas=example('9');
for(const cover of ['canvas','film'])test(cover+' camp follows the full cut, closed flap and grade of the project',()=>{
 const {model,study,canopy:c,plans}=cover==='canvas'?canvas:example('10');
 assert.equal(c.cover,cover);
 const group=campUnits({...model,plans,canopy:c,shell:study.shell},plots,'silver',true);
 assert.deepEqual(group.children.map(m=>m.name),['campTent','campSeams']);
 const [skin,seams]=group.children;
 assert.match(seams.geometry.name,/Sculta/);
 assert.equal(skin.material.transparent,cover==='film');
 assert.equal(skin.material.metalness,0);
 assert.ok(skin.material.emissive.getHex()>0);
 const tint=skin.material.color.getHex();
 paintCamp(group,'gold');
 assert.equal(skin.material.color.getHex(),tint);
 const placement=new Matrix4();
 for(const mesh of group.children){
  assert.ok(mesh.isInstancedMesh);
  assert.equal(mesh.count,plots.length);
  for(const name of ['position','normal','color'])assert.ok(mesh.geometry.attributes[name].array.every(Number.isFinite));
  const normal=mesh.geometry.attributes.normal;
  for(let i=0;i<normal.count;i++)assert.ok(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.8);
  assert.ok(mesh.geometry.attributes.color.array.every(v=>v>=0&&v<=1));
  mesh.getMatrixAt(1,placement);
  assert.ok(Math.abs(placement.elements[13]-plots[1].y)<1e-6);
 }
 const p=skin.geometry.attributes.position,keys=new Set();
 const key=v=>v.map(Math.fround).join('/');
 for(let i=0;i<p.count;i++)keys.add(key([p.getX(i),p.getY(i),p.getZ(i)]));
 for(const {p:poly} of c.panels.concat(c.door))for(const point of poly)assert.ok(keys.has(key(point)));
 skin.geometry.computeBoundingBox();
 assert.ok(Math.abs(skin.geometry.boundingBox.min.y)<1e-6);
 // c.peak measures usable headroom, the real membrane runs outside it.
 const roof=Math.max(...c.panels.flatMap(f=>f.p.map(q=>q[1])));
 assert.equal(skin.geometry.boundingBox.max.y,Math.fround(roof));
 const triangles=(skin.geometry.index.count+seams.geometry.attributes.position.count)/3;
 assert.ok(triangles<c.bars.length*5,'distant silhouette remains inexpensive');
 const ray=new Raycaster(new Vector3((c.lo+c.hi)/2,1,6).applyMatrix4(placement),
  new Vector3(0,0,-1).transformDirection(placement),0,5);
 assert.equal(ray.intersectObject(skin)[0]?.instanceId,1);
});

test('a rotated entrance keeps the world basis on each landscaped plot',()=>{
 const {model,plans,study}=canvas,site=settingPlan('camp',model,plans);
 const shell=envelope(model,.49);
 const canopy=canopyPlan(model,{...study,shell});
 const {children:[skin]}=campUnits({canopy,shell},site.placements);
 const matrix=new Matrix4(),point=new Vector3();
 assert.ok(site.placements.length>1);
 for(const [i,plot] of site.placements.entries()){
  skin.getMatrixAt(i,matrix);
  assert.ok(site.blocked(plot.cx,plot.cz));
  const {x,y,z,yaw}=plot,c=Math.cos(yaw),s=Math.sin(yaw);
  for(const [a,h,b] of canopy.corners){
   const [u,v]=shell.world(a,b);
   point.set(a,h,b).applyMatrix4(matrix);
   assert.ok(Math.hypot(point.x-x-c*u-s*v,point.z-z-c*v+s*u)<1e-5);
   if(h===0)assert.ok(Math.abs(site.ground(point.x,point.z,10)-point.y)<1e-5);
   else assert.ok(Math.abs(point.y-y-h)<1e-5);
  }
 }
});

test('a change of cover replaces just the camp batch, preserving the environment and restoring panels',()=>{
 const {model,plans,study,canopy}=canvas,cover=new Group(),env=new Texture();
 const setting=settingPlan('camp',model,plans);
 setting.picnic=null;setting.lamps=[];
 const stage={model,plans,finish:'silver',glassCells:new Set(),generatedHome:{study,canopy}};
 populate(cover,setting,stage,false);
 const find=name=>cover.getObjectByName(name);
 const canvasSkin=find('campTent'),other=cover.children[1];
 assert.ok(canvasSkin);
 setting.reflect(env);
 assert.equal(canvasSkin.material.envMap,env);
 assert.equal(canvasSkin.material.emissive.getHex(),0);
 let disposed=0;
 for(const o of [canvasSkin,canvasSkin.geometry,canvasSkin.material])o.addEventListener('dispose',()=>disposed++);
 stage.generatedHome={study,canopy};
 stage.glassCells=new Set();
 setting.paint('gold');
 assert.equal(find('campTent'),canvasSkin);
 assert.equal(disposed,0);
 stage.generatedHome.canopy={...canopy,cover:'film'};
 setting.paint('gold');
 assert.equal(disposed,3);
 assert.equal(find('campTent').material.envMap,env);
 assert.equal(find('campTent').material.transparent,true);
 stage.referenceRoom={};
 setting.paint('gold');
 assert.equal(find('campTent'),undefined);
 assert.equal(find('campShell').material.color.getHex(),0xe2c585);
 const pose=new Matrix4();find('campDeck').getMatrixAt(0,pose);
 assert.ok(Math.abs(pose.elements[13]-setting.placements[0].y+deckGround)<1e-6);
 stage.referenceRoom=null;
 setting.paint('grey');
 assert.ok(find('campTent')&&!find('campDeck'));
 stage.generatedHome=null;
 setting.paint('silver');
 assert.ok(find('campDeck')&&!find('campSeams'));
 assert.equal(find('campShell').material.envMap,env);
 assert.ok(cover.children.includes(other));
 assert.equal(cover.children.filter(g=>g.name==='Кемпинг').length,1);
});
