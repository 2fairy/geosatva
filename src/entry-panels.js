import {facadeProfile} from './facade-profile.js';
import * as T from './three-runtime.js';

// All coordinates are in the door's local frame, in metres.
export function panelSet(material,vertical=false){
 const faces=[];
 const edgeKey=(p,q)=>[p,q].map(v=>v.toArray().map(x=>Math.round(x*1e5)).join(',')).sort().join('/');
 const panels=new Map(),joints=new Map(),lines=[];
 function add(kind,a,b,c){
  const points=[a,b,c],area=new T.Triangle(a,b,c).getArea();
  if(area<1e-8)return;
  faces.push(points);
  const sides=points.map((p,i)=>p.distanceTo(points[(i+1)%3]));
  const angles=points.map((p,i)=>points[(i+1)%3].clone().sub(p).angleTo(points[(i+2)%3].clone().sub(p))*180/Math.PI);
  if(!panels.has(kind))panels.set(kind,{kind,area:0,triangles:[],edges:[]});
  const panel=panels.get(kind);
  panel.area+=area;
  panel.triangles.push({sides,angles,points:points.map(p=>p.toArray())});
  points.forEach((p,i)=>{
   const q=points[(i+1)%3],key=edgeKey(p,q);
   if(!joints.has(key))joints.set(key,{p,q,length:p.distanceTo(q),count:0,kinds:new Set()});
   joints.get(key).count++;joints.get(key).kinds.add(kind);
  });
 }
 function finish(parent,contact,innerTrim,showEdge){
  for(const {p,q,length,count,kinds} of joints.values()){
   if(count>1&&kinds.size===1)continue;
   for(const kind of kinds)panels.get(kind).edges.push({a:p.toArray(),b:q.toArray(),length});
  }
  const rings=faces.map(points=>{
   const borders=points.map((p,i)=>{
    const {count,kinds}=joints.get(edgeKey(p,points[(i+1)%3]));
    return (count===1||kinds.size>1)&&(!showEdge||showEdge(p,points[(i+1)%3]));
   });
   const n=new T.Triangle(...points).getNormal(new T.Vector3());
   if(!vertical&&n.y<0){n.negate();points.reverse();[borders[0],borders[1]]=[borders[1],borders[0]]}
   return {p:points.map(p=>p.toArray()),n:n.toArray(),borders,flush:contact&&points.map(p=>contact.has(p))};
  });
  const profile=facadeProfile(rings,new Set(),material);
  if(profile)parent.add(profile);
  if(innerTrim){
   const seams=facadeProfile(rings,new Set(),innerTrim,new Set(),[],true);
   if(seams)parent.add(seams);
  }
  // Project each face onto an orthonormal plane, at the same scale as
  // the wall. Coplanar triangles share axes and an origin.
  const {position}=parent.geometry.attributes,uv=[];
  for(let i=0;i<position.count;i+=3){
   const pts=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,i+j));
   const n=new T.Triangle(...pts).getNormal(new T.Vector3());
   const u=new T.Vector3(0,Math.abs(n.y)<.98?1:0,Math.abs(n.y)<.98?0:1).cross(n).normalize();
   const v=n.clone().cross(u);
   for(const p of pts)uv.push(p.dot(u)*1.6,p.dot(v)*1.6);
  }
  parent.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return {panels:[...panels.values()],area:[...panels.values()].reduce((s,p)=>s+p.area,0),lines};
 }
 return {add,finish,parts:()=>[...panels.values()]};
}
