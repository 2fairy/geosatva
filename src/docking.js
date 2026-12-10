// Rigid, upright docking in metres. Only two congruent, opposite loops may open.
import {add,sub,dot,dist,mean} from './geometry.js';
import {fallbackPlacement} from './portal-fit.js';
const EPS=1e-7,CLEAR=.15,RAD=Math.PI/180;
export const defaultBearing={right:0,front:90,left:180,back:-90};
const turn=([x,y,z],a)=>[Math.cos(a)*x-Math.sin(a)*z,y,Math.sin(a)*x+Math.cos(a)*z];
const angle=n=>Math.atan2(n[2],n[0]);
const shift=(p,d)=>[p[0]+d.x,p[1]+d.y,p[2]+d.z];
const floor=d=>d.local.floor.map(p=>shift(p,d));
export const ports=local=>local.faces.map((f,i)=>({...f,i})).filter(f=>f.kind==='half'||(local.system&&f.p.filter(p=>Math.abs(p[1])<EPS).length===2));
function rotated(local,a){return {...local,floor:local.floor.map(p=>turn(p,a)),faces:local.faces.map(f=>({...f,n:turn(f.n,a),p:f.p.map(p=>turn(p,a))}))}}
// Opposing winding, cyclic starting corner. Comparing every corner disallows
// both one-edge contact and non-congruent, equal-perimeter outlines.
export function loopError(a,b){
 if(a.length!==b.length)return Infinity;
 return Math.min(...a.map((_,k)=>Math.max(...a.map((p,i)=>dist(p,b[(k-i+a.length)%a.length])))))
}
// Signed separating-axis gap for convex footprints. Positive means disjoint.
export function planGap(a,b){
 let best=-Infinity;
 for(const p of [a,b])for(let i=0;i<p.length;i++){
 const e=sub(p[(i+1)%p.length],p[i]),len=Math.hypot(e[0],e[2]);if(len<EPS)continue;
 const n=[-e[2]/len,0,e[0]/len],A=a.map(p=>dot(p,n)),B=b.map(p=>dot(p,n));
 best=Math.max(best,Math.min(...A)-Math.max(...B),Math.min(...B)-Math.max(...A))}
 return best
}
export function facePairs(a,b){
 const pairs=[];for(const f of ports(a.local))for(const g of ports(b.local)){
 if(dot(f.n,g.n)>-1+1e-10)continue;
 const e=loopError(f.p.map(p=>shift(p,a)),g.p.map(p=>shift(p,b)));
 if(e<EPS)pairs.push({a:a.id,b:b.id,fa:f.i,fb:g.i,error:e})}
 return pairs
}
export function placeSide(parent,part,placed,bearing){
 const theta=bearing*RAD,dir=[Math.cos(theta),0,Math.sin(theta)];
 const A=ports(parent.local).filter(f=>dot(f.n,dir)>.65),B=ports(part.local),candidates=[];
 for(const a of A)for(const b of B){
 const yaw=Math.atan2(Math.sin(angle(a.n)+Math.PI-angle(b.n)),Math.cos(angle(a.n)+Math.PI-angle(b.n)));
 const target=a.p.map(p=>shift(p,parent)),ring=b.p.map(p=>turn(p,yaw)),offset=sub(mean(target),mean(ring));offset[1]=parent.y;
 const error=loopError(target,ring.map(p=>add(p,offset)));if(error>=EPS)continue;
 candidates.push({yaw,offset,a,b,alignment:Math.round(dot(dir,a.n)*1e9),error})
 }
 candidates.sort((a,b)=>b.alignment-a.alignment||Math.abs(a.yaw)-Math.abs(b.yaw)||a.a.i-b.a.i||a.b.i-b.b.i);
 for(const {yaw,offset,a} of candidates){
 const [x,y,z]=offset,d={...part,x,y,z,local:rotated(part.local,yaw),joint:'joined',actualBearing:angle(a.n)/RAD};
 const F=floor(d);
 if(placed.every(other=>{if(other===parent||other.y>=d.y+d.h-EPS||d.y>=other.y+other.h-EPS)return true;
 const gap=planGap(F,floor(other));return gap>EPS||(gap>=-EPS&&facePairs(d,other).length>0)}))return d
 }
 const adapted=fallbackPlacement(parent,part,placed,bearing);
 if(adapted)return adapted;
 // No insertion and no scattered missing cells. Place the intact shell clear
 // of all footprints met along the chosen ray, including non-parent domes.
 const section=placed.filter(d=>d.y<parent.y+part.h-EPS&&d.y+d.h>parent.y+EPS);
 const tangent=[-dir[2],0,dir[0]],base=part.local.floor.map(p=>add(p,[parent.x,0,parent.z]));
 const interval=(p,n)=>{const a=p.map(v=>dot(v,n));return [Math.min(...a),Math.max(...a)]};
 const [low,high]=interval(base,tangent);let advance=0;
 for(const other of section){const F=floor(other),[lo,hi]=interval(F,tangent);if(hi<low-CLEAR||lo>high+CLEAR)continue;
 advance=Math.max(advance,interval(F,dir)[1]-interval(base,dir)[0]+CLEAR)}
 return {...part,x:parent.x+advance*dir[0],y:parent.y,z:parent.z+advance*dir[2],joint:candidates.length?'blocked':'mismatch'}
}

import {solveDepths} from "./depth-joint.js";
export const applyJointDepths=parts=>solveDepths(parts,facePairs,planGap);
