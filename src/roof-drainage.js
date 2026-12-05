// Geometric sinks of a piecewise planar exterior, in metres (Y points up).
// On a convex planar cell a linear height field attains its minimum on its
// boundary. A route from a vertex to a lower point on that cell can follow its
// boundary without rising. Thus the split boundary graph detects sinks, without
// pretending to model flow rates, splashing, coverings, gutters or waterproofing.
import {add,sub,mul,dot,cross,mag,dist} from './geometry.js';
const eps=1e-7, normalEps=1e-7;
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
function normal(f){
 if(f.n)return f.n;
 // A clipped polygon can start with three collinear vertices.
 return f.p.reduce((n,a,i)=>add(n,cross(sub(a,f.p[0]),sub(f.p[(i+1)%f.p.length],f.p[0]))),[0,0,0])
}
export function analyzeDrainage(model){
 const lines=new Map(),vertices=new Map(),roof=new Set(),flat=new Set();
 const vertex=p=>{
  const k=key(p);let v=vertices.get(k);
  if(!v){v={p,peers:new Set(),faces:new Set(),out:false};vertices.set(k,v)}
  return v
 };
 for(const [i,f] of model.faces.entries()){
  if(f.p.length<3)continue;
  const n=normal(f),size=mag(n);if(size<1e-14||n[1]<-normalEps*size)continue;
  const faceKey=f.faceKey??String(i),isRoof=n[1]>normalEps*size;
  if(isRoof){
   roof.add(faceKey);
   if(Math.hypot(n[0],n[2])<=size*normalEps)flat.add(faceKey)
  }
  for(const [j,a] of f.p.entries()){
   const b=f.p[(j+1)%f.p.length],length=dist(a,b);if(length<=eps)continue;
   let u=mul(sub(b,a),1/length);
   if(u.find(x=>Math.abs(x)>eps)<0)u=mul(u,-1);
   const o=sub(a,mul(u,dot(a,u))),k=key(u)+'|'+key(o);
   const line=lines.get(k)??{u,o,spans:[]};lines.set(k,line);
   const s=dot(a,line.u),t=dot(b,line.u);
   line.spans.push({lo:Math.min(s,t),hi:Math.max(s,t),faceKey,isRoof});
  }
 }
 // Boolean fragments of the same panel can share part of an edge. Splitting
 // the intervals prevents an internal T-junction from becoming a fictitious eave.
 for(const {u,o,spans} of lines.values()){
  const stops=spans.flatMap(s=>[s.lo,s.hi]).sort((a,b)=>a-b).filter((x,i,arr)=>!i||x-arr[i-1]>eps);
  for(let i=1;i<stops.length;i++){
   const a=stops[i-1],b=stops[i],mid=(a+b)/2,active=spans.filter(s=>s.lo<mid&&s.hi>mid);
   if(!active.length)continue;
   const v=vertex(add(o,mul(u,a))),w=vertex(add(o,mul(u,b)));
   v.peers.add(w);w.peers.add(v);
   for(const s of active)if(s.isRoof){v.faces.add(s.faceKey);w.faces.add(s.faceKey)}
   // The end of an exposed surface is a discharge edge (including the open
   // ring at ground). Being at Y=0 inside a closed bowl is not an outlet.
   if(active.length===1)v.out=w.out=true
  }
 }
 const basin=new Set(),basins=[],levels=[];
 for(const start of vertices.values()){
  if(start.level)continue;
  // A level valley can drain at either end. Collapse its connected level set
  // before deciding if any part has an outlet or a lower neighbour.
  const level={nodes:[],out:false,lower:false,uphill:new Set()},stack=[start];start.level=level;
  levels.push(level);
  while(stack.length){
   const v=stack.pop();level.nodes.push(v);level.out||=v.out;
   for(const w of v.peers){
    const dy=w.p[1]-v.p[1];
    if(dy < -eps)level.lower=true;
    if(Math.abs(dy)<=eps&&!w.level){w.level=level;stack.push(w)}
   }
  }
 }
 // Trace possible routes backwards from every exterior discharge edge. Only
 // level and downhill travel is permitted going from roof to outlet. Report
 // the terminal low places rather than marking their entire catchments.
 for(const level of levels)for(const v of level.nodes)for(const w of v.peers)
  if(w.p[1]<v.p[1]-eps&&w.level!==level)w.level.uphill.add(level);
 const reachable=new Set(levels.filter(l=>l.out)),queue=[...reachable];
 for(let i=0;i<queue.length;i++)for(const next of queue[i].uphill)if(!reachable.has(next)){
  reachable.add(next);queue.push(next)
 }
 for(const level of levels){
  if(reachable.has(level)||level.lower)continue;
  const incident=new Set(level.nodes.flatMap(v=>[...v.faces]));if(!incident.size)continue;
  for(const k of incident)basin.add(k);
  // Return a point on the actual lowest contour, not its centroid (which can
  // lie inside the dome if the local minimum is a ring).
  const p=level.nodes.reduce((a,b)=>b.p[1]<a.p[1]?b:a).p;
  basins.push({y:p[1],point:p,faceKeys:[...incident]})
 }
 const flatFaces=[...flat],basinFaces=[...basin],problemFaces=[...new Set([...flatFaces,...basinFaces])];
 return {flatFaces,basinFaces,problemFaces,basins,
  checkedLevels:levels.length,levelsWithOutlet:reachable.size,counts:{roofFaces:roof.size,flatFaces:flat.size,
  basins:basins.length,basinFaces:basin.size,problemFaces:problemFaces.length}}
}
