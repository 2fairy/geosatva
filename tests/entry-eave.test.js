import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {buildEntry} from '../src/entry-preview.js';
import {detailEntrance} from '../src/model-details.js';
import {withOpening} from '../src/opening-model.js';
import {liningGeometry} from '../src/entry-lining.js';
const config=catalogDesign('hd6'),m=buildFrame(config),plans=deckPlan(m,2.5);
const wood=new T.MeshStandardMaterial({side:T.DoubleSide}),trim=new T.MeshStandardMaterial();
const make=(o={},model=m)=>buildEntry(model===m?plans:deckPlan(model,2.5),{...config.accessories,...o},
 {frameWood:wood,doorWood:wood,skin:wood,trim,steel:trim},model.faces,model);

test('the HD6 eave has depth in a finished house and the transom stays below it',()=>{
 // withOpening caches by entry, so the bare assembly needs a separate instance.
 const e=make(),data=e.userData,before=withOpening(m,make()).opening;
 detailEntrance(e,trim);e.updateMatrixWorld(true);
 const fascia=e.getObjectByName('Торец козырька'),underside=e.getObjectByName('Подшивка козырька');
 assert.ok(fascia&&underside,'a five-sheet roof cannot end in a single infinitely thin plane');
 const geom=fascia.geometry;geom.computeBoundingBox();
 const lip=e.getObjectByName('Капельник козырька').geometry;
 lip.computeBoundingBox();
 assert.ok(geom.boundingBox.max.y>2.77&&lip.boundingBox.max.y>2.79);
 assert.ok(Math.abs(geom.boundingBox.max.y-lip.boundingBox.max.y+.011)<.001);
 const upper=data.roof.panels.find(q=>q.kind==='П').triangles[0].points.slice().sort((a,b)=>a[0]-b[0]);
 assert.ok(Math.abs(upper[2][0]-upper[0][0]-1.705)<.00001);
 const [a,b]=fascia.userData.below;
 assert.ok(Math.abs(b[0]-a[0]-1.613)<.001);
 assert.ok(a[1]>2.5&&a[1]<2.74&&Math.abs(a[1]-b[1])<1e-8);
 assert.ok(a[2]<upper[0][2]&&Math.abs(a[2]-b[2])<1e-8);
 const cast=new T.Raycaster(e.localToWorld(new T.Vector3(0,2.59,.42)),new T.Vector3(0,1,0));
 const hit=cast.intersectObject(underside,false)[0];
 assert.ok(hit&&hit.distance>.05&&hit.distance<.26);
 const finished=withOpening(m,e).opening;
 for(const key of ['takeoff','dimensions','fillings','panels','skins'])assert.deepEqual(finished[key],before[key],key);
});

test('one continuous trim follows the sloped transom without narrowing the opening or inventing a canopy',()=>{
 const e=make({canopy:false});
 detailEntrance(e,trim);detailEntrance(e,trim);
 assert.ok(!e.getObjectByName('Торец козырька'));
 assert.equal(e.children.filter(x=>x.name==='Обрамление проёма').length,1);
 const surround=e.getObjectByName('Обрамление проёма');
 e.updateMatrixWorld(true);
 const cast=new T.Raycaster();
 for(let i=0;i<5;i++){
  const y=.16+i*.43;
  cast.set(e.localToWorld(new T.Vector3(-.21,y,.36)),new T.Vector3(0,0,-1));
  assert.equal(cast.intersectObject(surround,true).length,0);
 }
});

test('both HD6 cheeks close the fold beside the transom from the street and the room',()=>{
 const e=make();
 detailEntrance(e,trim);
 const {lining}=withOpening(m,e).opening;
 const skin=e.userData.shellMeshes.find(node=>node!==e.userData.canopyMesh);
 const inside=new T.Mesh(liningGeometry(lining.panels),wood);
 e.add(inside);e.updateMatrixWorld(true);
 // Look along the oblique sightline in entrance-b-north and its mirror.
 // Bound the rays to the joint so the opposite wall cannot mask a gap.
 for(const hand of [-1,1]){
  const eye=new T.Vector3(hand*2.35,1.72,4.35);
  for(const x of [.733,.740,.751])for(const y of [2.151,2.158,2.165]){
   const point=e.localToWorld(new T.Vector3(hand*x,y,-.122));
   const axis=point.clone().sub(eye).normalize();
   for(const [sign,expected] of [[1,skin],[-1,inside]]){
    const start=point.clone().addScaledVector(axis,-sign*.61);
    const ray=new T.Raycaster(start,axis.clone().multiplyScalar(sign),0,1.22);
    const hit=ray.intersectObject(e,true)[0];
    assert.ok(hit?.object===expected,`cheek ${hand*x}, ${y}, direction ${sign}`);
   }
  }
 }
});

test('resizing the HD6 hood preserves the bevel and parallel undersides on all five slopes',()=>{
 for(const options of [{},{canopyWidth:1.28,canopyRun:.3},{canopyWidth:1.9,canopyRun:1.15}]){
  const e=make(options);
  detailEntrance(e,trim);
  const planes=e.userData.roof.panels.map(({kind,triangles})=>{
   const points=triangles[0].points.map(p=>new T.Vector3(...p));
   return {kind,points,plane:new T.Plane().setFromCoplanarPoints(...points)};
  });
  const centre=planes.find(q=>q.kind==='П');
  const tips=centre.points.slice().sort((a,b)=>a.x-b.x);
  const lower=e.getObjectByName('Торец козырька').userData.below;
  for(const [i,tip] of [tips[0],tips[2]].entries()){
   const [x,y,z]=lower[i];
   assert.ok(Math.abs(tip.x-x-(i?1:-1)*.046)<1e-6&&y<tip.y&&z<tip.z);
  }
  const thickness=-centre.plane.distanceToPoint(new T.Vector3(...lower[0]));
  assert.ok(thickness>.05&&thickness<.16);
  const {position,normal}=e.getObjectByName('Подшивка козырька').geometry.attributes;
  const seen=new Set();
  for(let i=0;i<position.count;i+=3){
   const n=new T.Vector3().fromBufferAttribute(normal,i);
   const top=planes.find(q=>q.plane.normal.dot(n)<-.99999);
   assert.ok(top,'each soffit triangle must face down along the matching roof normal');
   seen.add(top.kind);
   for(let j=i;j<i+3;j++){
    const p=new T.Vector3().fromBufferAttribute(position,j);
    assert.ok(Math.abs(top.plane.distanceToPoint(p)+thickness)<1e-5,top.kind);
   }
  }
  assert.deepEqual(seen,new Set(['Н','О','П','Р','С']));
 }
});
