import {gardenPlan} from './garden-plan.js';
import {Box3,Matrix4,Vector2} from 'three';
import {contains} from './deck.js';
import {relief} from './terrain.js';
import sample from './forest-sample.js';
import {rng} from './poslesvet.js';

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

export function forestLayout(plans,entry,setting){
 const site=setting?null:gardenPlan(plans,entry),clear=forestClearance(plans,entry);
 const free=(x,z,r)=>clear(x,z,r)&&(!site||site.distance(x,z)>r*.7);
 const rows=sample.map(([id,familyId,x,z,rotation,scale,variant])=>({id,familyId,x,z,rotation,scale,variant}));
 if(setting){
  const kept=rows.filter(d=>{
   const tree=d.familyId.startsWith('T'),r=radii[d.familyId]*d.scale;
   if(!clear(d.x,d.z,r+(tree?2.4:0)))return false;
   if(setting.kind==='estate'&&tree&&d.x>setting.house.x-10&&d.x<setting.pond.x+12&&
      d.z>setting.house.z&&d.z<setting.view[2])return false;
   return setting.space(d.x,d.z)>r+(tree?1.5:0);
  });
  const random=rng(6134);
  for(const [i,[u,v]] of (setting.groves??[]).entries()){
   const camp=setting.kind==='camp';
   const x=u+(random()-.5)*(camp?.3:3),z=v+(random()-.5)*(camp?1.3:3);
   const scale=camp?.34+random()*.23:.48+random()*.32;
   const r=5*scale;
   if(Math.max(Math.abs(x),Math.abs(z))+r>65||!clear(x,z,r)||setting.space(x,z)<r)continue;
   if(kept.some(d=>Math.hypot(d.x-x,d.z-z)<r+radii[d.familyId]*d.scale))continue;
   kept.push({id:'grove-'+i,familyId:i%3?'T13':'T11',x,z,scale,rotation:random()*Math.PI*2,variant:i%2});
  }
  return kept.map(d=>({...d,y:setting.ground(d.x,d.z,relief(d.x,d.z))}));
 }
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

// The clearing owns a single set of rounded stones shared by the live
// renderer and PNG. Keep the original proxies for layout and footprints.
export const gardenStone=d=>d.familyId.startsWith('R')&&Math.hypot(d.x,d.z)<24;
