// Axis dimensions in metres. A docking plane stays pointwise fixed. A positive
// homography denominator preserves convexity, straight edges and planar panels.
import {add,sub,mul,dot,cross,unit,mean,dist} from './geometry.js';
const eps=1e-7;
const xyz=d=>[d.x,d.y,d.z];
const floor=d=>d.local.floor.map(p=>add(p,xyz(d)));
const clampDepth=v=>Number.isFinite(v)?Math.max(0,v):0;
function dimensions(d){
 const p=d.local.faces.flatMap(f=>f.p);
 const extent=i=>{let lo=Infinity,hi=-Infinity;for(const v of p){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return hi-lo};
 return {w:extent(0),h:extent(1),l:extent(2)}
}
function mapping(anchor,n,span,withdraw,taper){
 const scale=1-withdraw/span,k=taper?(1/scale-1)/span:0;
 return {den:p=>1+k*dot(sub(p,anchor),n),at:p=>{
  const r=sub(p,anchor),s=dot(r,n),den=1+k*s;
  if(den<.15)return null;
  return add(anchor,mul(add(r,mul(n,taper?0:(scale-1)*s)),1/den))
 }}
}
function transform(d,mapping){
 const T=mapping.at;
 const old=xyz(d),off=T(old);if(!off)return null;
 const localPoint=p=>{const q=T(add(p,old));return q&&sub(q,off)};
 const faces=[];
 for(const face of d.local.faces){
  const p=face.p.map(localPoint);if(p.includes(null))return null;
  // Outward area normal from existing winding; do not assume three consecutive
  // cut points are non-collinear.
  const norm=p.reduce((s,v,i)=>add(s,cross(sub(v,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]);
  faces.push({...face,p,n:unit(norm)})
 }
 const rim=d.local.floor.map(localPoint);if(rim.includes(null))return null;
 const [x,y,z]=off,local={...d.local,floor:rim,faces};
 return measuredPart({...d,x,y,z,local})
}
export function measuredPart(part){
 const local={...part.local},faces=local.faces;
 if(local.meshInfo){
  const lengths=faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
  if(lengths.length){const min=lengths[0],max=lengths.at(-1),target=local.meshInfo.target,mid=(lengths.length-1)/2;
  local.meshInfo={...local.meshInfo,min,max,median:(lengths[Math.floor(mid)]+lengths[Math.ceil(mid)])/2,maxDeviation:Math.max(1-min/target,max/target-1)}}
 }
 const assembledDimensions=dimensions(part);return {...part,local,assembledDimensions,h:assembledDimensions.h}
}
// Kept injectable to avoid a circular import with the docking solver.
export function solveDepths(input,facePairs,planGap){
 let out=input.map(d=>({...d,assembledDimensions:dimensions(d),jointDepth:{requested:clampDepth(d.depth),applied:0,max:0}}));
 for(let ix=1;ix<out.length;ix++){
  const child=out[ix];if(child.joint!=='joined')continue;
  const pi=out.findIndex(d=>d.id===child.parent),parent=out[pi],j=facePairs(parent,child)[0];if(!j)continue;
  const f=parent.local.faces[j.fa],n=unit([f.n[0],0,f.n[2]]),anchor=add(mean(f.p),xyz(parent));anchor[1]=parent.y;
  const extent=(d,sign)=>Math.max(...floor(d).map(p=>sign*dot(sub(p,anchor),n)));
  const L=extent(child,1),P=extent(parent,-1),pair=out.length===2;
  // Leave at least 30% of each affected shell's projected depth. Independent
  // of mechanical strength; this is a geometric distortion limit.
  const max=.70*(pair?Math.min(P,L):L),requested=child.jointDepth.requested;
  const meta=child.jointDepth;meta.max=max;
  if(!requested||max<eps)continue;
  const moving=new Set([child.id]);for(const d of out)if(moving.has(d.parent))moving.add(d.id);
  const target=Math.min(max,requested),affected=d=>moving.has(d.id)||(pair&&d.id===parent.id);
  function tryMove(amount,taper){
   const maps=new Map(),parts=[];
   for(const d of out){
    if(!affected(d)){parts.push(d);continue}
    let map;
    if(d.id===parent.id)map=mapping(anchor,mul(n,-1),P,amount/2,false);
    else if(d.id===child.id)map=mapping(anchor,n,L,pair?amount/2:amount,taper);
    else {
     const oldParent=out.find(p=>p.id===d.parent),carry=maps.get(d.parent);
     const port=d.joint==='joined'&&facePairs(oldParent,d)[0];
     if(!port){map=carry}
     else {
      // Only carry the change of the shared opening into a descendant. Along
      // its own depth, the next dome retains the original metre at the port.
      const f=oldParent.local.faces[port.fa],a=add(mean(f.p),xyz(oldParent)),u=unit([f.n[0],0,f.n[2]]);
      const normal=parts.find(p=>p.id===d.parent).local.faces[port.fa].n,v=unit([normal[0],0,normal[2]]);
      const project=p=>sub(p,mul(u,dot(sub(p,a),u))),q=carry.den(a);
      map={den:p=>carry.den(project(p)),at:p=>{
       const foot=project(p),base=carry.at(foot),den=carry.den(foot);
       return base&&den>.15?add(base,mul(v,dot(sub(p,a),u)*q/den)):null
      }}
     }
    }
    maps.set(d.id,map);
    const changed=transform(d,map);if(!changed)return null;parts.push(changed)
   }
   // A stacked preview is kept level on its own storey. A projective
   // deformation of an elevated base would incline the floor.
   if(taper&&parts.some(d=>affected(d)&&Math.abs(d.y-parent.y)>eps))return null;
   const floors=parts.map(floor);
   for(let i=1;i<parts.length;i++)for(let k=0;k<i;k++){
    const a=parts[i],b=parts[k];if(!affected(a)&&!affected(b))continue;
    if(a.y>=b.y+b.h-eps||b.y>=a.y+a.h-eps)continue;
    const gap=planGap(floors[i],floors[k]);if(gap< -eps)return null;
    const attached=a.parent===b.id&&a.joint==='joined';
    if(attached||gap<eps){
     const sockets=gap<=eps&&facePairs(a,b).length>0;
     if(!sockets)return null
    }
   }return parts
  }
  let applied=target,next=tryMove(target,false)||tryMove(target,true);
  if(!next){let lo=0,hi=target;for(let i=0;i<16;i++){
   const mid=(lo+hi)/2,trial=tryMove(mid,false)||tryMove(mid,true);
   if(trial){lo=mid;next=trial}else hi=mid
  }applied=lo;meta.max=lo}
  if(next){out=next;out[ix].jointDepth={...meta,applied}}
 }return out
}
