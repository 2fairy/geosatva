import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gardenFrame} from '../src/space-garden-frame.js';

function ring(radius,y,angle){
 const points=Array.from({length:6},(_,i)=>{
  const a=angle+i*Math.PI/3;
  return [radius*Math.sin(a),radius*Math.cos(a)];
 });
 return {points,y};
}
function segment(a,b){
 const [x,y,z]=a,[u,v,w]=b,dx=u-x,dz=w-z,length=Math.hypot(dx,v-y,dz);
 return {length,center:new T.Vector3((x+u)/2,(y+v)/2+.025,(z+w)/2),
  axis:new T.Vector3(dx,v-y,dz).normalize(),distance(p){
   const k=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
   return (p.x-x-dx*k)**2+(p.z-z-dz*k)**2;
  }};
}
function inspect(g){
 const root=gardenFrame(g),outer=g.rings[0],last=g.rings.at(-1),support=g.feet.map(i=>outer.points[i]);
 const at=(r,i)=>[r.points[i][0],r.y,r.points[i][1]],members=[];
 for(const r of g.rings)for(let i=0;i<6;i++)members.push(segment(at(r,i),at(r,(i+1)%6)));
 if(outer!==last)for(let i=0;i<6;i++)members.push(segment(at(outer,i),at(last,i)));
 const m=new T.Matrix4(),p=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3(),shoes=new Set();
 let calls=0,triangles=0,top=0;
 root.updateMatrixWorld(true);
 try{
  assert.ok(root.isGroup);
  root.traverse(o=>{
   if(!o.isMesh)return;
   assert.ok(o.isInstancedMesh);
   assert.match(o.geometry.name,/^Sculta/);
   const pos=o.geometry.attributes.position;
   calls++;triangles+=o.count*pos.count/3;
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m);m.premultiply(o.matrixWorld);
    assert.ok(m.determinant()>0);
    v.setFromMatrixPosition(m);axis.setFromMatrixColumn(m,2);
    for(const beam of members)if(v.distanceTo(beam.center)<1e-5&&axis.length()>beam.length-.1&&
     Math.abs(axis.clone().normalize().dot(beam.axis))>.99999)beam.found=true;
    for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(m);
     top=Math.max(top,p.y);
     if(!(p.y>=-1e-6&&p.y<=last.y+.180001))assert.fail('height '+p.toArray());
     if(p.y<outer.y-1e-6){
      const nearest=support.findIndex(([x,z])=>Math.max(Math.abs(p.x-x),Math.abs(p.z-z))<=.098001);
      if(nearest<0)assert.fail('outside post '+p.toArray());
      if(p.y<1e-6)shoes.add(nearest);
     }else if(!members.some(q=>q.distance(p)<.100001**2))assert.fail('outside bridge '+p.toArray());
    }
   }
  });
  assert.equal(shoes.size,3);
  assert.ok(top>last.y+.14);
  assert.ok(calls>0&&calls<=18);
  assert.ok(members.every(q=>q.found),'every lower rail must pass through the suspension axis');
  assert.equal(root.userData.triangles,triangles);
 }finally{
  root.traverse(o=>{if(o.isMesh){o.dispose();o.geometry.dispose();o.material.dispose()}});
 }
}
test('one ring keeps both tripod orientations inside the reserved posts and open centre',()=>{
 inspect({rings:[ring(.82,3,0)],feet:[0,2,4]});
 inspect({rings:[ring(2.25,3.9,.61)],feet:[1,3,5]});
});
test('sloping bridges link corresponding vertices without raising the highest node',()=>{
 inspect({rings:[ring(2.25,3.9,-.47),ring(.72,5.26,-.47)],feet:[1,3,5]});
 inspect({rings:[ring(1.47,3,1.05),ring(1.28,3.84,1.05)],feet:[0,2,4]});
});
