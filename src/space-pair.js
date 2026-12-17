import {liningFaces} from './panel-lining.js';
import {checkWalkStrip} from './passage-clearance.js';

const eps=1e-7;
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
const flat=p=>[p[0],p[2]];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const shift=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t];
const failure=reason=>({error:'pair',reason});

// Check the actual panel boundary, not the two original dome templates.
// The open edges of a complete skin must all lie on the floor.
function topology(faces){
 const edges=new Map(),seam=[],floor=[];
 for(const {p,id} of faces)for(let i=0;i<p.length;i++){
  const u=p.at(i-1),v=p[i],a=key(u),b=key(v);
  if(a===b)return;
  const k=a<b?a+'|'+b:b+'|'+a,prior=edges.get(k);
  if(!prior)edges.set(k,{u,v,id,count:1});
  else{
   if(prior.count!==1||key(prior.u)!==b)return;
   prior.count++;
   if(id!==prior.id)seam.push([u,v]);
  }
 }
 for(const {u,v,count} of edges.values())if(count===1){
  if(Math.abs(u[1])>eps||Math.abs(v[1])>eps)return;
  floor.push([flat(u),flat(v)]);
 }
 return {seam,floor};
}

// One connected arch, ending on the floor twice. Reject branches,
// disconnected closed loops and extra apertures in the section.
function arch(edges){
 const nodes=new Map();
 for(const [a,b] of edges)for(const [u,v] of [[a,b],[b,a]]){
  const id=key(u);
  if(!nodes.has(id))nodes.set(id,{point:u,adj:[]});
  nodes.get(id).adj.push(key(v));
 }
 const ends=[];
 for(const [id,{point,adj}] of nodes){
  if(adj.length===1&&Math.abs(point[1])<eps)ends.push(id);
  else if(adj.length!==2||point[1]<eps)return;
 }
 if(ends.length!==2)return;
 const chain=[];
 let id=ends[0],prior;
 while(id&&chain.length<nodes.size){
  const {point,adj}=nodes.get(id);
  chain.push(point);
  [prior,id]=[id,adj.find(q=>q!==prior)];
 }
 if(chain.length===nodes.size&&prior===ends[1]&&chain.length>=3)return chain;
}

function fan(f){
 return f.p.slice(2).map((q,i)=>({...f,p:[f.p[0],f.p[i+1],q]}));
}

// Mitring two different panel families can shift individual seam nodes by
// several millimetres. Cut the *lined triangle fan* in that case, preserving
// its diagonal and the parent window ID on both fragments.
function slice(faces,distance){
 const sides=[[],[]],segments=[];
 function add(f,i){
  sides[i].push(f);
  if(i)return;
  f.p.forEach((v,j)=>{
   const u=f.p.at(j-1);
   if(!distance(u)&&!distance(v))segments.push([u,v]);
  });
 }
 for(const f of faces){
  const ds=f.p.map(distance);
  if(ds.every(d=>!d))return;
  if(ds.every(d=>d<=0)){add(f,0);continue}
  if(ds.every(d=>d>=0)){add(f,1);continue}
  for(const tri of fan(f))for(const i of [0,1]){
   const p=[],sign=i?1:-1;
   tri.p.forEach((u,j)=>{
    const v=tri.p[(j+1)%3],a=distance(u)*sign,b=distance(v)*sign;
    if(a>=0)p.push(u);
    if(a*b<0)p.push(u.map((x,k)=>x+(v[k]-x)*a/(a-b)));
   });
   if(p.length>=3)add({...tri,p,fragment:true},i);
  }
 }
 const curve=arch(segments);
 if(curve)return {sides,curve};
}

// Intersection of the widths at every height in [0,head]. A piecewise
// linear section attains its tightest width at an endpoint or a crease.
function span(section,head){
 const clear=[-Infinity,Infinity];
 for(let i=1;i<section.length;i++){
  const [a,y]=section[i-1],[b,h]=section[i];
  if(Math.min(y,h)>head)continue;
  const cut=h===y?a:a+(b-a)*(head-y)/(h-y);
  const u=y>head?cut:a,v=h>head?cut:b;
  if(u*v<=0)return;
  if(u<0)clear[0]=Math.max(clear[0],u,v);
  else clear[1]=Math.min(clear[1],u,v);
 }
 if(clear.every(Number.isFinite))return clear;
}

function origin(p){return [p.x,p.z]}
function localFace(f,[x,z]){
 return {...f,p:f.p.map(([u,y,v])=>[u-x,y,v-z])};
}
function room(model,entry,part,index,side,cap,seam){
 const base=origin(part),{id}=part;
 const inside=[...side,...cap].map(f=>localFace(f,base));
 const check=topology(inside);
 // envelope() sorts the floor by polar angle. Only offer a section for
 // which that reconstruction really traces the whole same boundary.
 if(!check||check.floor.length<3)return;
 const angles=check.floor.map(([a,b])=>Math.atan2(cross(a,b),dot(a,b)));
 if(angles.some(t=>t*angles[0]<=0)||Math.abs(Math.abs(angles.reduce((s,t)=>s+t,0))-2*Math.PI)>eps)return;
 const faces=model.faces.filter(f=>f.id===id&&!f.bottom).map(f=>localFace(f,base));
 const keys=new Set(side.map(f=>f.faceKey));
 const subset=list=>new Set([...list].filter(k=>keys.has(k)));
 const glass=subset(entry.glass??side.filter(f=>f.referenceWindow).map(f=>f.faceKey));
 const entryCells=subset(entry.entryCells??[]);
 const blocked=new Set([...subset(entry.blocked??[]),...glass,...entryCells]);
 const meta={glass,blocked,entryCells};
 const door=index?meta:{...entry,...meta};
 if(!index&&entry.z!=null){
  const c=Math.cos(entry.yaw??0),s=Math.sin(entry.yaw??0);
  door.x=(entry.x??0)-base[0]*c+base[1]*s;
  door.z=entry.z-base[0]*s-base[1]*c;
 }
 const dir=index?-1:1,delta=diff(seam.center,base);
 const portal={...meta,x:-dir*dot(delta,seam.tangent),z:dir*dot(delta,seam.normal),
  yaw:Math.atan2(dir*seam.normal[0],dir*seam.normal[1]),width:seam.routeWidth,height:seam.height};
 return {id,origin:base,entry:door,portal,model:{system:model.system,design:model.design,
  parts:[{id,x:0,y:0,z:0}],faces,liningFaces:inside,strictPanels:{complete:true}}};
}

// Room geometry is translated but retains the original world axes. Door
// and portal positions use their own yaw frames, just like spaceEntry().
export function splitPair(model,entry={}){
 if(model?.parts?.length!==2||model.joints?.length!==1||!model.faces?.length||
  model.strictPanels?.complete===false||model.postStudy?.posts?.length)return failure('shell');
 const parts=model.parts.slice(),j=model.joints[0],pass=j.passageClearance;
 if(j.incomplete||!['overlap','touch'].includes(j.kind)||j.a===j.b||
  parts.some(p=>![j.a,j.b].includes(p.id)||p.dir==='top'||Math.abs(p.y)>eps))return failure('joint');
 if(!pass?.ok||!(pass.width>0)||!(pass.height>=2))return failure('passage');
 const faces=liningFaces(model.faces.filter(f=>!f.bottom));
 const join=topology(faces),line=join&&arch(join.seam);
 if(!line)return failure('seam');
 const start=flat(line[0]),end=flat(line.at(-1)),chord=diff(end,start),length=Math.hypot(...chord);
 if(!(length>eps))return failure('seam');
 let normal=[chord[1]/length,-chord[0]/length];
 const signed=p=>dot(diff(p,start),normal);
 if(signed(origin(parts[0]))*signed(origin(parts[1]))>=-eps)return failure('seam');
 if(entry.z!=null){
  const c=Math.cos(entry.yaw??0),s=Math.sin(entry.yaw??0),x=entry.x??0;
  const at=signed([x*c+entry.z*s,entry.z*c-x*s]);
  if(Math.abs(at)<eps)return failure('entry');
  if(at*signed(origin(parts[0]))<0)parts.reverse();
 }else if(entry.entryCells?.size){
  const host=faces.find(f=>entry.entryCells.has(f.faceKey));
  if(host?.id===parts[1].id)parts.reverse();
 }
 const from=origin(parts[0]),to=origin(parts[1]),axis=diff(to,from);
 if(signed(from)>0)normal=normal.map(v=>-v);
 const tangent=[-normal[1],normal[0]];
 const center=shift(from,axis,-signed(from)/dot(axis,normal));
 const cut=slice(faces,p=>{const d=signed(flat(p));return Math.abs(d)<eps?0:d});
 if(!cut)return failure('section');
 const {curve,sides}=cut;
 const project=p=>[dot(diff(flat(p),center),tangent),p[1]];
 if(project(curve[0])[0]>project(curve.at(-1))[0])curve.reverse();
 const section=curve.map(project),clear=span(section,2);
 if(!clear||Math.min(-clear[0],clear[1])<pass.width/2-eps)return failure('passage');
 const route={from:[from[0],0,from[1]],to:[to[0],0,to[1]]};
 const lined=checkWalkStrip(route,faces.flatMap(fan),model.rails?.rails??[],pass.width);
 const floorAllowance=pass.floorAllowance??0,height=Math.min(pass.height,lined.height-floorAllowance);
 if(!lined.ok||!(height>=2))return failure('passage');
 const seam={normal,tangent,center,section,clear,width:clear[1]-clear[0],height,routeWidth:pass.width,floorAllowance};
 // The cap closes the analytic half-space for furniture fitting only.
 // It is absent from both physical face lists and excluded from rendering.
 const pivot=[center[0],1,center[1]];
 if(section.some((v,i)=>cross(diff(section.at(i-1),[0,1]),diff(v,[0,1]))>=-1e-10))return failure('section');
 const rooms=parts.map((part,index)=>{
  const dir=index?-1:1,n=[dir*normal[0],0,dir*normal[1]];
  const cap=curve.map((v,i)=>({id:part.id,virtual:true,faceKey:'@pair',n,
   p:index?[pivot,v,curve.at(i-1)]:[pivot,curve.at(i-1),v]}));
  return room(model,entry,part,index,sides[index],cap,seam);
 });
 return rooms.every(Boolean)?{rooms,seam}:failure('section');
}
