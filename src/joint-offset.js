// Tangential movement in metres. A shear fixes the whole portal plane and
// preserves planar modules and the ground. A closed courtyard moves together.
import {add,sub,mul,dot,unit,mean} from './geometry.js';
import {facePairs,planGap} from './docking.js';
import {measuredPart} from './depth-joint.js';

const eps=1e-7;
const origin=p=>[p.x,p.y,p.z];
const floor=p=>p.local.floor.map(v=>add(v,origin(p)));
const heightOverlap=(a,b)=>a.y<b.y+b.h-eps&&b.y<a.y+a.h-eps;
function shear(part,n,t,pivot,k){
 const o=origin(part),map=v=>add(v,mul(t,k*dot(v,n)));
 const [x,y,z]=add(o,mul(t,k*dot(sub(o,pivot),n)));
 const local={...part.local,floor:part.local.floor.map(map),faces:part.local.faces.map(f=>({...f,
  p:f.p.map(map),n:unit(sub(f.n,mul(n,k*dot(f.n,t))))}))};
 return measuredPart({...part,local,x,y,z})
}
function contacts(parts){
 const edges=[];
 for(const [i,p] of parts.entries())for(const q of parts.slice(0,i)){
  if(!heightOverlap(p,q)||Math.abs(planGap(floor(p),floor(q)))>eps)continue;
  for(const j of facePairs(p,q))edges.push(j)
 }
 return edges
}
function connected(edges,id,skip){
 const seen=new Set([id]);for(let count=-1;count!==seen.size;){
  count=seen.size;
  for(const j of edges)if(j!==skip&&(seen.has(j.a)||seen.has(j.b))){seen.add(j.a);seen.add(j.b)}
 }
 return seen
}
export function applyJointOffsets(initial){
 let parts=initial;
 for(let i=1;i<parts.length;i++){
  const child=parts[i],parent=parts.find(p=>p.id===child.parent);
  const request=Number.isFinite(child.offset)?child.offset:0;
  const j=child.joint==='joined'&&parent&&facePairs(child,parent)[0];
  if(!j){parts[i]={...child,jointOffset:{requested:request,applied:0,min:0,max:0}};continue}
  const face=parent.local.faces[j.fb],n=unit([face.n[0],0,face.n[2]]),t=[-n[2],0,n[0]];
  const anchor=add(mean(face.p),origin(parent));
  const reach=dot(sub(origin(child),anchor),n);
  const max=Math.floor(Math.max(0,reach)*.65*100)/100;
  let applied=Math.max(-max,Math.min(max,request)),shared=false;
  if(Math.abs(applied)>eps){
   const edges=contacts(parts),link=edges.find(e=>e.a===j.a&&e.b===j.b||e.b===j.a&&e.a===j.b);
   const moved=connected(edges,child.id,link);shared=moved.has(parent.id);
   // A loop cannot be moved on just one side while retaining its other portals.
   const pivot=shared?origin(parent):anchor;
   const distance=shared?dot(sub(origin(child),origin(parent)),n):reach;
   // A floating roof preview follows its supporting branch in plan.
   for(const p of parts)if(p.dir==='top'&&moved.has(p.parent))moved.add(p.id);
   function trial(amount){
    const result=parts.map(p=>moved.has(p.id)?shear(p,n,t,pivot,amount/distance):p);
    for(let a=1;a<result.length;a++)for(let b=0;b<a;b++){
     const p=result[a],q=result[b];if(moved.has(p.id)===moved.has(q.id)||!heightOverlap(p,q))continue;
     const gap=planGap(floor(p),floor(q));if(gap< -eps)return;
     if(gap<=eps&&!facePairs(p,q).length)return
    }
    return result
   }
   let next=trial(applied);
   if(!next){let lo=0,hi=1;for(let s=0;s<14;s++){const mid=(lo+hi)/2;if(trial(applied*mid))lo=mid;else hi=mid}
    applied*=lo;next=trial(applied)}
   if(next)parts=next;else applied=0
  }
  parts[i]={...parts[i],jointOffset:{requested:request,applied,min:-max,max,shared}}
 }
 return parts
}
