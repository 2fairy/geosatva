import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {detailAssembly} from '../src/space-details.js';
import {setSofa} from '../src/space-sectional.js';
import {openWardrobe} from '../src/space-wardrobe.js';
import {openKitchen} from '../src/space-kitchen.js';
import {capsulePlate} from '../src/space-capsule.js';
import {canOccupy} from '../src/space-site.js';
import {mirror} from '../src/space-zones.js';

const model=buildFrame(catalogDesign('hd6'));
const plan=options=>spaceStudy(model,options,{x:-.2091984,z:3.45498,width:.926});
function checkMesh(root){
 root.traverse(node=>{
  if(!node.isMesh)return;
  const {geometry:g}=node,n=g.attributes.position.count;
  for(const [key,a] of Object.entries(g.attributes)){
   assert.equal(a.count,n,node.name+' '+key+' stream');
   assert.ok(a.array.every(Number.isFinite),node.name+' '+key+' finite');
  }
 });
}
test('closed sheet and open rounded reveal have matching face orientation and watertight edges',()=>{
 for(const [rim,open] of [[0,false],[.04,false],[.04,true]]){
  const mesh=capsulePlate('Template',0xfedcba,1.1,.69,.19,.018,rim,false,open);
  const a=mesh.geometry.attributes.position,edges=new Map();
  let volume=0;
  for(let i=0;i<a.count;i+=3){
   const ps=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,i+j));
   const [u,v,w]=ps;
   assert.ok(new T.Triangle(...ps).getArea()>1e-10);
   volume+=u.dot(v.clone().cross(w))/6;
   for(let j=0;j<3;j++){
    const from=ps.at(j-1).toArray().join(','),to=ps[j].toArray().join(',');
    const edge=[from,to].sort().join('>');
    edges.set(edge,(edges.get(edge)??0)+(from<to?1:-1));
   }
  }
  assert.ok([...edges.values()].every(t=>t===0));
  const size=r=>(1.1-2*r)*(.69-(open?1:2)*r)-(4-Math.PI)*(.19-r)**2/(open?2:1);
  const expected=.018*(size(0)-(rim?size(rim):0));
  assert.ok(Math.abs(volume-expected)<expected*.002);
 }
});
test('capsule and timber preserve layout, closed kitchen and clearances',()=>{
 const a=plan({style:'capsule'}),b=plan({style:'timber'});
 assert.deepEqual(a.best.kitchen,b.best.kitchen);
 assert.deepEqual(a.best.bed,b.best.bed);
 assert.deepEqual(a.windows.cells,b.windows.cells);
 assert.equal(a.openArea,b.openArea);
 for(const p of [a,b]){
  const bundle=detailAssembly(p),{root,layers}=bundle;
  try{
   checkMesh(root);
   for(const name of ['Портал кухни','Фасад санузла','Рамка изголовья','Экран яруса'])
    assert.equal(!!root.getObjectByName(name),p===a,name);
   assert.ok(!root.getObjectByName('Панель выключателей'),'no switches above the closed kitchen');
   if(p===a){
    const portal=root.getObjectByName('Портал кухни').geometry;
    portal.computeBoundingBox();
    const pos=portal.attributes.position,{max}=portal.boundingBox;
    const lip=Array.from({length:pos.count},(_,i)=>i).filter(i=>Math.abs(pos.getY(i)-max.y)<1e-5);
    const radius=max.x-Math.max(...lip.map(i=>pos.getX(i)));
    assert.ok(radius>.04&&radius<.09,'shallow routed upper corners');
   }
   const v=new T.Vector3(...layers.kitchen.userData.sink);
   for(const t of [0,.5,1,0]){
    openKitchen(layers.kitchen,t);root.updateMatrixWorld(true);
    const eye=new T.Vector3(v.x,1.55,p.best.z+1.17);
    const hits=new T.Raycaster(eye,v.clone().sub(eye).normalize()).intersectObject(layers.kitchen);
    assert.ok(hits.length);
    if(!t)assert.ok(hits[0].point.z>p.best.z+.56);
    if(t===1)assert.ok(hits[0].point.y<.8);
   }
  }finally{bundle.dispose()}
 }
});
test('day, linen drawers and guest bed use the same frame and collision rules',()=>{
 const p=plan({wardrobe:'wall'}),{best:c}=p;
 const bundle=detailAssembly(p),{layers}=bundle;
 try{
  const drawer=layers.living.getObjectByName('Ящики для белья');
  const end=mirror(c.livingSide,c.seatBox),[x,z]=p.shell.world(c.livingSide*(end[0]-.36),end[3]-.41);
  assert.ok(canOccupy(p,x,z));
  for(const state of [{drawer:true},{night:true},{drawer:false,night:false}]){
   setSofa(layers,state);
   assert.equal(layers.guest.visible,!!state.night);
   assert.equal(layers.living.getObjectByName('Съёмные модули').visible,!state.night);
   assert.equal(layers.living.getObjectByName('Основание по секциям').visible,true);
   assert.equal(layers.living.getObjectByName('Чайный стол').visible,true);
   assert.equal(drawer.position.z,state.drawer?.295:0);
   assert.equal(canOccupy(p,x,z,state),!state.drawer&&!state.night);
  }
  for(const t of [0,1,-1,.4,0]){
   openWardrobe(layers.wardrobe,t);
   const [l,r,a,b]=c.wardrobe.box;
   const valid=new T.Box3(new T.Vector3(l,0,a),new T.Vector3(r,2.01,b)).expandByScalar(1e-4);
   layers.wardrobe.updateMatrixWorld(true);
   // Test moving leaves. The scribed cheeks behind them deliberately
   // extend beyond the floor projection into the belly of the shell.
   for(const name of ['Створка 1','Створка 2']){
    const leaf=layers.wardrobe.getObjectByName(name);
    assert.ok(leaf);
    const bounds=new T.Box3().setFromObject(leaf,true);
    assert.ok(valid.containsBox(bounds),JSON.stringify({valid,bounds,t}));
   }
  }
 }finally{bundle.dispose()}
});
