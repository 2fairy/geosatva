import * as T from 'three';
import {clip} from './room-envelope.js';

// A 6 mm bent plywood back along the actual panel fan. Leave its outer
// face on the lining and shorten the returns by precisely the same amount.
// The front rim of a vaulted head tapers to zero at the fixed valance.
export const plywood=.006;
export function scribedBack(root,local,l,r,lo,hi,front,color,name){
 const volume=local(l,r,lo,hi,front);
 const {position:p,normal:n}=volume.attributes,points=[],edges=new Map();
 const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i)];
 const inside=([x,y,z])=>[x,y,Math.min(front,z+plywood)];
 const id=v=>v.map(x=>Math.round(x*1e6)).join('/');
 const triangle=new T.Triangle();
 const face=(a,b,c)=>{
  triangle.a.fromArray(a);triangle.b.fromArray(b);triangle.c.fromArray(c);
  if(triangle.getArea()>1e-12)points.push(...a,...b,...c);
 };
 function skin(ring){
  for(let i=2;i<ring.length;i++){
   const a=ring[0],b=ring[i-1],c=ring[i];
   face(a,b,c);
   face(inside(a),inside(c),inside(b));
  }
  for(let i=0;i<ring.length;i++){
   const u=ring.at(i-1),v=ring[i];
   if(id(u)===id(v))continue;
   const key=[id(u),id(v)].sort().join(':');
   if(edges.has(key))edges.delete(key);
   else edges.set(key,[u,v]);
  }
 }
 const bevel=front-plywood;
 for(let i=0;i<p.count;i+=3){
  // Front is +Z. End cuts are parallel to X or Y, leaving only
  // triangles of the original lining facing the back of the unit.
  if(!(n.getZ(i)<-1e-5))continue;
  const tri=[vertex(i),vertex(i+1),vertex(i+2)];
  // Split before offsetting. Clamping only the vertices would taper
  // the entire panel fan and leave daylight behind the fixed dividers.
  if(tri.some(q=>q[2]<bevel)&&tri.some(q=>q[2]>bevel)){
   skin(clip(tri,2,bevel,-1));skin(clip(tri,2,bevel,1));
  }else skin(tri);
 }
 volume.dispose();
 if(!points.length)return;
 for(const [a,b] of edges.values()){
  const c=inside(a),d=inside(b);
  if(c[2]-a[2]>1e-6)face(b,a,c);
  if(d[2]-b[2]>1e-6)face(b,c,d);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geometry.computeVertexNormals();
 const panel=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.73}));
 panel.name=name;panel.castShadow=panel.receiveShadow=true;
 panel.userData.finish='WOOD';panel.userData.skipDensity=true;
 root.add(panel);
}
