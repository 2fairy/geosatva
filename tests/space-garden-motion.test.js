import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {spaceStudy} from '../src/space-windows.js';
import {exampleProjects} from '../src/space-use.js';
import {programmeModel} from '../src/space-program-model.js';
import {setGardenLift} from '../src/space-garden-model.js';
import {rect,strip,intersects} from '../src/space-footprint.js';
import {circleHitsPolygon} from '../src/space-contours.js';
import {movingFloor} from '../src/space-activities.js';

const eps=2e-6;
const close=(a,b)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
// Vertical ray against the actual triangle fan. Bucket by XZ so all
// instanced vertices can be checked without sampling the canopy profile.
function clearance(plan){
 const grid=new Map(),cell=x=>Math.floor(x*3);
 const panels=plan.canopy?[...plan.canopy.panels,...plan.canopy.door]:plan.shell.triangles;
 for(const {p} of panels)for(let i=2;i<p.length;i++){
  const [[x,y,z],[u,v,w],[a,b,c]]=[p[0],p[i-1],p[i]];
  const det=(u-x)*(c-z)-(a-x)*(w-z);
  if(Math.abs(det)<1e-10)continue;
  const hit=(X,Z)=>{
   const l=((X-x)*(c-z)-(Z-z)*(a-x))/det,r=((Z-z)*(u-x)-(X-x)*(w-z))/det;
   return l< -eps||r< -eps||l+r>1+eps?Infinity:y+(v-y)*l+(b-y)*r;
  };
  for(let j=cell(Math.min(x,u,a));j<=cell(Math.max(x,u,a));j++){
   for(let k=cell(Math.min(z,w,c));k<=cell(Math.max(z,w,c));k++){
    const key=j*1000+k;
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(hit);
   }
  }
 }
 return ({x,y,z})=>{
  let roof=Infinity;
  for(const hit of grid.get(cell(x)*1000+cell(z))??[])roof=Math.min(roof,hit(x,z));
  if(!Number.isFinite(roof)||y>roof+eps||y< -eps)assert.fail(JSON.stringify({x,y,z,roof}));
  return roof-y;
 };
}

function instances(group,visit){
 const m=new T.Matrix4();
 group.traverse(o=>{
  if(!o.isMesh)return;
  for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
   visit(o.geometry,m.premultiply(o.matrixWorld),i);
  }
 });
}
function vertices(group,visit){
 const p=new T.Vector3();
 instances(group,(g,m)=>{
  const v=g.attributes.position;
  for(let i=0;i<v.count;i++)visit(p.fromBufferAttribute(v,i).applyMatrix4(m));
 });
}
function footprint(box,carrier){
 const center=box.getCenter(new T.Vector3()).applyMatrix4(carrier.matrixWorld);
 return rect(center.x,center.z,box.max.x-box.min.x,box.max.z-box.min.z,carrier.rotation.y);
}

function inspect(plan,t){
 const g=plan.best.gantry,scene=programmeModel(plan),rig=scene.children.find(o=>o.userData.trellis);
 const gap=clearance(plan);
 let margin=Infinity;
 try{
  assert.ok(rig);
  scene.updateMatrixWorld(true);
  for(const group of scene.children){
   if(group.userData.kind==='public-wc'){
    // The fitted return follows the belly of the wall above the floor.
    // The first vertical ray hit there is the lower skin, not the roof.
    // Check the whole WC against the lining at each vertex's own height.
    vertices(group,({x,y,z})=>{
     const ring=plan.bands.profile.clear(y,y);
     assert.ok(circleHitsPolygon(ring,x,z,eps**2),'WC outside lining '+[x,y,z]);
    });
   }else vertices(group,p=>{margin=Math.min(margin,gap(p))});
  }
  const zones=scene.children.filter(o=>o!==rig).map(group=>{
   const box=new T.Box3(),inverse=group.matrixWorld.clone().invert();
   vertices(group,p=>box.expandByPoint(p.applyMatrix4(inverse)));
   return footprint(box,group);
  });
  const exits=[strip([0,0],plan.entry,plan.width),strip(plan.entry,plan.threshold,plan.opening?.width??plan.width)];
  const guides=rig.getObjectByName('Нижние направляющие'),sweeps=[];
  const columns=g.feet.map(i=>({at:g.rings[0].points[i],parts:[]}));
  const frame=rig.children.filter(o=>o.isMesh||o===guides);
  for(const group of frame)instances(group,(geometry,m)=>{
   if(!geometry.boundingBox)geometry.computeBoundingBox();
   // A spun local AABB exaggerates the corners of a six-sided shoe.
   const box=new T.Box3(),v=geometry.attributes.position,p=new T.Vector3();
   for(let i=0;i<v.count;i++)box.expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(m));
   for(const {at:[x,z],parts} of columns)if(box.min.x>x-.1&&box.max.x<x+.1&&box.min.z>z-.1&&box.max.z<z+.1)parts.push(box);
  });
  for(const {parts} of columns){
   parts.sort((a,b)=>a.min.y-b.min.y);
   close(parts[0].min.y,0);
   const touching=[];
   for(const box of parts)if(box.min.y<eps||touching.some(p=>p.intersectsBox(box)))touching.push(box.expandByScalar(eps));
   assert.ok(touching.some(box=>box.max.y>=g.rings[0].y),'detached mast');
  }
  const service=[];
  assert.ok(g.trays.length);
  for(const q of g.trays){
   const slot=q.index+1,carrier=rig.getObjectByName('Лоток '+slot);
   const [plants,wires]=carrier.children,inv=carrier.matrixWorld.clone().invert();
   const box=new T.Box3(),hooks=plants.getObjectByName('Опоры лотка');
   vertices(plants,p=>box.expandByPoint(p.applyMatrix4(inv)));
   box.min.y+=q.service-q.bottom;
   const sweep=footprint(box,carrier);
   assert.ok(!zones.concat(exits,sweeps).some(o=>intersects(o,sweep)),'blocked drop '+slot);
   const access=strip([0,0],q.reach,.54);
   assert.ok(!zones.concat(g.columns,sweep).some(o=>intersects(o,access)),'blocked service station '+slot);
   // Lowering a tray may temporarily narrow a secondary aisle even
   // though the door and the working position remain accessible.
   const walk=movingFloor(plan,[...plan.best.items,...g.columns,sweep]);
   if(walk.unusable)service.push([slot,Number(walk.stranded.toFixed(3))]);
   sweeps.push(sweep);
   const spans=[box],anchor=g.rings[q.level].y-.047;
   // The tray only translates. Its full swept prism and the four wire
   // runs bound all intermediate positions, including between samples.
   const initial=plants.matrixWorld.clone();
   for(const amount of [0,.25,.5,.75,1]){
    setGardenLift(rig,slot,amount);
    rig.updateMatrixWorld(true);
    const bottom=q.bottom+(q.service-q.bottom)*amount;
    plants.matrixWorld.elements.forEach((value,i)=>close(value,i===13?bottom:initial.elements[i]));
    for(const other of g.trays)if(other!==q)close(rig.getObjectByName('Лоток '+(other.index+1)).children[0].position.y,other.bottom);
    const sockets=new Set();
    instances(wires,(geometry,m)=>{
     const v=geometry.attributes.position,p=new T.Vector3(),wire=new T.Box3();
     for(let i=0;i<v.count;i++)wire.expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(m).applyMatrix4(inv));
     close(wire.max.y,anchor);close(wire.min.y,bottom+.315);
     const c=wire.getCenter(p);
     close(Math.abs(c.x),q.w/2-.078);close(Math.abs(c.z),q.d/2-.026);
     sockets.add(Math.sign(c.x)+'/'+Math.sign(c.z));
     if(amount!==1)return;
     assert.ok(wire.min.x>=box.min.x&&wire.max.x<=box.max.x&&wire.min.z>=box.min.z&&wire.max.z<=box.max.z);
     for(const [target,y,dir] of [[guides,wire.max.y,1],[hooks,wire.min.y,-1]]){
      const start=c.clone().setY(y-.035*dir).applyMatrix4(carrier.matrixWorld);
      const ray=new T.Raycaster(start,new T.Vector3(0,dir,0),0,.05);
      const hit=ray.intersectObject(target)[0];
      assert.ok(hit&&Math.abs(hit.point.y-y)<.012,'detached cable '+slot);
     }
     // Only the last few millimetres are embedded in its own ferrule.
     wire.max.y-=.006;
     spans.push(wire);
    });
    assert.equal(sockets.size,4);
   }
   const tri=new T.Triangle(),local=new T.Matrix4(),bounds=new T.Box3();
   for(const group of frame)instances(group,(geometry,m)=>{
    local.multiplyMatrices(inv,m);
    bounds.copy(geometry.boundingBox).applyMatrix4(local);
    if(!spans.some(b=>b.intersectsBox(bounds)))return;
    const v=geometry.attributes.position,index=geometry.index;
    for(let i=0;i<(index?.count??v.count);i+=3){
     tri.setFromAttributeAndIndices(v,index?index.getX(i):i,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2);
     tri.a.applyMatrix4(local);tri.b.applyMatrix4(local);tri.c.applyMatrix4(local);
     if(spans.some(b=>b.intersectsTriangle(tri)))assert.fail('frame in swept volume '+slot+' '+geometry.name);
    }
   });
   setGardenLift(rig,0);
   close(plants.position.y,q.bottom);
  }
  t.diagnostic(g.trays.length+' lifts, minimum freestanding skin gap '+Math.floor(margin*1000)+' mm');
  if(service.length)t.diagnostic('Temporary secondary restrictions [lift, stranded m²] '+JSON.stringify(service));
 }finally{
  scene.traverse(o=>{if(o.isMesh){o.dispose?.();o.geometry.dispose();o.material.dispose()}});
 }
}
for(const [id,settings,entry] of [
 ['hd5',{purpose:'garden',windows:'wide',places:4},{x:-.21,z:3.303,width:.926}],
 ['hd6',exampleProjects[9][3],{}],
 ['hd7',exampleProjects[6][3],{x:-.21,z:4.1325,width:.926}],
 ['hd8',{purpose:'garden',windows:'wide',places:4,seed:13},{x:-.1,z:4.541,width:.926}]
])test(id+' garden lift clears the envelope, frame, other planting and exit throughout its travel',t=>{
 inspect(spaceStudy(buildFrame(catalogDesign(id)),settings,entry),t);
});
