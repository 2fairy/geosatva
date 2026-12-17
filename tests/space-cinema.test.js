import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cinemaPlan,spaceCinema,setCinema} from '../src/space-cinema.js';
import {spaceKitchen,openFridge,openKitchen} from '../src/space-kitchen.js';

function fixture(sign=1){
 const kitchen=sign===1?[-2.2,.25,-1.4,-.8]:[-.25,2.2,-1.4,-.8];
 const sofa={facing:'kitchen',line:1.75,center:-sign*1.17,width:2.22};
 const c={kitchen,sign,sofa,z:kitchen[2],kitchenBox:kitchen,upper:true,deckBox:[-3,3,-3,.12]};
 c.cinema=cinemaPlan(c);
 return {best:c,settings:{style:'capsule'}};
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y);
const bounds=group=>{
 const box=new T.Box3();
 group.updateMatrixWorld(true);
 group.traverseVisible(o=>{
  if(o.isMesh)box.union(new T.Box3().setFromObject(o));
 });
 return box;
};
function dispose(group){
 group.traverse(o=>{
  if(o.isInstancedMesh)o.dispose();
  o.geometry?.dispose();o.material?.dispose();
 });
}

for(const sign of [-1,1])test('concealed 16:9 screen faces the occupied seat, handedness '+sign,()=>{
 const plan=fixture(sign),c=plan.best,{width,height,center,eye,distance,projector}=c.cinema;
 const [l,r,,front]=c.kitchen;
 assert.ok(width>2&&projector);
 near(width/height,16/9);
 assert.ok(eye[2]>c.sofa.line&&Math.abs(eye[0]-c.sofa.center)<c.sofa.width/2);
 near(eye[1],1.15);
 near(distance,Math.hypot(...eye.map((v,i)=>v-center[i])));
 assert.ok(center[2]>front+.015&&center[2]<front+.024);
 const screen=spaceCinema(plan),kitchen=spaceKitchen(plan);
 try{
  for(const amount of [0,.03,.38,.96,1,.62,0]){
   setCinema(screen,amount);
   const box=bounds(screen);
   assert.ok(box.min.x>l&&box.max.x<r&&box.max.y<=2.1+1e-6);
   assert.ok(box.min.z>=front-1e-6);
   if(!amount)assert.ok(box.min.y>=2);
   const target=new T.Vector3(...center),at=new T.Vector3(...eye);
   const ray=new T.Raycaster(at,target.clone().sub(at).normalize());
   const hits=[];
   screen.traverseVisible(o=>{if(o.isMesh)ray.intersectObject(o,false,hits)});
   if(amount===1){
    assert.ok(hits[0].point.distanceTo(target)<.002);
    assert.ok(hits[0].object.material.emissiveMap?.isDataTexture);
   }
   if(!amount){
    assert.equal(hits.length,0);
    assert.equal(ray.intersectObject(screen,true).length,0);
   }
   if(!amount)for(const t of [0,.5,1]){
    openKitchen(kitchen,t);openFridge(kitchen,t);kitchen.updateMatrixWorld(true);
    kitchen.traverseVisible(o=>{
     if(!o.isMesh)return;
     const bb=new T.Box3().setFromObject(o);
     assert.ok(!bb.intersectsBox(box));
    });
   }
  }
 }finally{dispose(screen);dispose(kitchen)}
});

test('only install in front of a clear run, and mount a projector only where the deck reaches',()=>{
 const c=fixture().best;
 for(const sofa of [null,{...c.sofa,facing:'side'},{...c.sofa,line:-.81},{...c.sofa,center:7}]){
  assert.equal(cinemaPlan({...c,sofa}),null);
 }
 assert.equal(cinemaPlan({...c,kitchen:[-.2,.2,-1.4,-.8]}),null);
 assert.equal(cinemaPlan({...c,upper:false}).projector,null);
 assert.equal(cinemaPlan({...c,deckBox:[-.2,.2,-2,-.55]}).projector,null);
 const partition=[-1.76,-1.59,-.41,-.35];
 assert.equal(cinemaPlan({...c,occupied:[partition]}),null);
 assert.ok(cinemaPlan({...c,occupied:[partition],coffeeBox:partition}));
 const wing=[-2.2,-1.6,-.8,.12];
 const q=cinemaPlan({...c,wing});
 assert.ok(q.center[0]-q.width/2>wing[1]);
 const noScreen=spaceCinema({best:{cinema:null}});
 setCinema(noScreen,1);assert.equal(noScreen.children.length,0);
});

test('projection is lazy, reuses its image across cycles and releases it with the assembly',()=>{
 const group=spaceCinema(fixture());
 const textures=()=>{
  const found=[];group.traverse(o=>{if(o.material?.emissiveMap)found.push(o.material.emissiveMap)});
  return found;
 };
 assert.equal(textures().length,0);
 setCinema(group,1);
 const [image]=textures();
 assert.ok(image?.isDataTexture);
 near(image.image.width/image.image.height,16/9);
 assert.ok(new Set(image.image.data).size>90);
 let released=0;image.addEventListener('dispose',()=>released++);
 setCinema(group,-2);setCinema(group,2);
 assert.deepEqual(textures(),[image]);
 assert.equal(released,0);
 dispose(group);
 assert.equal(released,1);
});
