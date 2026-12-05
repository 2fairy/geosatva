// An elevated dome sits on its whole basal polygon. All positions are in metres.
import {add,sub,mul,cross,unit,dist,mean,dot,mag} from './geometry.js';
import {planGap} from './docking.js';
import {freeUnionCells} from './free-union.js';
const eps=1e-7;
function face(points,inner,data){
 let p=points;
 const area=p.slice(1,-1).reduce((sum,q,i)=>add(sum,cross(sub(q,p[0]),sub(p[i+2],p[0]))),[0,0,0]);
 if(mag(area)<=eps**2)return null;
 let n=unit(area);
 if(dot(n,sub(inner,p[0]))>0){p=p.toReversed();n=mul(n,-1)}
 return {...data,p,n,kind:'transition'};
}
function collar(ring,lower,id,owners){
 const inside=mean([...ring,...lower]);
 const make=(p,s)=>face(p,inside,{id,owners,faceKey:'collar-'+owners.join('-')+'/'+s});
 return [make(ring,'top'),make(lower,'bottom'),...ring.map((p,i)=>{
  const j=(i+1)%ring.length;return make([lower[i],lower[j],ring[j],p],i);
 })];
}
function section(body,y,keepAbove){
 const sign=keepAbove?-1:1,cut=[],unique=[],height=p=>sign*(p[1]-y);
 for(const f of body){
  const values=f.p.map(height);
  if(values.every(d=>d>=-eps))continue;
  if(values.every(d=>d<=eps)){cut.push(f)}else{
   const p=[];
   for(const [i,a] of f.p.entries()){
    const j=(i+1)%f.p.length,b=f.p[j],s=values[i],t=values[j];
    if(s<=eps)p.push(a);
    if(s*t<0&&Math.abs(s)>eps&&Math.abs(t)>eps){const v=add(a,mul(sub(b,a),s/(s-t)));v[1]=y;p.push(v)}
   }
   if(p.length>=3)cut.push({...f,p,trimmed:true})
  }
 }
 for(const f of cut)for(const p of f.p)if(Math.abs(p[1]-y)<eps&&unique.every(q=>dist(p,q)>eps))unique.push(p);
 if(unique.length<3)return {cut,ring:[]};
 const c=mean(unique);
 const ring=unique.sort((p,q)=>Math.atan2(p[2]-c[2],p[0]-c[0])-Math.atan2(q[2]-c[2],q[0]-c[0]));
 return {cut,ring};
}
// The lower rim uses the same edge directions as the upper rim. Intersect
// consecutive offset lines rather than twisting a quadrilateral out of plane.
function lowerRim(ring,lo,flare,wave,shift){
 const c=mean(ring),lines=ring.map((p,i)=>{
  const q=ring[(i+1)%ring.length],span=sub(q,p),n=unit([span[2],0,-span[0]]);
  if(dot(n,sub(p,c))<0)for(let k=0;k<3;k++)n[k]*=-1;
  return {x:n[0],z:n[2],h:dot(n,sub(p,c))+(p[1]-lo)*(flare+wave*(i%2?1:-1))+dot(n,shift)};
 });
 const points=lines.map((b,i)=>{
  const a=lines[(i+lines.length-1)%lines.length],den=a.x*b.z-a.z*b.x;
  return [c[0]+(a.h*b.z-a.z*b.h)/den,lo,c[2]+(a.x*b.h-a.h*b.x)/den];
 });
 if(points.some(p=>!p.every(Number.isFinite)||lines.some(l=>l.x*(p[0]-c[0])+l.z*(p[2]-c[2])>l.h+eps)))return null;
 return points
}
function pickCollar(ring,parent,child,body,heightAt,contours){
 const owners=[parent.id,child.id],c=mean(ring),smallest=Math.min(...ring.map((p,i)=>dist(p,ring[(i+1)%ring.length]))),
 target=Math.min(.25,smallest*.34),base=Math.min(...ring.map(heightAt));
 const drift=[parent.x-c[0],0,parent.z-c[2]];
 let best=null,quality=-Infinity;
 // First try vertical walls. Each tuple then varies wall slope, alternating
 // facet slope and sideways travel. These are geometry search samples.
 const recipes=[[0,0,0],[.09,0,0],[-.12,0,0],[.32,0,0],[.2,.17,0],[.2,-.17,0],
  [.15,.06,0],[.15,-.06,0],[0,0,.7],[.18,0,.4],[.18,0,.7],[.18,0,1.3]];
 const overhang=base<=parent.y||!Number.isFinite(base);
 if(overhang)for(const lean of [.55,.65,.85,1])for(const flare of [-.2,0])recipes.push([flare,0,lean]);
 const visited=new Set();
 for(const depth of [.10,.38])for(const [flare,wave,lean] of recipes){
  const lo=Math.max(parent.y+eps,overhang?parent.y+(.8-depth)*parent.h:base-depth*parent.h);
  const k=[depth,flare,wave,Math.abs(drift[0])+Math.abs(drift[2])>eps?lean:0].join('/');
  if(visited.has(k))continue;
  visited.add(k);
  const lower=lowerRim(ring,lo,flare,wave,mul(drift,lean));
  if(!lower||lower.some(p=>body.some(f=>dot(f.n,sub(p,f.p[0]))>eps)))continue;
  const solid=collar(ring,lower,child.id,owners);
  if(solid.some(f=>!f))continue;
  // Far from the aperture no roof strut can be short or graze the new rim.
  const box=[0,1,2].map(k=>[Math.min(...lower.map(p=>p[k]),...ring.map(p=>p[k]))-target,
   Math.max(...lower.map(p=>p[k]),...ring.map(p=>p[k]))+target]);
  const clipped=freeUnionCells([body,solid]).filter(f=>!f.bottom&&box.every(([a,b],k)=>
   f.p.some(p=>p[k]>=a)&&f.p.some(p=>p[k]<=b)));
  const edges=contours(clipped),seams=edges.filter(e=>e.owners.length>1);
  // A near-miss can leave a tiny original roof edge just outside the seam.
  const key=p=>p.map(x=>Math.round(x/eps)).join('/'),onSeam=new Set(seams.flatMap(e=>[key(e.a),key(e.b)]));
  const lengths=edges.filter(e=>onSeam.has(key(e.a))||onSeam.has(key(e.b))).map(e=>dist(e.a,e.b));
  const deficit=lengths.reduce((s,l)=>s+(Math.max(0,1-l/target))**2,0),min=Math.min(...lengths);
  // Penalize a new corner that grazes a nonincident rail, even when both
  // rail axes themselves are long. Finite stock collisions are validated
  // independently on the finished frame.
  const clearance=Math.min(.14,target*.7);
  let nearest=clearance;
  for(const seam of seams)for(const p of [seam.a,seam.b])for(const e of edges){
   if(dist(p,e.a)<eps||dist(p,e.b)<eps)continue;
   if([0,1,2].some(k=>p[k]<Math.min(e.a[k],e.b[k])-nearest||p[k]>Math.max(e.a[k],e.b[k])+nearest))continue;
   const v=sub(e.b,e.a),t=Math.max(0,Math.min(1,dot(sub(p,e.a),v)/dot(v,v)));
   nearest=Math.min(nearest,dist(p,add(e.a,mul(v,t))));
  }
  const score=Math.min(1.5,min/target)-2*deficit-8*(1-nearest/clearance);
  if(seams.length&&score>quality+eps){quality=score;best={solid,min,overhang}}
  if(min>=target&&nearest>=clearance-eps&&seams.length)return best
 }
 return best;
}
export function planRoofSeat(parent,child,body,upper,contours){
 if(child.dir!=='top'||child.link.manual)return null;
 const ring=child.local.floor.map(p=>add(p,[child.x,child.y,child.z]));
 const lo=parent.y, y=child.y;if(y<=lo+eps)return null;
 const heightAt=p=>{
  let h=Infinity;
  for(const f of body){
   const b=dot(f.n,sub([p[0],lo,p[2]],f.p[0]));
   if(Math.abs(f.n[1])<eps){if(b>eps)return -Infinity;continue}
   if(f.n[1]>eps)h=Math.min(h,lo-b/f.n[1]);
  }
  return h;
 };
 const peak=parent.y+parent.h;
 // A raised, partly overhanging rim may lean back onto the host. A wholly
 // separate footprint or an engulfed shell uses the general joint algorithm.
 if(ring.some(p=>heightAt(p)<=lo+eps)){
  const footprint=parent.local.floor.map(p=>add(p,[parent.x,parent.y,parent.z]));
  if(y<=peak+.12||planGap(ring,footprint)>=-eps)return null;
 }
 if(peak>y-.12){
  const native=upper.flatMap(f=>f.p.map(p=>+p[1].toFixed(8)));
  const levels=[...new Set(native)].sort((a,b)=>a-b);
  // If the next native ring is too high, try a section inside the band.
  levels.push(peak+.23,peak+.35);
  for(const z of levels){
   if(z<peak+.16||z>y+child.h*.6)continue;
   const {cut,ring:rim}=section(upper,z,true);if(rim.length<5||rim.some(p=>heightAt(p)<=lo+eps))continue;
   const cap=face(rim,[child.x,z+1,child.z],{id:child.id,faceKey:child.id+'/seat-bottom',bottom:true});
   if(!cap)continue;
   const best=pickCollar(rim,parent,child,body,heightAt,contours);if(!best)continue;
   return {upper:[...cut,cap],collar:best.solid,info:{kind:'collar',sides:rim.length,raised:z-y,minimum:best.min,overhang:best.overhang}};
  }
  return null
 }
 const best=pickCollar(ring,parent,child,body,heightAt,contours);
 return best&&{collar:best.solid,info:{kind:'collar',sides:ring.length,minimum:best.min,overhang:best.overhang}};
}
