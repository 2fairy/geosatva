import {add,sub,mul,dot,cross,mag,dist} from './geometry.js';

// The caller provides convex closed solids in metres, with outward face
// normals and winding. Exposed polygons inherit the original face identity.
const EPS=1e-8;
const AXES=[0,1,2];

function bounds(points){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const p of points)for(let k=0;k<3;k++){
  min[k]=Math.min(min[k],p[k]);
  max[k]=Math.max(max[k],p[k]);
 }
 return {min,max}
}
function meet(a,b){
 return AXES.every(i=>a.min[i]<=b.max[i]+EPS&&b.min[i]<=a.max[i]+EPS)
}
function signedDistance(point,{n,origin}){
 return n[0]*(point[0]-origin[0])+n[1]*(point[1]-origin[1])+n[2]*(point[2]-origin[2])
}
function split(ring,plane){
 const values=ring.map(p=>{
  const distance=signedDistance(p,plane);
  return Math.abs(distance)<=EPS?0:distance
 });
 if(values.every(x=>x<=0))return [ring,[]];
 if(values.every(x=>x>=0))return [[],ring];
 const inside=[],outside=[];
 for(const [i,p] of ring.entries()){
  const j=(i+1)%ring.length,v=values[i],w=values[j];
  if(v<=0)inside.push(p);
  if(v>=0)outside.push(p);
  if(v*w<0){
   const q=add(p,mul(sub(ring[j],p),v/(v-w)));
   inside.push(q);
   outside.push(q);
  }
 }
 const clean=polygon=>polygon.filter((p,i)=>dist(p,polygon[(i+1)%polygon.length])>EPS*.1);
 return [clean(inside),clean(outside)]
}
function areaExists(ring){
 if(ring.length<3)return false;
 const a=ring[0];
 for(let i=1;i<ring.length-1;i++){
  if(mag(cross(sub(ring[i],a),sub(ring[i+1],a)))>EPS*EPS)return true;
 }
 return false
}
// Subtract a convex solid from a convex polygon by successively peeling off
// the disjoint pieces that first leave one of its half-spaces. Shared edges
// between these pieces cancel later because the source face has one key.
function subtract(ring,source,solid,keepCoplanar){
 const cutters=[];
 for(const plane of solid.planes){
  let positive=0,negative=0;
  for(const p of ring){
   const d=signedDistance(p,plane);
   if(d>EPS)positive++;
   if(d<-EPS)negative++;
  }
  if(positive&&!negative)return [ring]; // Separated or tangent along an edge.
  if(!positive&&!negative){
   if(keepCoplanar&&dot(source.n,plane.n)>1-1e-12)return [ring];
  }else if(positive)cutters.push(plane);
 }
 if(!cutters.length)return [];

 let rest=ring;
 const pieces=[];
 for(const plane of cutters){
  const [inside,outside]=split(rest,plane);
  if(!areaExists(inside))return [ring]; // No positive-area intersection.
  if(areaExists(outside))pieces.push(outside);
  rest=inside;
 }
 return pieces
}

export function freeUnionCells(source){
 const solids=source.filter(faces=>faces.length).map(faces=>({
  faces,planes:faces.map(f=>({origin:f.p[0],n:f.n})),
  box:bounds(faces.flatMap(f=>f.p))
 }));
 const exterior=[];
 for(const [i,solid] of solids.entries()){
  const neighbours=solids.map((other,j)=>({other,j}))
   .filter(({other,j})=>j!==i&&meet(solid.box,other.box));
  for(const f of solid.faces){
   const box=bounds(f.p);
   let pieces=[f.p];
   for(const {other,j} of neighbours){
    if(!meet(box,other.box))continue;
    pieces=pieces.flatMap(p=>subtract(p,f,other,i<j));
    if(!pieces.length)break;
   }
   for(const p of pieces)exterior.push(p===f.p?f:{...f,p,trimmed:true});
  }
 }
 return exterior
}
