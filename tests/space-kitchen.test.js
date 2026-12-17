import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {envelope} from '../src/room-envelope.js';
import {mirror,spaceBands} from '../src/space-zones.js';
import {kitchenPrep,counterRun,bottomFridge} from '../src/space-counter-run.js';
import {spaceKitchen,openKitchen,openFridge} from '../src/space-kitchen.js';

const tolerance=2e-6;
const inside=([l,r,a,b],x,z)=>l-tolerance<=x&&x<=r+tolerance&&a-tolerance<=z&&z<=b+tolerance;
const hits=(root,[x,,z],y=1.09)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,-1,0)).intersectObject(root,true);
function fixture(sign,width,type='line'){
 const returning=type==='return',l=.37-width,z=-.23;
 const kitchen=mirror(sign,[l,.37,z,z+.6]);
 const wing=type==='line'?null:mirror(sign,[l,l+.6,...(returning?[z-.85,z]:[z+.6,z+1.3])]);
 return {shell:{ceiling:()=>2.10},best:{kitchen,kitchenBox:kitchen,wing,wingBox:wing,returning,sign,z}};
}
function verifyFit(group,c,doorClearance){
 const matrix=new T.Matrix4(),point=new T.Vector3();
 group.traverse(o=>{
  if(!o.isMesh)return;
  const attr=o.geometry.getAttribute('position');
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh)o.getMatrixAt(j,matrix);else matrix.identity();
   matrix.premultiply(o.matrixWorld);
   assert.ok(matrix.determinant()>0);
   for(let i=0;i<attr.count;i++){
    point.fromBufferAttribute(attr,i).applyMatrix4(matrix);
    const {x,y,z}=point;
    assert.ok(y>=-tolerance&&y<=2.10+tolerance);
    if(!inside(c.kitchenBox,x,z)&&!(c.wingBox&&inside(c.wingBox,x,z))&&!(doorClearance&&inside(doorClearance,x,z))){
     assert.fail('Intrusion into the door or path at '+point.toArray().join(', '));
    }
   }
  }
 });
}
function firstSurface(group,eye,point){
 const origin=new T.Vector3(...eye),target=new T.Vector3(...point);
 const ray=new T.Raycaster(origin,target.clone().sub(origin).normalize());
 return ray.intersectObject(group,true)[0].point;
}

for(const [width,type] of [[1.6,'return'],[2.12,'corner'],[2.4,'line']]){
 for(const sign of [1,-1])test('concealed '+type+' kitchen, handedness '+sign,()=>{
  const plan=fixture(sign,width,type),c=plan.best;
  const group=spaceKitchen(plan);
  group.updateMatrixWorld(true);
  const {lamp,sink,hob,prep}=group.userData;
  assert.ok(lamp[1]>1.45&&inside(c.kitchen,lamp[0],lamp[2]));
  assert.equal(prep,kitchenPrep(c));
  assert.ok(prep>=.6);
  const {plate,bowl}=counterRun(c);
  assert.ok(Math.abs((sink[0]-hob[0])*sign-bowl/2-plate/2-prep)<tolerance);
  const tap=[sink[0],1.215,c.z+.328];
  const front=[sink[0],1.55,c.z+1.17];
  const side=[sink[0]+sign*2,1.27,c.z+.79];
  const lounge=[sink[0]-sign*.85,1.11,c.z+2.65];
  verifyFit(group,c);
  // Both push fronts and the travelling veneer share the same reveal.
  for(const y of [.45,1.22,2.01]){
   const face=firstSurface(group,[sink[0],y,c.z+1.5],[sink[0],y,c.z]);
   assert.ok(Math.abs(face.z-(c.z+.598))<.001);
  }
  for(const eye of [front,side,lounge]){
   const impact=firstSurface(group,eye,tap);
   assert.ok(impact.z>c.z+.58||Math.abs(impact.x-sink[0])>.27);
  }
  assert.ok(firstSurface(group,front,sink).z>c.z+.58);
  assert.ok(firstSurface(group,[hob[0],1.53,c.z+1.5],hob).z>c.z+.58);
  for(const amount of [.5,1]){
   openKitchen(group,amount);
   group.updateMatrixWorld(true);
   verifyFit(group,c);
  }
  assert.ok(firstSurface(group,front,tap).distanceTo(new T.Vector3(...tap))<.035);
  assert.ok(firstSurface(group,front,sink).y<.78);
  const glass=hits(group,hob)[0].point.y;
  assert.ok(glass>=.912-tolerance&&glass<=.916+tolerance);
  // An uninterrupted work surface, even below the suspended utensils.
  for(let i=1;i<6;i++){
   const x=hob[0]+sign*(plate/2+prep*i/6);
   for(const z of [.075,.32,.56])assert.ok(Math.abs(hits(group,[x,0,c.z+z],1.01)[0].point.y-.9)<tolerance);
  }
  if(c.wing){
   const [l,r,a,b]=c.wing;
   assert.ok(Math.abs(hits(group,[(l+r)/2,0,a+.04])[0].point.y-.9)<tolerance);
  }
  const bottom=hits(group,sink)[0].point.y;
  assert.ok(bottom>.71&&bottom<.78);
  openKitchen(group,0);
  group.updateMatrixWorld(true);
  assert.ok(firstSurface(group,front,tap).z>c.z+.58);
 });
}

test('counter length excludes wings, blind corners and equipment',()=>{
 assert.ok(Math.abs(kitchenPrep(fixture(1,2.4).best)-1.138)<tolerance);
 assert.ok(Math.abs(kitchenPrep(fixture(-1,3.2).best)-1.938)<tolerance);
 assert.equal(kitchenPrep(fixture(-1,2.4,'return').best),kitchenPrep(fixture(1,2.4).best));
 assert.ok(Math.abs(kitchenPrep(fixture(-1,3,'corner').best)-1.138)<tolerance);
});

for(const side of [-1,1])test('fridge fits under the worktop and opens to the aisle, sign '+side,()=>{
 const plan=fixture(side,2.4),c=plan.best;
 const {box,clear,litres}=bottomFridge(c);
 const x=(box[0]+box[1])/2;
 assert.ok(Math.abs(box[1]-box[0]-.6)<tolerance);
 assert.equal(litres,134);
 const group=spaceKitchen(plan);
 group.updateMatrixWorld(true);
 const eye=[x,.56,c.z+1.51],target=[x,.56,c.z];
 assert.ok(firstSurface(group,eye,target).z>c.z+.59);
 for(const fraction of [.25,.5,.75,1]){
  openFridge(group,fraction);
  group.updateMatrixWorld(true);
  verifyFit(group,c,clear);
 }
 assert.ok(firstSurface(group,eye,target).z<c.z+.50);
 openFridge(group,0);
 group.updateMatrixWorld(true);
 assert.ok(firstSurface(group,eye,target).z>c.z+.59);
 assert.equal(bottomFridge({...c,occupied:[[-5,5,c.z+.65,c.z+1.1]]}),null);
 assert.equal(bottomFridge(fixture(side,1.42).best),null);
});

test('the last filler is scribed against the HD6 lining, unless stopped at a partition',()=>{
 const plan=fixture(1,2.4);
 plan.shell=envelope(buildFrame(catalogDesign('hd6')));
 plan.bands=spaceBands(plan.shell,new Set());
 const name='Примыкание к обшивке';
 assert.equal(spaceKitchen(plan).getObjectByName(name),undefined);
 plan.best.kitchenBox=[-50,...plan.best.kitchen.slice(1)];
 const fitted=spaceKitchen(plan).getObjectByName(name);
 assert.ok(fitted.geometry.attributes.position.count>0);
});
