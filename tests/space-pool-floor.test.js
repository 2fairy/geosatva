import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {poolGeometry} from '../src/space-pool-plan.js';
import {studyFloor} from '../src/space-shell.js';
import {pavilion} from '../src/space-pavilion.js';
import {area} from '../src/space-contours.js';
import {poolModule} from '../src/space-pool.js';
import {projectExample} from '../src/space-use.js';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan,deckGround} from '../src/deck.js';
import {constructionBase,baseMeshes} from '../src/construction-base.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildEntry} from '../src/entry-preview.js';
import {spaceEntry} from '../src/space-plan.js';
import {spaceStudy} from '../src/space-windows.js';
import {clearingGeometry} from '../src/clearing.js';
import {surfaceHeight} from '../src/terrain.js';

const finish={finish(){},locate(){},attachFloor(){},detachFloor(){}};
const down=new T.Vector3(0,-1,0);
function hits(o,x,z){
 o.updateWorldMatrix(true,true);
 return new T.Raycaster(new T.Vector3(x,1.9,z),down).intersectObject(o,true);
}
function release(root){
 root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
function checkPlane(mesh,pool){
 const {index,attributes:{position:p,normal,uv}}=mesh.geometry;
 const t=new T.Triangle();
 let surface=0;
 for(let i=0;i<(index?.count??p.count);i+=3){
  for(const [j,v] of [t.a,t.b,t.c].entries()){
   const k=index?index.getX(i+j):i+j;
   v.fromBufferAttribute(p,k);
   assert.ok(Math.abs(uv.getX(k)-(.5+v.x/16))<1e-6&&Math.abs(uv.getY(k)-(.5-v.z/16))<1e-6);
   assert.ok(normal.getY(k)>.999);
  }
  assert.ok(t.getArea()>0&&t.getNormal(new T.Vector3()).y>.999);
  surface+=t.getArea();
 }
 assert.ok(Math.abs(surface+area(pool.outer)*(1-.008/pool.across)**2-256)<1e-5);
}
function study(sunken=true){
 const pool={...poolGeometry(.36,-.68,1.98),sunken};
 const floor=[[-4,-4],[4,-4],[4,4],[-4,4]];
 const u=Math.cos(.43),v=Math.sin(.43);
 const shell={floor,world:(x,z)=>[x*u+z*v+.8,z*u-x*v-.35]};
 return {best:{pool},shell,entry:[0,3.8],bands:{profile:{peak:4}}};
}

test('cutaway floor follows all six edges under the coping and stays solid under a raised tub',()=>{
 for(const sunken of [true,false]){
  const plan=study(sunken),pool=plan.best.pool;
  const mesh=studyFloor(plan,finish),p=mesh.geometry.attributes.position;
  let top=0;
  const tri=new T.Triangle();
  for(let i=0;i<p.count;i+=3){
   tri.a.fromBufferAttribute(p,i);tri.b.fromBufferAttribute(p,i+1);tri.c.fromBufferAttribute(p,i+2);
   if(tri.getNormal(new T.Vector3()).y>.999)top+=tri.getArea();
  }
  const expected=area(plan.shell.floor)-(sunken?area(pool.outer)*(1-.004/(pool.across/2))**2:0);
  assert.ok(Math.abs(top-expected)<1e-5,top+' vs '+expected);
  assert.equal(!hits(mesh,...pool.center).length,sunken);
  for(let i=0;i<6;i++){
   const m=pool.outer[i].map((x,k)=>(x+pool.outer.at(i-1)[k])/2);
   const at=distance=>m.map((x,k)=>x+distance*(x-pool.center[k])/(pool.across/2));
   assert.ok(hits(mesh,...at(.003)).length);
   assert.equal(!hits(mesh,...at(-.007)).length,sunken);
   if(sunken){
    const [x,z]=pool.center;
    const ray=new T.Raycaster(new T.Vector3(x,-.045,z),new T.Vector3(m[0]-x,0,m[1]-z).normalize());
    const edge=ray.intersectObject(mesh)[0];
    assert.ok(edge&&Math.abs(edge.distance-(pool.across/2-.004))<1e-5,'inner reveal '+i);
   }
  }
  release(mesh);
 }
});

test('mounted room opens the rotated deck and late terrain, then restores the exact source meshes',()=>{
 const plan=study(),pool=plan.best.pool,at=plan.shell.world(...pool.center);
 const scene=new T.Scene(),group=new T.Group(),deck=new T.Group();
 const stage={scene,group,deck,filled:true,r:{shadowMap:{}}};
 const face=new T.PlaneGeometry(16,16).rotateX(-Math.PI/2).toNonIndexed();
 const board=new T.Mesh(face,new T.MeshStandardMaterial());
 board.name='interiorFloor';deck.add(board);group.add(deck);scene.add(group);
 group.position.set(.32,0,.8);group.rotation.y=-.37;
 const room=pavilion(stage,plan,{},{assembly:{root:new T.Group()},shared:{finish}});
 room.display();
 assert.equal(hits(deck,...at).length,0);
 checkPlane(board,pool);
 const cut=board.geometry,material=board.material;
 const field=new T.PlaneGeometry(16,16,32,32).rotateX(-Math.PI/2);
 const ground=new T.Mesh(field,material);
 ground.position.y=-.89;scene.add(ground);
 stage.clearing={ground};
 room.display();
 assert.equal(board.geometry,cut);
 assert.equal(hits(ground,...at).length,0);
 assert.ok(hits(ground,4,0).length);
 checkPlane(ground,pool);
 const hole=ground.geometry;
 let retired=0;
 for(const g of [cut,hole])g.addEventListener('dispose',()=>retired++);
 room.display();
 assert.equal(ground.geometry,hole);
 stage.referenceRoom=true;
 room.display();
 assert.equal(board.geometry,face);
 assert.equal(ground.geometry,field);
 assert.equal(retired,2);
 stage.referenceRoom=false;
 room.display();
 assert.equal(hits(ground,...at).length,0);
 assert.equal(hits(deck,...at).length,0);
 room.dispose();
 assert.equal(board.geometry,face);
 assert.equal(board.material,material);
 assert.equal(ground.geometry,field);
 assert.ok(hits(deck,...at).length&&hits(ground,...at).length);
 release(scene);
});

test('changing site or leaving the pool restores KASANE growth and the current grade without a new scatter',()=>{
 const stage={scene:new T.Scene(),filled:true,r:{shadowMap:{}}},plan=study();
 const room=pavilion(stage,plan,{},{assembly:{root:new T.Group()},shared:{finish}});
 room.display();
 const field=new T.PlaneGeometry(12,12,16,16).rotateX(-Math.PI/2);
 const ground=new T.Mesh(field,new T.MeshStandardMaterial());
 const grass=new T.InstancedMesh(new T.PlaneGeometry(.27,.2),new T.MeshStandardMaterial(),15);
 grass.name='Kasane grass';
 const original=grass.material,lod=new T.InstancedMesh(grass.geometry,original,15);
 grass.add(lod);
 stage.scene.add(ground,grass);
 stage.clearing={ground};
 room.poolFloor.soil(ground);
 const mat=grass.material;
 assert.notEqual(mat,original);
 assert.equal(lod.material,mat);
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader};
 grass.material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/instanceMatrix\[3\]/);
 const [x,z]=plan.shell.world(...plan.best.pool.center);
 assert.ok(shader.uniforms.poolOrigin.value.distanceTo(new T.Vector2(x,z))<1e-6);
 assert.ok(Math.abs(shader.uniforms.poolEdge.value.z-plan.best.pool.across/2+.004)<1e-6);
 const version=mat.version;
 room.display();
 assert.equal(grass.material,mat);
 assert.equal(mat.version,version);
 assert.equal(grass.instanceMatrix.version,0);
 room.poolFloor.soil(null);
 assert.equal(ground.geometry,field);
 assert.equal(grass.material,original);
 assert.equal(lod.material,original);
 field.translate(0,-.077,0);
 room.poolFloor.soil(ground);
 assert.ok(Math.abs(surfaceHeight(ground.geometry)(3.5,2)+.077)<1e-6);
 const second=new T.Mesh(field.clone(),new T.MeshStandardMaterial());
 stage.scene.add(second);
 stage.clearing={ground:second};
 room.display();
 assert.equal(ground.geometry,field);
 assert.equal(hits(second,x,z).length,0);
 room.dispose();
 assert.ok(hits(second,x,z).length);
 release(stage.scene);
});

test('a changing time of day retires each borrowed source once, even before the next refresh',()=>{
 const stage={scene:new T.Scene(),filled:true,r:{shadowMap:{}}},plan=study();
 const room=pavilion(stage,plan,{},{assembly:{root:new T.Group()},shared:{finish}});
 const ground=new T.Mesh(new T.PlaneGeometry(12,12,16,16).rotateX(-Math.PI/2),new T.MeshStandardMaterial());
 stage.scene.add(ground);
 stage.clearing={ground,refresh(){}};
 const source=ground.geometry;
 let count=0;
 source.addEventListener('dispose',()=>count++);
 room.display();
 assert.equal(ground.geometry,source);
 room.poolFloor.soil(ground);
 assert.notEqual(ground.geometry,source);
 release(ground);
 ground.removeFromParent();
 stage.clearing=null;
 room.dispose();
 assert.equal(count,1);
});

test('HD8 examples 22 and 23 expose Sculta steps, benches and bottom through the full floor build-up',()=>{
 const cfg=catalogDesign('hd8'),model=buildFrame(cfg),opt=normalizeAccessories(cfg.accessories);
 const plans=deckPlan(model,opt.deck),door=buildEntry(plans,opt,{},model.faces,model);
 const entry=spaceEntry({entryPreview:door,glassCells:new Set()});
 const material=new T.MeshBasicMaterial({side:T.DoubleSide});
 const deck=baseMeshes(constructionBase(model,opt,plans,door.userData),{beam:material});
 const scene=new T.Scene(),ground=new T.Mesh(clearingGeometry(),material);
 ground.position.y=deckGround;scene.add(deck,ground);
 const stage={scene,deck,filled:true,clearing:{ground},r:{shadowMap:{}}};
 const originals=deck.children.map(o=>o.geometry),soil=ground.geometry;
 const cast=new T.Raycaster(new T.Vector3(),down);
 for(const number of ['22','23']){
  const {settings}=projectExample(number),plan=spaceStudy(model,settings,entry);
  const pool=plan.best.pool,q=plan.best.items.find(item=>item.pool);
  assert.ok(pool.sunken&&q);
  const root=poolModule({...q,style:settings.style}),study=studyFloor(plan,finish);
  root.position.set(q.x,0,q.z);root.rotation.y=q.yaw;
  assert.ok(hits(deck,...plan.shell.world(...pool.center)).length);
  const room=pavilion(stage,plan,{},{assembly:{root},shared:{finish}});
  try{
   room.display();scene.updateMatrixWorld(true);
   const water=root.getObjectByName('Ватерлиния');
   for(const {x,z,top} of [{x:pool.center[0],z:pool.center[1],top:pool.base},
      ...pool.parts.inside,...pool.parts.benches]){
    const [u,v]=plan.shell.world(x,z);
    cast.ray.origin.set(u,1.9,v);
    assert.equal(hits(study,x,z).length,0);
    const intersections=cast.intersectObjects([deck,ground,root],true);
    assert.equal(intersections[0]?.object,water);
    assert.ok(Math.abs(intersections[0].point.y-pool.waterY)<1e-5);
    assert.ok(Math.abs(intersections.find(h=>h.object!==water).point.y-top)<1e-5);
    assert.ok(!intersections.some(h=>h.object===ground||h.object.parent===deck));
   }
  }finally{room.dispose();release(root);release(study)}
  assert.equal(ground.geometry,soil);
  for(const [i,o] of deck.children.entries())assert.equal(o.geometry,originals[i]);
 }
 release(scene);
 for(const obj of [door,door.userData.portal])obj?.traverse(o=>o.geometry?.dispose());
});
