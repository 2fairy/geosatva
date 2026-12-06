// A dodecahedral cap on a whole pentagonal crown. Five lower, five upper
// and one top panel meet in triples of planes. The parent stays unchanged.
import {add,sub,mul,cross,dot,mag,unit,mean,dist} from './geometry.js';
import {panelSizes} from './modular-shell.js';
import {strictLocalFamily} from './strict-panels.js';
import {analyzeDrainage} from './roof-drainage.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {compoundLayout,compoundFaces,admissibleCompound} from './strict-compound.js';
const eps=1e-7;
const span=(ps,k)=>Math.max(...ps.map(p=>p[k]))-Math.min(...ps.map(p=>p[k]));
const areaXZ=p=>Math.abs(p.reduce((s,v,i)=>{const a=p[(i+1)%p.length];return s+v[0]*a[2]-a[0]*v[2]},0))/2;
const volume=fs=>fs.reduce((total,f)=>total+dot(f.n,f.p[0])*f.p.slice(1,-1).reduce((s,p,i)=>s+mag(cross(sub(p,f.p[0]),sub(f.p[i+2],f.p[0])))/6,0),0);
const ringNormal=p=>unit(p.reduce((n,a,i)=>add(n,cross(sub(a,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]));
function meet(a,b,c){
 const d=dot(a.n,cross(b.n,c.n));if(Math.abs(d)<1e-10)return null;
 return mul(add(mul(cross(b.n,c.n),a.k),add(mul(cross(c.n,a.n),b.k),mul(cross(a.n,b.n),c.k))),1/d)
}
function cap(seat,child,requestedTop,rb,rt,factor){
 const A=seat.p,o=mean(A),H=requestedTop-o[1];if(H<=0)return null;
 const datum=q=>-(seat.n[0]*q[0]+seat.n[2]*q[2])/seat.n[1];
 const local=p=>[p[0]-o[0],0,p[2]-o[2]],world=q=>[q[0]+o[0],q[1]+o[1]+datum(q),q[2]+o[2]];
 const ring=A.map(local),h1=H/(1-rb+factor*(rb-rt)),h2=h1*factor;
 const S=ring.map((a,i)=>{const edge=sub(ring[(i+1)%5],a),m=[edge[2],0,-edge[0]];return mul(m,1/dot(m,a))});
 const lower=S.map(s=>({n:[s[0],1/h1,s[2]],k:1})),upper=S.map((s,i)=>{
  const u=mul(add(s,S[(i+4)%5]),.5);return {n:[u[0],1/h2,u[2]],k:rb+(1-rb)/factor}
 });
 const B=ring.map(p=>world([rb*p[0],(1-rb)*h1,rb*p[2]]));
 const C=lower.map((f,i)=>meet(f,upper[i],upper[(i+1)%5]));if(C.some(p=>!p))return null;
 const mid=C.map(world),inherited=Math.hypot(seat.n[0],seat.n[2])/seat.n[1]>=.035;
 // A shed top on a level crown. Tilt by intersecting the fixed upper
 // planes with the new top plane, so all five neighbours remain flat.
 const grad=inherited?[0,1,0]:[-seat.n[0]/seat.n[1],1,.05-seat.n[2]/seat.n[1]];
 function topAt(k){return upper.map((f,i)=>meet(f,upper[(i+1)%5],{n:grad,k})).map(q=>q&&world(q))}
 const at=topAt(H),next=topAt(H+1);
 if([...at,...next].some(p=>!p))return null;
 const k=Math.min(...at.map((p,i)=>H+(requestedTop-p[1])/(next[i][1]-p[1])));
 const T=topAt(k);if(T.some(p=>!p))return null;
 const faces=[],center=mean([...A,...T]);
 function put(ring){
  let p=ring,n=ringNormal(p);if(dot(n,sub(p[0],center))<0){p=p.toReversed();n=mul(n,-1)}
  faces.push({id:child.id,kind:'pent',p,n,faceKey:child.id+'/crown-cap/'+faces.length})
 }
 for(let i=0;i<5;i++){
  const j=(i+1)%5,h=(i+4)%5;
  put([A[i],A[j],B[j],mid[i],B[i]]);
  put([B[i],mid[i],T[i],T[h],mid[h]])
 }
 put(T);
 const body=[...faces,{id:child.id,kind:'pent',faceKey:child.id+'/crown-base',bottom:true,n:mul(seat.n,-1),p:A.toReversed()}];
 const points=[...A,...B,...mid,...T];
 if(faces.some(f=>strictLocalFamily(f)!=='pent'||points.some(q=>dot(sub(q,f.p[0]),f.n)>eps)))return null;
 if(points.some(q=>dot(sub(q,A[0]),seat.n)<-eps))return null;
 return body
}
// This replaces the child's envelope and must be disclosed. It never relocates
// the parent and only considers an aligned child at an already matching seat.
export function planStrictRoof(parts,bodies,contours){
 if(parts.length!==bodies.length)return null;
 if(parts.length>2||parts[0]?.separateCrowns&&parts[1]?.dir!=='top')return planCompound(parts,bodies,contours);
 if(parts.length!==2)return null;
 const ci=parts.findIndex(p=>p.dir==='top'),child=parts[ci],pi=1-ci,parent=parts[pi];
 if(!child||!parent||child.parent!==parent.id||child.link?.manual||!child.link||!Number.isFinite(child.y))return null;
 if(Math.abs(child.link.bearing??0)>1e-6)return null;
 const body=bodies[pi],seat=body.find(f=>f.faceKey===parent.id+'/0/'+child.link.parentFace);
 if(!seat||seat.p.length!==5||strictLocalFamily(seat)!=='pent'||seat.n[1]<.98)return null;
 const floor=bodies[ci].find(f=>f.bottom);if(!floor)return null;
 const a=seat.p,b=floor.p,centerA=mean(a),centerB=mean(b);
 const sizeError=Math.max(...[0,2].map(k=>Math.abs(span(a,k)/span(b,k)-1)));
 const centerError=Math.hypot(centerA[0]-centerB[0],centerA[2]-centerB[2]),seatError=Math.abs(centerA[1]-child.y);
 const areaChange=areaXZ(a)/areaXZ(b)-1,tol=Math.min(span(b,0),span(b,2));
 if(sizeError>.05+eps||centerError>Math.max(.003,.025*tol)||seatError>.035||(!child.fitSeat&&Math.abs(areaChange)>.20))return null;
 if(Math.max(...a.map(p=>Math.abs(p[1]-child.y)))>Math.max(.035,.045*tol))return null;
 const top=Math.max(...bodies[ci].flatMap(f=>f.p.map(p=>p[1])));
 const sourceVolume=volume(bodies[ci]),candidates=[];
 for(const [rb,rt,factor] of [[.82,.38,.47],[.84,.39,.47],[.86,.47,.35],[.88,.5,.28],[.82,.45,.4],[.88,.4,.32],[.80,.4,.55]]){
  const upper=cap(seat,child,top,rb,rt,factor);if(!upper)continue;
  const volumeChange=volume(upper)/sourceVolume-1;
  if(child.fitSeat||Math.abs(volumeChange)<=.25)candidates.push({upper,volumeChange})
 }
 for(const {upper,volumeChange} of candidates.sort((a,b)=>Math.abs(a.volumeChange)-Math.abs(b.volumeChange))){
  const faces=[...body.filter(f=>f!==seat&&!f.bottom),...upper.filter(f=>!f.bottom)];
  if(!sound(parts,faces,contours))continue;
  return {bodies:bodies.map((v,i)=>i===ci?upper:v),info:{kind:'strict-roof',panels:11,seatCorners:5,
   replacedUpper:true,sizeError,centerError,seatError,volumeChange,footprintChange:areaChange,topY:top,topGrade:Math.hypot(...[0,2].map(k=>upper[10].n[k]))/upper[10].n[1]}}
 }
 return null
}

function sound(parts,faces,contours,edges=contours(faces)){
  const drain=analyzeDrainage({faces}).counts;if(drain.flatFaces||drain.basins)return false;
  const rails=buildRails({parts,faces,edges,freePlacement:true,strictPanels:true},parts[0].designStock).rails;
  for(const r of rails)r.floorY=0;
  if(rails.some(r=>r.issues.some(v=>v!=='ends')))return false;
  const solids=buildRailSolids(rails);
  if(solids.some(s=>!s.valid||s.limitedSection||[s.endAContact,s.endBContact].some(e=>e?.contactArea===0)||
    [...s.endAPlanes,...s.endBPlanes].some(p=>p.neighbour!=null&&p.contactArea<=1e-6))||otherRailIntersections(rails,solids).length)return false;
  return true
}
function planCompound(parts,bodies,contours){
 const spec=compoundLayout(parts);if(!spec)return null;
 const {root,top}=spec;
 let upper,info;
 if(top){
  if(!top.fitSeat||top.link.parentFace!==0)return null;
  const seat=bodies[0][top.link.parentFace],source=bodies[parts.indexOf(top)];
  const topY=Math.max(...source.flatMap(f=>f.p.map(p=>p[1])));
  if(!seat||seat.p.length!==5||dist(mean(seat.p),[top.x,top.y,top.z])>eps||
     Math.abs(span(seat.p,0)-top.w)>eps||Math.abs(span(seat.p,2)-top.l)>eps)return null;
  upper=beltedCap(seat,top,topY);
  if(!upper)return null;
  info={kind:'strict-roof',panels:upper.length-1,seatCorners:5,
   replacedUpper:true,topY,topGrade:.05,volumeChange:volume(upper)/volume(source)-1}
 }
 const faces=compoundFaces(spec,upper),edges=contours(faces);
 if(!panelSizes(faces).within||!admissibleCompound(faces,edges)||!sound(parts,faces,contours,edges))return null;
 return {faces,edges,info:info??{kind:'strict',panels:faces.length}}
}

// An extra belt of five hexagons keeps the diagonals of a tall lantern
// within the stock envelope. Consecutive rings alternate by half a sector.
// Projecting onto the normal of each belt gives linear radius vs height.
function beltedCap(seat,child,top){
 const A=seat.p,o=mean(A),H=top-o[1],c=Math.cos(Math.PI/5);
 if(H<=0||seat.n[1]<1-eps)return null;
 const [b,d,e,g]=[.25,.515,.58,.815],rb=1.32;
 const rc=c*(1+(rb-1)*d/b),rd=rc+(rc-rb/c)*(e-d)/(d-b);
 const re=c*(rc+(rd-rc)*(g-d)/(e-d));
 const ring=(radius,t,odd)=>A.map((a,i)=>{
  const v=sub(odd?mean([a,A[(i+1)%5]]):a,o);
  return add(o,[radius*v[0]/(odd?c:1),H*t,radius*v[2]/(odd?c:1)])
 });
 const B=ring(rb,b),C=ring(rc,d,true),D=ring(rd,e,true),E=ring(re,g);
 const planes=D.map((p,i)=>{
  const n=ringNormal([p,E[i],E[(i+1)%5]]);
  return {n,k:dot(n,p)}
 });
 const shed=k=>planes.map((f,i)=>meet(f,planes[(i+4)%5],{n:[0,1,.05],k}));
 const at=shed(top),next=shed(top+1);
 if([...at,...next].some(p=>!p))return null;
 const T=shed(Math.min(...at.map((p,i)=>top+(top-p[1])/(next[i][1]-p[1]))));
 const faces=[],center=mean([...A,...T]);
 function put(p){
  let n=ringNormal(p);
  if(dot(n,sub(p[0],center))<0){p.reverse();n=mul(n,-1)}
  faces.push({p,n,id:child.id,faceKey:child.id+'/crown-cap/'+faces.length,kind:p.length===6?'hex':'pent'})
 }
 for(let i=0;i<5;i++){
  const j=(i+1)%5,h=(i+4)%5;
  put([A[i],A[j],B[j],C[i],B[i]]);
  put([B[i],C[i],D[i],E[i],D[h],C[h]]);
  put([D[i],E[i],T[i],T[j],E[j]])
 }
 put(T);
 return [...faces,{id:child.id,bottom:true,p:A.toReversed(),n:mul(seat.n,-1),faceKey:child.id+'/crown-base'}]
}
