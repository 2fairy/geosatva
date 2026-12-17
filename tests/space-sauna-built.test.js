import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {envelope} from '../src/room-envelope.js';
import {spaceBands} from '../src/space-zones.js';
import {pointInside} from '../src/space-contours.js';
import {rect} from '../src/space-footprint.js';
import {fitSauna,saunaLocal,saunaGeometry,saunaTouch,saunaView} from '../src/space-sauna-plan.js';
import {saunaModule,setSaunaOpen} from '../src/space-sauna.js';
import {saunaVisit} from '../src/space-sauna-door.js';

const shell=envelope(buildFrame(catalogDesign('hd7'))),bands=spaceBands(shell,new Set());
const plan={shell,bands};
function sector(yaw,r,w,offset,d=1.55){
 const x=-r*Math.sin(yaw)+offset*Math.cos(yaw),z=-r*Math.cos(yaw)-offset*Math.sin(yaw);
 return fitSauna(plan,{...rect(x,z,w,d,yaw),h:2.19,clear:.8});
}
const map=(s,x,z)=>[s.x+s.u*x+s.v*z,s.z-s.v*x+s.u*z];
// Ray crossings of the original unsimplified lining at each vertex's
// own height. A footprint or a single high clearance cannot check a vault.
function within(){
 const rows=new Map();
 return (x,y,z)=>{
  const at=Math.round(y*1e5);
  if(!rows.has(at)){
   const edges=[];
   for(const {p} of shell.triangles){
    const line=[];
    for(let i=0;i<3;i++){
     const a=p.at(i-1),b=p[i];
     if((a[1]>y)===(b[1]>y))continue;
     const t=(y-a[1])/(b[1]-a[1]);
     line.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);
    }
    if(line.length===2)edges.push(line);
   }
   rows.set(at,edges);
  }
  let inside=false;
  for(const [[a,b],[u,v]] of rows.get(at))
   if((b>z)!==(v>z)&&x<a+(z-b)*(u-a)/(v-b))inside=!inside;
  return inside;
 };
}
function release(group){
 group.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
}
const atHeight=within();
for(const [yaw,r,w,shift,d] of [[-Math.PI/3,3,2.55,.173],[Math.PI/3,3.01,2.5,-.145],[0,2.92,2.45,0],[0,3.13,1.94,0,1.35]]){
 test('HD7 radial sauna · '+yaw+' · '+w,t=>{
  const s=sector(yaw,r,w,shift,d);
  assert.ok(s);
  const q=saunaLocal(s),g=saunaGeometry(s);
  assert.deepEqual(s.shape,g.floor);
  assert.ok(s.area>s.w*s.d&&s.depth>s.d);
  assert.ok(s.section.peak>s.h+.3&&q.outer.length>6);
  assert.ok(g.skin.some(o=>o.role==='crown'&&o.cut));
  assert.ok(g.skin.every(o=>o.kind!=='glass'));
  const lights=g.panels.filter(p=>p.kind==='glass');
  assert.equal(lights.length,1);
  const [a,b]=lights[0].shape;
  assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-.28)<1e-6);
  assert.ok(Math.abs(s.glassArea-(.8+.28)*(lights[0].hi-lights[0].lo))<1e-6);
  assert.ok(s.glassArea<s.glassBefore*.25);
  assert.equal(s.leafCount,w>=2.5?1:2);
  assert.equal(g.leaves.length,s.leafCount);
  assert.ok(g.seats.every(p=>pointInside(g.benches[0],...p)));
  assert.deepEqual(saunaGeometry(structuredClone(s)).benches,g.benches);
  for(const u of [-.155,0,.155])for(let i=0;i<=30;i++)
   assert.ok(!saunaTouch(s,...map(s,u,(q.z+.65)*i/30)),'usable width at '+u+','+i);
  assert.ok(saunaTouch(s,...map(s,0,q.track),.24,0));
  const {eye,target}=saunaView(s);
  assert.ok(!saunaTouch(s,eye[0],eye[2])&&pointInside(g.benches[0],target[0],target[2]));
  const root=saunaModule(s),m=new T.Matrix4(),v=new T.Vector3();
  t.after(()=>release(root));
  let count=0,calls=0;
  root.traverse(o=>{
   if(!o.isMesh)return;
   calls++;
   const {position:p,normal:n}=o.geometry.attributes;
   assert.match(o.geometry.name,/^Sculta · /);
   for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
    if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.identity();
    m.premultiply(o.matrixWorld);
    count+=p.count/3;
    for(let j=0;j<p.count;j++){
     const {x,y,z}=v.fromBufferAttribute(p,j).applyMatrix4(m);
     const [a,b]=map(s,x,z);
     if(!(y>=0&&y<=s.section.peak+.0001&&atHeight(a,y,b)))
      assert.fail((o.name||o.geometry.name)+' outside at '+[x,y,z].join(','));
     if(y>.015&&y<2&&z>-.2399&&Math.abs(x)<.39999)
      assert.fail((o.name||o.geometry.name)+' blocks entrance');
     if(!(Math.abs(v.fromBufferAttribute(n,j).length()-1)<1e-5))assert.fail('bad normal '+o.name);
    }
   }
  });
  t.diagnostic(count+' triangles · '+calls+' meshes · '+s.area.toFixed(2)+' m²');
  assert.ok(calls<=25&&count<28500);
  assert.ok(q.ceiling&&q.ceiling.under>q.head);
  assert.ok(q.ceiling.under-q.tops[0]>=1.1&&q.ceiling.under-q.tops[0]<=1.2);
  assert.ok(q.ceiling.volume>0&&q.ceiling.above>0);
  assert.ok(q.ceiling.volume<q.ceiling.gross&&q.ceiling.above+q.ceiling.volume<q.ceiling.gross);
  for(const [x,z] of [[0,0],...q.seats]){
   const cast=new T.Raycaster(new T.Vector3(x,1.63,z),new T.Vector3(0,1,0));
   const first=cast.intersectObject(root,true)[0];
   assert.ok(first&&Math.abs(first.point.y-q.ceiling.under)<.008,'low continuous lid over the bench');
  }
  const ray=x=>new T.Raycaster(new T.Vector3(x,1.38,q.z+.42),new T.Vector3(0,0,-1),0,q.z+.42);
  for(const amount of [1,0,.5,1]){
   setSaunaOpen(root,amount);root.updateMatrixWorld(true);
   for(const x of [-.39,-.07,0,.07,.39]){
    const shut=s.leafCount===1?x>=amount*.8-.4:Math.abs(x)>=amount*.4;
    assert.equal(ray(x).intersectObject(root,true).length>0,shut);
    assert.equal(saunaTouch(s,...map(s,x,q.track),.00001,amount),shut);
   }
  }
  root.position.set(s.x,0,s.z);root.rotation.y=yaw;root.userData.kind='sauna';
  const layer=new T.Group();layer.add(root);
  const stage={cam:new T.PerspectiveCamera(),r:{shadowMap:{}}};
  const visitor=saunaVisit(stage,{...plan,best:{sauna:s}},{},{activities:layer},()=>{});
  const aim=(x,z)=>{
   const [u,v]=map(s,x,z),[a,b]=map(s,0,q.track);
   stage.cam.position.set(u,1.49,v);stage.cam.lookAt(a,1.26,b);return visitor.pick();
  };
  assert.ok(aim(0,q.z+.65)&&aim(0,.12));
  assert.ok(!aim(s.w*.96,.05));
  visitor.dispose();
 });
}
test('a reservation outside the clear dome cannot manufacture a sector',()=>{
 assert.equal(sector(0,5.25,2.3,0),null);
});
