import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {splitPair} from '../src/space-pair.js';
import {envelope,section} from '../src/room-envelope.js';
import {pointInside} from '../src/space-contours.js';
import {plywood} from '../src/space-wardrobe-back.js';
import {spaceBands,overlaps} from '../src/space-zones.js';
import {annexPlan} from '../src/space-annex.js';
import {spaceAnnex} from '../src/space-annex-model.js';

function setup(name){
 const room=splitPair(buildFrame(catalogDesign(name))).rooms[1];
 const {portal}=room,shell=envelope(room.model,portal.yaw);
 const bands=spaceBands(shell,portal.glass);
 return settings=>annexPlan(shell,bands,settings,portal);
}
const plan=setup('twins');
function audit(p){
 assert.ok(!p.error,p.error);
 const {shell,regions,aisles,portal}=p;
 assert.deepEqual(p.route[0],[portal.x,portal.z]);
 assert.deepEqual(p.route.at(-1),[0,0]);
 assert.ok(aisles[0][1]-aisles[0][0]>=portal.width-1e-6);
 for(const a of aisles){
  assert.ok(shell.ceiling(a)>=2);
  assert.ok(regions.every(q=>!overlaps(q.box,a)));
 }
 for(const [i,q] of regions.entries()){
  assert.ok(shell.ceiling(q.box)>=q.height);
  assert.ok(regions.slice(i+1).every(t=>!overlaps(q.box,t.box)));
 }
 assert.ok(p.view.eye.concat(p.view.target).every(Number.isFinite));
 assert.ok(p.beds.every(([l,r,a,b])=>r-l>=.8&&b-a>=2-1e-6));
 assert.equal(p.capacity,p.beds.reduce((sum,[l,r])=>sum+(r-l>1.3?2:1),0));
}
function liningTest(shell){
 const lining=shell.triangles.map(t=>new T.Triangle(...t.p.map(q=>new T.Vector3(...q))));
 const nearest=new T.Vector3();
 return v=>{
  const {x,y,z}=v,roof=shell.ceiling([x,x,z,z]);
  if(y<=roof+1e-5||lining.some(t=>t.closestPointToPoint(v,nearest).distanceToSquared(v)<1e-10))return true;
  // The inside face of the plywood can overhang the floor. There is no
  // floor-to-roof clearance there, so check the fan at the board's height.
  if(roof!==0||shell.inside(x,z))return false;
  const ring=section(shell.triangles,1,y).map(([u,,v])=>[u,v]);
  ring.sort(([u,v],[a,b])=>Math.atan2(v,u)-Math.atan2(b,a));
  return pointInside(ring,x,z);
 };
}
function auditModel(p){
 const root=spaceAnnex(p);
 assert.ok(root.children.length>0&&root.userData.lamp?.every(Number.isFinite));
 const head=root.getObjectByName('Антресоль шкафа');
 if(p.wardrobe)assert.ok(head);
 const fitted=new Set();
 head?.traverse(o=>fitted.add(o));
 const withinLining=liningTest(p.shell);
 const box=new T.Box3(),matrix=new T.Matrix4();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
   box.copy(o.geometry.boundingBox).applyMatrix4(matrix.premultiply(o.matrixWorld));
   const {min:a,max:b}=box;
   assert.ok(a.y>=-1e-6&&b.z<p.portal.z);
   if(fitted.has(o)){
    assert.ok(a.y>=p.wardrobe.height-1e-6&&b.y<=p.bands.profile.peak+1e-6);
    if(!o.isInstancedMesh){
     const pos=o.geometry.attributes.position;
     for(let j=0;j<pos.count;j++){
      const v=new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(matrix);
      assert.ok(withinLining(v),o.name+' crosses the annex lining');
     }
    }
   }else assert.ok(b.y<2.1);
   assert.ok(!overlaps([a.x,b.x,a.z,b.z],p.aisles[0]),o.name||o.parent.name);
  }
 });
}
test('HD6 Duo rejects a backing outside the bulging wall even beyond the floor footprint',()=>{
 const {shell,wardrobe}=plan({second:'sleep',additional:0,seed:4});
 const [l,r,a,b]=wardrobe.box,side=Math.sign(l+r),offset=side*plywood;
 const wall=section(shell.triangles,1,wardrobe.height).find(([x,,z])=>
  side*x>Math.max(Math.abs(l),Math.abs(r))&&z>a&&z<b&&!shell.inside(x-offset,z));
 assert.ok(wall,'expected a wardrobe return beyond the floor');
 const [x,y,z]=wall,withinLining=liningTest(shell);
 assert.ok(withinLining(new T.Vector3(x-offset,y,z)));
 assert.ok(!withinLining(new T.Vector3(x+offset,y,z)));
});
for(const [second,main] of [['sleep','bed'],['work','desk'],['living','sofa']]){
 test('HD6 Duo '+second+' preserves the joint and reserves access to each bay',()=>{
  const p=plan({second,additional:0,seed:4});
  audit(p);
  assert.ok(p.regions.some(q=>q.name===main));
  assert.equal(p.capacity,second==='sleep'?2:0);
  assert.ok(!p.regions.some(q=>q.name==='bath'||q.name==='kitchen'));
  auditModel(p);
 });
}
test('more people produce real additional beds, capped by the available bays',()=>{
 const small=plan({second:'sleep',people:3,guests:0}),family=plan({second:'sleep',people:5,guests:1});
 audit(small);audit(family);
 assert.equal(small.capacity,2);assert.equal(family.capacity,4);
 assert.ok(small.wardrobe);
 const full=plan({second:'sleep',additional:12,seed:9});
 audit(full);auditModel(full);assert.equal(full.capacity,6);
 assert.equal(full.unplaced,12-full.capacity);
 for(const second of ['work','living']){
  const extra=plan({second,additional:2,seed:9});audit(extra);
  assert.equal(extra.capacity,2);
 }
});
test('high demand keeps the joint clear even for an off-centre seeded headboard',()=>{
 for(const seed of [0,2,9,1098])for(const second of ['sleep','living','work']){
  const p=plan({second,additional:6,seed});audit(p);
  assert.equal(p.capacity,second==='sleep'?6:4);
 }
});
test('the actual asymmetric seam and off-axis entrance are retained',()=>{
 const study=setup('duet');
 const p=study({second:'work',additional:1});
 audit(p);assert.ok(Math.abs(p.portal.x)>.001);
});
test('reject a low, blocked or too narrow annex instead of producing floating furniture',()=>{
 const p=plan({second:'sleep',additional:2});
 for(const change of [{height:1.9},{width:8},{x:8}]){
  assert.equal(annexPlan(p.shell,p.bands,{}, {...p.portal,...change}).error,'fit');
 }
 assert.equal(annexPlan({...p.shell,ceiling:()=>0},p.bands,{},p.portal).error,'fit');
});
