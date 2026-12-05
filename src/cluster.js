// Rigid, ground-preserving placements. Geometry and residuals use mm; yaw uses degrees.
import {add,sub,dot,cross,mag,mul,dist,mean} from './geometry.js';
const rot=([x,y,z],r)=>[Math.cos(r)*x-Math.sin(r)*z,y,Math.sin(r)*x+Math.cos(r)*z];
const rad=Math.PI/180,quads=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
export function place(raw,pose){
 const {id,x,z,yaw,mirror}=pose,dir=([a,b,c])=>rot([mirror?-a:a,b,c],yaw*rad),pt=p=>add(dir(p),[x,0,z]);
 const map=new Map(),panels=raw.panels.map(f=>{
 const face={...f,n:dir(f.n),p:f.p.map(pt),center:pt(f.center),sectionVisible:f.center[2]<0,dome:id};
 face.boards=f.boards.map(b=>{const wb={...b,face,dome:id,uid:id+'/'+b.id,verts:b.verts.map(pt),u:dir(b.u),center:pt(b.center),mirrored:mirror};map.set(b,wb);return wb});return face});
 for(const [b,wb] of map)wb.peer=map.get(b.peer);
 return {...raw,panels,boards:raw.boards.map(b=>map.get(b)),floor:raw.floor.map(pt),pose};
}
export function alignment(a,b){
 const aa=a.verts,bb=b.verts;const diff=i=>[dist(aa[0],bb[i]),dist(aa[1],bb[1-i])];
 const d=diff(0),r=diff(1),rev=Math.max(...r)<Math.max(...d),ends=rev?r:d;
 return {reverse:rev,ends,error:Math.max(...ends),delta:Math.abs(a.long-b.long),angle:Math.acos(Math.min(1,Math.abs(dot(a.u,b.u))))/rad};
}
export function dock(fixed,moving,fixedPose,movingPose){
 const [a,b]=fixed.verts,[c,d]=moving.verts,mid=mean([a,b]),m=mean([c,d]),o=[movingPose.x,0,movingPose.z],candidates=[];
 for(const sign of [1,-1]){
 const u=sub(d,c),v=mul(sub(b,a),sign);
 const nonvert=Math.hypot(u[0],u[2])>1e-6&&Math.hypot(v[0],v[2])>1e-6;
 const ang=nonvert?Math.atan2(v[2],v[0])-Math.atan2(u[2],u[0]):Math.atan2(-fixed.face.n[2],-fixed.face.n[0])-Math.atan2(moving.face.n[2],moving.face.n[0]);
 const p=rot(sub(m,o),ang),x=mid[0]-p[0],z=mid[2]-p[2],yaw=((movingPose.yaw+ang/rad)%360+540)%360-180;
 const move=q=>add(rot(sub(q,o),ang),[x,0,z]);
 const error=alignment(fixed,{...moving,u:rot(moving.u,ang),verts:[move(c),move(d)]}).error;
 candidates.push({pose:{...movingPose,x,z,yaw},error,separation:Math.hypot(x-fixedPose.x,z-fixedPose.z)});
 }
 candidates.sort((a,b)=>Math.abs(a.error-b.error)>1e-6?a.error-b.error:b.separation-a.separation);
 return candidates[0].pose;
}
const ext=p=>[0,1,2].map(i=>{let lo=Infinity,hi=-Infinity;for(const q of p){lo=Math.min(lo,q[i]);hi=Math.max(hi,q[i])}return [lo,hi]});
const overlap=(a,b,t)=>a.every(([lo,hi],i)=>Math.min(hi,b[i][1])-Math.max(lo,b[i][0])>t);
function unique(a,v){const n=mag(v);if(n<1e-9)return;const u=mul(v,1/n);if(!a.some(p=>Math.abs(dot(u,p))>1-1e-10))a.push(u)}
function shapeAxes(p){const ds=[],ns=[];for(const [a,b,c,d] of quads){unique(ns,cross(sub(p[b],p[a]),sub(p[c],p[b])));for(const [i,j] of [[a,b],[b,c],[c,d],[d,a]])unique(ds,sub(p[i],p[j]))}return {ds,ns}}
const axesCache=new WeakMap(),axes=p=>{if(!axesCache.has(p))axesCache.set(p,shapeAxes(p));return axesCache.get(p)};
export function penetrates(p,q,tol=.1){
 const a=axes(p),b=axes(q),hasGap=n=>{let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;for(const x of p){const t=dot(x,n);amin=Math.min(amin,t);amax=Math.max(amax,t)}for(const x of q){const t=dot(x,n);bmin=Math.min(bmin,t);bmax=Math.max(bmax,t)}return Math.min(amax,bmax)-Math.max(amin,bmin)<=tol};
 if(a.ns.some(hasGap)||b.ns.some(hasGap))return false;
 for(const u of a.ds)for(const v of b.ds){const w=cross(u,v),n=mag(w);if(n>1e-8&&hasGap(mul(w,1/n)))return false}return true;
}
export function world(parts){
 const boards=parts.flatMap(p=>p.boards),panels=parts.flatMap(p=>p.panels),floors=parts.map(p=>p.floor),bounds=ext(panels.flatMap(f=>f.p));
 const groups=parts.map(p=>{const bs=p.boards.map(b=>({b,e:ext(b.verts)}));return {bs,e:ext(p.boards.flatMap(b=>b.verts).concat(p.floor))}});
 let collisions=0;const hitIds=new Set();for(let i=0;i<groups.length;i++)for(let j=0;j<i;j++){
 const a=groups[i],b=groups[j];if(!overlap(a.e,b.e,.1))continue;
 for(const x of a.bs)for(const y of b.bs)if(overlap(x.e,y.e,.1)&&penetrates(x.b.verts,y.b.verts)){collisions++;hitIds.add(x.b.uid);hitIds.add(y.b.uid)}
 }
 return {panels,boards,floors,parts,collisions,hitIds,bounds,center:bounds.map(([a,b])=>(a+b)/2),dim:Object.fromEntries(['w','h','l'].map((k,i)=>[k,(bounds[i][1]-bounds[i][0])/1000]))};
}
// Height of the first timber surface over the proposed foot, including other domes.
function verticalHit(x,z,boards){
 let h=Infinity,id=null;for(const b of boards)for(const [i,j,k,l] of quads)for(const [a,c,d] of [[i,j,k],[i,k,l]]){
 const A=b.verts[a],u=sub(b.verts[c],A),v=sub(b.verts[d],A),det=u[0]*v[2]-u[2]*v[0];if(Math.abs(det)<1e-8)continue;
 const tx=x-A[0],tz=z-A[2],s=(tx*v[2]-tz*v[0])/det,t=(u[0]*tz-u[2]*tx)/det;if(s< -1e-8||t< -1e-8||s+t>1+1e-8)continue;
 const y=A[1]+u[1]*s+v[1]*t;if(y>=-1e-6&&y<h){h=Math.max(0,y);id=b.uid}
 }return id?{h,id}:null;
}
export function centerPost(part,all){
 const {x,z}=part.pose;let node=null,score=Infinity;
 for(const b of part.boards)for(const [i,j] of [[0,3],[1,2]]){const p=mean([b.verts[i],b.verts[j]]);if(p[1]<part.dim.h*500)continue;
 const d=Math.hypot(p[0]-x,p[2]-z);if(d<score-1e-6){score=d;node=p}}
 if(!node)return null;const hit=verticalHit(node[0],node[2],all);if(!hit||hit.h<=1)return null;
 return {foot:[node[0],0,node[2]],top:[node[0],hit.h,node[2]],intended:node,offset:score,obstructed:node[1]-hit.h>1,contact:hit.id};
}
export function jointPost(a,b,all){
 if(!a||!b||alignment(a,b).error>1)return null;
 const i=a.verts[0][1]>=a.verts[1][1]?0:1,p=mean([a.verts[i],a.verts[i?2:3]]);
 if(p[1]<1)return null;const hit=verticalHit(p[0],p[2],all);if(!hit||hit.h<1)return null;
 return {foot:[p[0],0,p[2]],top:[p[0],hit.h,p[2]],intended:p,obstructed:p[1]-hit.h>1,contact:hit.id};
}
