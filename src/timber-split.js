import {add,sub,mul,dist,dot,cross,unit} from './geometry.js';
import {stripStudy} from './timber-stock.js';

const eps=1e-7;
// Cut convex metal faces only. Leave the mitres on the original cassette
// perimeter unchanged. The additional batten is fitted between those ribs.
function splitPanel(part,assembly,floor){
 const {p,n}=part;
 const faces=p.map((a,i)=>{
  const d=p[(i+1)%p.length],dir=unit(cross(n,sub(d,a)));
  const offsets=p.map(v=>dot(sub(v,a),dir));
  return {a,dir,lo:Math.min(...offsets),hi:Math.max(...offsets)};
 });
 if(faces.some(e=>e.lo< -eps))return;
 const {a,dir,hi}=faces.reduce((best,e)=>e.hi<best.hi?e:best);
 const count=Math.ceil(hi/1.15);
 const distance=q=>dot(sub(q,a),dir);
 function cut(ring,t,s){
  const out=[];
  for(const [i,v] of ring.entries()){
   const u=ring.at(i-1),x=(distance(u)-t)*s,y=(distance(v)-t)*s;
   if(x*y<0&&Math.abs(x)>eps&&Math.abs(y)>eps)out.push(add(u,mul(sub(v,u),x/(x-y))));
   if(y>=-eps)out.push(v);
  }
  return out;
 }
 const axis=unit(cross(n,dir)),battens=[];
 let ring=p;
 const pieces=[];
 for(let i=1;i<count;i++){
  const t=hi*i/count,point=add(a,mul(dir,t));
  let from=-Infinity,to=Infinity;
  for(const face of faces){
   const slope=dot(axis,face.dir);
   if(Math.abs(slope)<eps)continue;
   const margin=.005;
   const u=(margin-dot(sub(point,face.a),face.dir))/slope;
   if(slope>0)from=Math.max(from,u);else to=Math.min(to,u);
  }
  if(!(to>from+.1))return;
  const end=u=>add(add(point,mul(axis,u)),mul(n,-.0375));
  battens.push([end(from),end(to)]);
  pieces.push(cut(ring,t,-1));
  ring=cut(ring,t,1);
 }
 pieces.push(ring);
 if(pieces.some(q=>q.length<3||q.some((v,i)=>dist(v,q.at(i-1))<eps)))return;
 for(const [a,d] of battens){
  const r=assembly.beam(a,d,.045,.075,'wood','Рейка под стыком листов',n);
  r.batten=true;
  // The underside tapers towards the threshold. Cut the whole section,
  // including its inner arris, against the underside of the deck.
  if(p.every(v=>v[1]<=floor+eps)&&n[1]<0)r.ceiling=floor-.04;
 }
 return pieces;
}

export function dividedSkin(panels,assembly,floor){
 const divided=[];
 // Only process the original faces, never recursively partition the new ones.
 for(const [index,part] of panels.slice().entries()){
  if(part.kind!=='metal')continue;
  const size=stripStudy(part.p,part.n);
  if(Math.max(size.width,size.folded??0)<=1200+eps)continue;
  const pieces=splitPanel(part,assembly,floor);
  if(!pieces)continue;
  const blanks=pieces.map((p,i)=>assembly.panel(p,'metal',part.name+' · '+(i+1)+'/'+pieces.length,
   {normal:part.n,cell:part.cell,rim:true}));
  // Keep the first skin's identifier and the cell links of every sibling.
  const tail=panels.splice(-blanks.length);
  // The split is outside only. A new point halfway along a shared edge
  // must not change the mitre of the lining or open a slit at the batten.
  panels[index]={...tail.shift(),id:part.id,liningShell:part.liningShell??part.p,finishes:part.finishes};
  for(const blank of tail)panels.push({...blank,id:'P'+String(panels.length+1).padStart(3,'0'),skipLining:true});
  divided.push(part.id);
 }
 return divided;
}
