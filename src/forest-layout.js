import {Box3,Matrix4,Vector2} from 'three';
import {contains} from './deck.js';
import {relief} from './terrain.js';
import sample from './forest-sample.js';

// Approximate plan envelopes in metres, including room for branches over the deck edge.
const radii={T11:1.9,T12:2.1,T13:1.4,T01:2,T02:2,T03:1.5,
 R06:1.37,R07:.67,R08:1.39,W07:1.82,G09:.42,G10:.56,G11:.72};

// Use entry-local bounds so that a diagonal ramp does not clear a large
// axis-aligned rectangle of forest. Include free space at the foot of the ramp.
function approach(entry){
 if(!entry)return null;
 const bounds=new Box3();
 function collect(node,parent){
  if(node.matrixAutoUpdate)node.updateMatrix();
  const matrix=new Matrix4().multiplyMatrices(parent,node.matrix);
  if(node.geometry){
   if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
   bounds.union(node.geometry.boundingBox.clone().applyMatrix4(matrix));
  }
  for(const child of node.children)collect(child,matrix);
 }
 for(const child of entry.children)collect(child,new Matrix4());
 if(bounds.isEmpty())return null;
 const {min,max}=bounds;
 const heading=-entry.rotation.y,origin=new Vector2(entry.position.x,entry.position.z);
 return [[min.x,min.z],[max.x,min.z],[max.x,max.z+1.5],[min.x,max.z+1.5]]
  .map(([x,z])=>new Vector2(x,z).rotateAround(new Vector2(),heading).add(origin));
}

export function forestClearance(plans=[],entry){
 const rings=[...plans.flatMap(p=>[p.rim,p.ring]),approach(entry)].filter(r=>r?.length>=3);
 const zones=rings.map(ring=>({
  ring,edges:ring.map((a,i)=>{
   const b=ring[(i+1)%ring.length],dx=b.x-a.x,dz=b.y-a.y;
   return {a,dx,dz,lengthSq:dx*dx+dz*dz||1};
  })
 }));
 return (x,z,radius=0)=>{
  const limit=(radius+.32)**2;
  for(const {ring,edges} of zones){
   if(contains(ring,{x,y:z}))return false;
   for(const {a,dx,dz,lengthSq} of edges){
    const u=x-a.x,v=z-a.y,t=Math.max(0,Math.min(1,(u*dx+v*dz)/lengthSq));
    if((u-t*dx)**2+(v-t*dz)**2<limit)return false;
   }
  }
  return true;
 };
}

export function forestLayout(plans,entry){
 const free=forestClearance(plans,entry);
 const rows=sample.map(([id,familyId,x,z,rotation,scale,variant])=>({id,familyId,x,z,rotation,scale,variant}));
 const pending=[],fixed=[];
 const radius=d=>radii[d.familyId]*d.scale;
 const clearance=d=>radius(d)+(d.familyId.startsWith("T")?4.8:0);
 for(const d of rows)(free(d.x,d.z,clearance(d))?fixed:pending).push(d);
 // Search from the original point with an independent angular phase per ID.
 // Camera, time, terrain height and ordering of the deck loops never seed the search.
 for(const d of pending){
  let hash=0;
  for(const c of d.id)hash=Math.imul(hash^c.charCodeAt(0),16777619);
  const r=radius(d),phase=hash*2**-31*Math.PI;
  for(let i=1;i<=360;i++){
   const distance=.4+i*.095,angle=phase+i*2.39996323;
   const x=d.x+distance*Math.cos(angle),z=d.z+distance*Math.sin(angle);
   if(x*x+z*z>65**2||!free(x,z,clearance(d)))continue;
   if(fixed.some(p=>(p.x-x)**2+(p.z-z)**2<(.64*(radius(p)+r))**2))continue;
   d.x=x;d.z=z;fixed.push(d);break;
  }
 }
 const retained=new Set(fixed);
 return rows.filter(d=>retained.has(d)).map(d=>({...d,y:relief(d.x,d.z)}));
}
