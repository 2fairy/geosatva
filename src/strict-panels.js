// Fabrication families are determined by the outer boundary of a physical
// panel, never by tessellation triangles, straight-edge stops, or a mesh label.
import {add,sub,mul,cross,dot,mag,unit,dist} from './geometry.js';
import {singleLoop} from './panel-outline.js';
const eps=1e-6; // metres; this also matches the endpoint keys in singleLoop.
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const signedArea=(r,n)=>r.reduce((s,p,i)=>s+dot(cross(sub(p,r[0]),sub(r[(i+1)%r.length],r[0])),n)/2,0);
function inspect(r,n){
 if(!r||r.length<3||r.some(p=>!finite(p)))return {error:'outline'};
 if(r.some(p=>Math.abs(dot(sub(p,r[0]),n))>eps))return {error:'nonplanar'};
 const keep=[];
 for(let i=0;i<r.length;i++){
  const p=r[i],a=sub(p,r[(i+r.length-1)%r.length]),b=sub(r[(i+1)%r.length],p),la=mag(a),lb=mag(b);
  if(Math.min(la,lb)<eps)return {error:'degenerate'};
  const bend=dot(cross(a,b),n);
  if(Math.abs(bend)<=Math.max(1e-6*la*lb,eps*Math.max(la,lb))){
   if(dot(a,b)<=0)return {error:'degenerate'};
  }else keep.push(p)
 }
 if(keep.length<3)return {error:'degenerate'};
 if(signedArea(keep,n)<0)keep.reverse();
 // Identical local turn signs alone would admit a self-crossing star.
 for(let i=0;i<keep.length;i++){
  const p=keep[i],u=unit(sub(keep[(i+1)%keep.length],p));
  if(keep.some(q=>dot(cross(u,sub(q,p)),n)<-eps))return {error:'nonconvex'}
 }
 return {points:keep,area:signedArea(keep,n)}
}
function same(a,b){
 return a&&b&&a.length===b.length&&a.every(p=>b.some(q=>dist(p,q)<=2*eps))
}
function clipGround(source){
 const out=[];
 for(const [i,p] of source.entries()){
  const b=source[(i+1)%source.length];
  if(p[1]>=-eps)out.push(p);
  if((p[1]>eps&&b[1]<-eps)||(p[1]<-eps&&b[1]>eps))out.push(add(p,mul(sub(b,p),-p[1]/(b[1]-p[1]))))
 }
 return out
}
function provenHalf(r,n,source){
 if(!Array.isArray(source)||!source.every(finite))return false;
 const full=inspect(source,n);
 if(![5,6].includes(full.points?.length)||Math.abs(dot(sub(source[0],r[0]),n))>eps)return false;
 const half=inspect(clipGround(source),n);
 return same(half.points,r)&&Math.abs(2*half.area-full.area)<=Math.max(1e-8,full.area*1e-6)
}
function groundHalf(r,n,face,source){
 // The floor is y=0. A quadrilateral in mid-air is never a floor half.
 if(r.some(p=>p[1]<-eps)||r.filter(p=>Math.abs(p[1])<=eps).length!==2)return false;
 const start=r.findIndex((p,i)=>Math.abs(p[1])<=eps&&r[(i+1)%r.length][1]>eps);
 if(start<0)return false;
 // Rectangles stay forbidden even if somebody supplies a split source panel.
 if(r.length===4&&r.every((p,i)=>Math.abs(dot(unit(sub(r[(i+3)%4],p)),unit(sub(r[(i+1)%4],p))))<1e-6))return false;
 if(provenHalf(r,n,face.sourcePanel))return true;
 if(!source||source.kind!=='half'||source.trimmed||source.cutFrom||source.middle||source.zone==='endCut')return false;
 if(!same(inspect(source.p,n).points,r)||Math.abs(n[1])>eps)return false;
 // Native lower cells in modular-shell are exactly bisected by reflection in
 // the floor. Rebuild their independent source ring and verify the actual cut.
 const arch=r.map((_,i)=>r[(start+i)%r.length]);
 const full=[...arch,...arch.slice(1,-1).reverse().map(([x,y,z])=>[x,-y,z])];
 return provenHalf(r,n,full)
}
// Only for a native, unfragmented source cell in its own local frame.
// A template that already repeats an edge stop is inappropriate as a seed.
export function strictLocalFamily(f){
 if(!f||!finite(f.n)||mag(f.n)<=eps||!Array.isArray(f.p))return null;
 const n=unit(f.n),r=inspect(f.p,n).points;
 if(!r||r.length!==f.p.length)return null;
 if((f.kind==='half'||f.sourcePanel)&&[4,5,6].includes(r.length)&&groundHalf(r,n,f,f))return 'half';
 return r.length===5?'pent':r.length===6?'hex':null
}
// Elliptical stretching preserves a diamond's diagonal midpoints, but not
// necessarily equal side lengths. Only its ground row may use half-cells.
function systemFamily(system,pts,floor=0){
 if(system==='tria')return pts.length===3?'triangle':'other';
 if(pts.length===3&&pts.filter(p=>Math.abs(p[1]-floor)<=eps).length===2)return 'triangle';
 if(pts.length===4&&dist(add(pts[0],pts[2]),add(pts[1],pts[3]))<=2*eps)return 'diamond';
 return 'other';
}
export function classifyPanels(m){
 const groups=new Map(),parts=new Map((m.parts??[]).map(d=>[d.id,d]));
 for(const f of m.faces??[])if(!f.bottom){
  if(!groups.has(f.faceKey))groups.set(f.faceKey,{faces:[],edges:[]});
  groups.get(f.faceKey).faces.push(f)
 }
 for(const e of m.edges??[])for(const id of (e.signature??'').split(','))groups.get(id)?.edges.push(e);
 const result=new Map();
 for(const [key,{faces,edges}] of groups){
  const first=faces[0],raw=first.n,n=finite(raw)&&mag(raw)>eps?unit(raw):null;
  const fail=(reason,corners=0)=>result.set(key,{allowed:false,corners,family:'other',reason});
  if(!n||!edges.length||edges.some(e=>!finite(e.a)||!finite(e.b))){fail('outline');continue}
  const exterior=singleLoop(edges,n),actual=inspect(exterior,n);
  if(actual.error){fail(actual.error);continue}
  const pts=actual.points,corners=pts.length;
  // Check all fragments as well. A valid-looking rim must not hide a folded
  // interior or a missing patch. Each cell from the geometry kernel is convex.
  let area=0,reason=null;
  for(const f of faces){
   if(!Array.isArray(f.p)||f.p.length<3||f.p.some(q=>!finite(q)||Math.abs(dot(sub(q,pts[0]),n))>eps)){reason='nonplanar';break}
   area+=Math.abs(signedArea(f.p,n))
  }
  if(reason||Math.abs(area-actual.area)>Math.max(1e-8,actual.area*1e-6)){fail(reason??'coverage',corners);continue}
  const lift=m.skirtHeight??0;
  if(first.hd6Joint&&first.trimmed&&first.kind==='cut'&&corners===4&&pts.filter(p=>Math.abs(p[1]-lift)<eps).length===2){
   result.set(key,{allowed:true,corners,family:'cut',outline:pts,reason:null});continue;
  }
  if(first.floorTrim&&first.trimmed&&first.kind==='cut'&&pts.filter(p=>Math.abs(p[1]-lift)<eps).length===2){
   result.set(key,{allowed:true,corners,family:'cut',outline:pts,reason:null});continue;
  }
  if(first.firstFloor){
   const sides=m.system==='hexa'?6:m.system==='zome'?4:3;
   const cap=sides===6&&corners===5&&[0,lift].some(y=>pts.filter(p=>Math.abs(p[1]-y)<eps).length===2);
   const valid=(corners===3||corners===sides||cap)&&Math.abs(n[1])<eps&&pts.every(p=>p[1]>=-eps&&p[1]<=lift+eps);
   if(!valid){fail('wall',corners);continue}
   result.set(key,{allowed:true,corners,family:'wall',outline:pts,reason:null});continue;
  }
  if(first.skirt){
   const valid=lift>0&&corners===4&&Math.abs(n[1])<eps&&pts.every((p,i)=>{
    const q=pts[(i+1)%4];
    return p[1]>=-eps&&p[1]<=lift+eps&&
     (Math.abs(p[1]-q[1])<eps||Math.hypot(p[0]-q[0],p[2]-q[2])<eps);
   });
   if(!valid){fail('skirt',corners);continue}
   result.set(key,{allowed:true,corners,family:'skirt',outline:pts,reason:null});continue;
  }
  if(m.system==='tria'||m.system==='zome'){
   const family=first.trimmed&&first.kind==='cut'?'cut':systemFamily(m.system,pts,parts.get(first.id)?.dir==='top'?parts.get(first.id).y:lift),allowed=family!=='other';
   result.set(key,{allowed,corners,family,outline:allowed?pts:null,reason:allowed?null:'system-shape'});
   continue;
  }
  const d=parts.get(first.id),native=String(key).match(/^(\d+)\/0\/(\d+)(?:\/piece-\d+)?$/);
  let source;
  if((corners===4||first.kind==='half')&&d&&native&&+native[1]===d.id){
   const f=d.local?.faces?.[+native[2]];
   if(f?.kind==='half')source={...f,p:f.p.map(p=>add(p,[d.x,d.y,d.z]))}
  }
  let family=corners===5?'pent':corners===6?'hex':'other';
  if((corners===4||first.kind==='half'||first.sourcePanel)&&[4,5,6].includes(corners)&&(groundHalf(lift?pts.map(([x,y,z])=>[x,y-lift,z]):pts,n,first,source)||
    (first.hd6Type&&source&&same(source.p,pts.map(([x,y,z])=>[x,y-lift,z])))))family='half';
  result.set(key,{allowed:family!=='other',corners,family,outline:family==='other'?null:pts,reason:family==='other'?'corner-count':null})
 }
 return result
}
