// Positive-volume intersections between finished convex pieces, in metres.
// A common boundary within one micrometre counts as contact.
import {sub,cross,dot,mag,mul,dist} from './geometry.js';
const eps=1e-6;
function direction(pool,v){const n=mag(v);if(n<1e-12)return;const u=mul(v,1/n);
 if(!pool.some(p=>Math.abs(dot(u,p))>1-1e-12))pool.push(u)}
function cell(faces){
 const points=[],axes=[],edges=[];
 for(const face of faces){
  for(const [i,p] of face.entries()){
   if(!points.some(q=>dist(p,q)<1e-10))points.push(p);
   direction(edges,sub(face[(i+1)%face.length],p));
  }
  for(let i=1;i<face.length-1;i++){const n=cross(sub(face[i],face[0]),sub(face[i+1],face[0]));if(mag(n)>1e-12){direction(axes,n);break}}
 }
 return {points,edges,axes}
}
const bounds=pts=>[0,1,2].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
function overlaps(a,b){return a.every(([lo,hi],i)=>Math.min(hi,b[i][1])-Math.max(lo,b[i][0])>eps)}
function overlapOnAxis(a,b,u){let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;
 for(const p of a.points){const d=dot(p,u);a0=Math.min(a0,d);a1=Math.max(a1,d)}
 for(const p of b.points){const d=dot(p,u);b0=Math.min(b0,d);b1=Math.max(b1,d)}
 return Math.min(a1,b1)-Math.max(a0,b0)>eps
}
function intersect(a,b){
 for(const u of [...a.axes,...b.axes])if(!overlapOnAxis(a,b,u))return false;
 for(const x of a.edges)for(const y of b.edges){const n=cross(x,y),l=mag(n);if(l>1e-10&&!overlapOnAxis(a,b,mul(n,1/l)))return false}
 return true
}
export function otherRailIntersections(rails,solids){
 const items=[];for(const [i,s] of solids.entries())if(s.valid&&s.pieces?.length){
 const pts=s.surfaces.flat();if(pts.length)items.push({i,b:bounds(pts),pieces:s.pieces})}
 items.sort((p,q)=>p.b[0][0]-q.b[0][0]);const pairs=[];
 for(const [k,p] of items.entries()){for(let j=k+1;j<items.length;j++){const q=items[j];if(q.b[0][0]>=p.b[0][1]-eps)break;
 if(!overlaps(p.b,q.b))continue;
 const r=rails[p.i],s=rails[q.i];if([r.a,r.b].some(a=>[s.a,s.b].some(b=>dist(a,b)<eps)))continue;
 p.cells??=p.pieces.map(cell);q.cells??=q.pieces.map(cell);
 if(p.cells.some(a=>q.cells.some(b=>intersect(a,b))))pairs.push([p.i,q.i]);
 }}return pairs
}
