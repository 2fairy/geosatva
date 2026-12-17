import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {retreatModule} from '../src/space-retreat.js';
import {spec} from '../src/space-activities.js';

const fixtures=[
 ['yoga','station',[.86,2,.36],[1.02,2.22,.36]],
 ['tea','station',[1.45,1.05,.82],[1.85,1.38,.82]],
 ['yoga','wall',[1,.46,1.25],[1.65,.68,1.94]],
 ['tea','wall',...[0,1].map(t=>{
  const {w,d,h}=spec('tea','wall',t,0,0);
  return [w,d,h];
 })]
];
function inspect(item){
 const {w,d,h,purpose,kind}=item,cells=item.style==='honeycomb';
 const root=retreatModule(item);
 assert.ok(root.isGroup);
 root.updateMatrixWorld(true);
 const m=new T.Matrix4(),point=new T.Vector3(),signature=[];
 let triangles=0,calls=0;
 const tray=kind==='station'&&purpose==='yoga';
 try{
  root.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const g=mesh.geometry,p=g.attributes.position,n=mesh.isInstancedMesh?mesh.count:1;
   assert.match(g.name,/^Sculta/);
   assert.ok(p.count>0&&p.count%3===0);
   triangles+=p.count*n/3;calls++;
   signature.push([mesh.name,n,mesh.material.color.getHex()]);
   for(let j=0;j<n;j++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(j,m);else m.identity();
    m.premultiply(mesh.matrixWorld);
    assert.ok(m.determinant()>0);
    signature.push(m.elements.map(a=>+a.toFixed(5)));
    if(mesh.instanceColor)signature.push(new T.Color().fromBufferAttribute(mesh.instanceColor,j).getHex());
    for(let i=0;i<p.count;i++){
     point.fromBufferAttribute(p,i).applyMatrix4(m);
     const {x,y,z}=point;
     if(!(Math.abs(x)<=w/2+1e-6&&Math.abs(z)<=d/2+1e-6&&y>=-1e-6&&y<=h+1e-6)){
      assert.fail(JSON.stringify({item,name:mesh.name,j,x,y,z}));
     }
     if(tray&&Math.abs(x)<.3&&Math.abs(z-.09)<.887)assert.ok(y<=.012);
    }
   }
  });
  assert.ok(calls>0&&calls<=18,'draw calls '+calls);
  assert.ok(triangles>=1000&&triangles<=18000,'triangles '+triangles);
  assert.ok(root.children.some(m=>m.userData.finish==='FABRIC'));
  assert.doesNotMatch([root.name,...root.children.map(o=>o.name)].join(' '),/гонг|лун|свиток|дзабутон|чайник|подиум|чаш[аи]/i);
  if(kind==='wall'&&purpose==='yoga'){
   const [seat,low,top]=root.userData.levels;
   assert.ok(seat<low&&top===h&&(cells?low<top:low===top));
   assert.ok(root.userData.rolls>=6&&root.userData.bands>=3);
  }
  if(kind==='wall'&&purpose==='tea'){
   const {counter,slides}=root.userData;
   assert.ok(counter>=.7&&counter<=.75&&h<.9);
   assert.equal(slides.length,2);
   assert.ok(Math.abs(new T.Box3().setFromObject(root).max.y-h)<1e-6);
  }
  if(kind==='station'&&purpose==='tea'){
   const {seats,hatches,table,tableCenter}=root.userData;
   assert.equal(seats.length,2);
   assert.ok(seats[0][0]<0&&seats[1][0]>0);
   assert.ok(table[0]>.4&&table[2]>.23);
   if(cells){
    assert.ok(Math.abs(seats[0][1]-seats[1][1])>.13);
    assert.ok(Math.abs(seats[0][2]-seats[1][2])>.15);
    for(const [x,y,z] of seats){
     assert.ok(Math.abs(y-table[1])<.095);
     const ray=new T.Raycaster(new T.Vector3(x,y+.315,z),new T.Vector3(0,0,-1));
     assert.equal(ray.intersectObject(root,true)[0]?.object.geometry.name,'Sculta · seatPad');
    }
    assert.equal(hatches.length,2);
    assert.ok(hatches.every(q=>q.z+q.d/2<tableCenter[2]-table[2]/2));
   }else{
    assert.equal(seats[0][1],seats[1][1]);
    assert.equal(hatches,undefined);
   }
  }
  return JSON.stringify(signature);
 }finally{
  root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
}
for(const [purpose,kind,min,max] of fixtures)for(const style of ['capsule','honeycomb'])
test(style+' '+purpose+' '+kind+' · local fit, budgets, deterministic variants',()=>{
 const item=(dims,seed,index)=>({purpose,kind,seed,index,style,w:dims[0],d:dims[1],h:dims[2]});
 const base=inspect(item(min,0,0));
 assert.ok(base===inspect(item(min,0,0)));
 if(style==='capsule')assert.equal(base,inspect({...item(min,0,0),style:undefined}));
 else assert.notEqual(base,inspect({...item(min,0,0),style:'capsule'}));
 assert.ok(base!==inspect(item(min,0,1)));
 assert.ok(base!==inspect(item(min,1,0)));
 for(const dims of [min,max,[max[0],min[1],min[2]],[min[0],max[1],max[2]]]){
  for(const seed of [0,1,7,103,2147483647])inspect(item(dims,seed,seed%3));
 }
});

test('sideboard leaves overlap on separate tracks with real recessed pulls and a hollow case',()=>{
 for(const t of [0,1]){
  const item=spec('tea','wall',t,2,0),root=retreatModule({...item,style:'honeycomb'});
  const [a,b]=root.userData.slides;
  try{
   assert.ok(a.x+a.w/2>b.x-b.w/2);
   assert.ok(Math.abs(a.z-b.z)>(a.d+b.d)/2);
   const hit=(x,y,z)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,-1))
    .intersectObject(root,true)[0].point.z;
   for(const panel of [a,b]){
    const {x,y,z,d,pullX}=panel;
    const face=hit(x,y,item.d/2),slot=hit(pullX,y,item.d/2);
    assert.ok(Math.abs(face-z-d/2)<1e-6&&face-slot>=.014);
    assert.ok(hit(x,y+.075,z-.012)<-item.d/2+.033);
   }
  }finally{root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})}
 }
});

test('front hatches cover actual hollow tiers, with a clear path to the rear cheek',()=>{
 for(const seed of [0,2]){
  const root=retreatModule({purpose:'tea',kind:'station',style:'honeycomb',w:1.45,d:1.05,h:.82,seed,index:0});
  try{
   const {hatches,tier:[,d]}=root.userData;
   for(const {x,y,z} of hatches){
    const ray=new T.Raycaster(new T.Vector3(x+Math.sign(x)*.048,y,z+.035),new T.Vector3(0,0,-1));
    const front=ray.intersectObject(root,true)[0];
    assert.equal(front.object.geometry.name,'Sculta · stock');
    assert.ok(Math.abs(front.point.z-z-.009)<1e-6);
    ray.ray.origin.z=z-.02;
    const back=ray.intersectObject(root,true)[0];
    assert.ok(Math.abs(back.distance-(d-.049))<1e-5);
   }
  }finally{root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})}
 }
});

test('Sculta panels, mat and upholstery are sealed and face outwards',()=>{
 const checked=new Set();
 for(const [purpose,kind,[w,d,h]] of fixtures)for(const style of ['capsule','honeycomb']){
  const root=retreatModule({purpose,kind,w,d,h,seed:0,index:0,style});
  try{
   root.traverse(o=>{
    if(!o.isMesh||checked.has(o.geometry.name))return;
    checked.add(o.geometry.name);
    const points=o.geometry.attributes.position,edges=new Map();
    let volume=0;
    for(let i=0;i<points.count;i+=3){
     const corners=[i,i+1,i+2].map(j=>new T.Vector3().fromBufferAttribute(points,j));
     assert.ok(new T.Triangle(...corners).getArea()>1e-10);
     const [a,b,c]=corners;
     volume+=a.dot(b.clone().cross(c))/6;
     for(let j=0;j<3;j++){
      const start=corners[j].toArray().join(','),end=corners.at(j-1).toArray().join(',');
      const key=[start,end].sort().join('/');
      edges.set(key,(edges.get(key)??0)+(start<end?1:-1));
     }
    }
    assert.ok(volume>0&&[...edges.values()].every(n=>n===0),o.name);
   });
  }finally{root.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()})}
 }
 for(const name of ['seatPad','floret','stem','upholstery','capsuleRim · Коврик для йоги'])
  assert.ok(checked.has('Sculta · '+name));
});
