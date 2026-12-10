import {cross,dot,sub,unit,mag,mean} from './geometry.js';
import {projection} from './sheets.js';
import {boardEdge,solidMeasure} from './timber.js';

function normal(face){
 const sum=[0,0,0];
 for(let i=2;i<face.length;i++){
  const n=cross(sub(face[i-1],face[0]),sub(face[i],face[0]));
  for(let j=0;j<3;j++)sum[j]+=n[j];
 }
 return mag(sum)>1e-15?unit(sum):null;
}
const key=p=>p.map(v=>Math.round(v*1e7)).join(',');
const segment=(a,b)=>[key(a),key(b)].sort().join('/');

// Use physical boards, not convex collision cells. An ordinary valley rail
// can have several cells but is still one blank.
export function boardViews(r){
 if(!r?.solid?.valid)return [];
 const boards=r.bundle?r.solid.pieces:[r.solid.surfaces];
 return boards.map((polygons,i)=>{
  const {u,side,n}=r.frame,edge=boardEdge(polygons,u);
  const y=edge?normal(edge.face)??n:n,z=unit(cross(u,y));
  const origin=mean(polygons.flat());
  const local=p=>{const d=sub(p,origin);return [dot(d,u),dot(d,y),dot(d,z)]};
  const faces=[],edges=new Map();
  for(const f of polygons){
   const p=f.map(local),out=normal(p);if(!out)continue;
   faces.push({p,n:out,marked:f===edge?.face});
   for(let j=0;j<p.length;j++){
    const a=p.at(j-1),b=p[j],k=segment(a,b),prev=edges.get(k);
    if(prev){prev.other=out;if(dot(prev.n,out)>1-1e-10)prev.flat=true}
    else edges.set(k,{a,b,n:out});
   }
  }
  const volume=r.volume??(r.bundle?solidMeasure(polygons).volume:r.solid.pieces.reduce((s,f)=>s+solidMeasure(f).volume,0));
  const length=r.pieceLengths?.[i]??r.stockLength;
  const id=r.mark??String(r.index+1)+(r.bundle?'.'+(i+1):'');
  const dimensions=[side,n].map(axis=>{
   const values=polygons.flat().map(p=>dot(p,axis));
   return (Math.max(...values)-Math.min(...values))*1000;
  });
  return {id,faces,edges:[...edges.values()].filter(e=>!e.flat),volume,length,dimensions,
   edge:edge&&{a:edge.a,b:edge.b,length:edge.length*1000,p:local(edge.p),q:local(edge.q)}};
 });
}

export function projectBoard(board,yaw=-.17,pitch=.72){
 const dir=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
 // Cull back-facing pairs before clipping. Numerical slivers at silhouette
 // vertices are below the model's one-micrometre contact tolerance.
 const edges=board.edges.filter(e=>!e.other||dot(e.n,dir)>1e-8||dot(e.other,dir)>1e-8);
 const view=projection({faces:board.faces,edges},dir),edge=board.edge;
 view.lines=view.lines.filter(([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6);
 return {...view,edge:edge&&view.faces.some(f=>f.marked)?[view.to(edge.p),view.to(edge.q)]:null};
}

export function boardGroups(rails){
 const groups=new Map();
 for(const r of rails)for(const board of boardViews(r)){
  // Keep handedness, cut topology, labelled edge and the stock orientation.
  const shape=board.faces.map(f=>(f.marked?'*':'')+f.p.map(key).sort().join('/')).sort();
  const signature=JSON.stringify([shape,board.dimensions.map(x=>Math.round(x*1e4)),board.edge&&key(board.edge.p)]);
  if(!groups.has(signature))groups.set(signature,{board,ids:[]});
  groups.get(signature).ids.push(board.id);
 }
 return [...groups.values()];
}
