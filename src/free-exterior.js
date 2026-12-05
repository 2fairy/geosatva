import {add,sub,cross,dot,mag,dist,unit} from './geometry.js';
import {planGap} from './docking.js';
import {freeUnionCells} from './free-union.js';
import {planMergedShell} from './merged-shell.js';
import {localSeamSolids} from './local-seam.js';
import {planSideBlend} from './side-blend.js';
import {planRoofSeat} from './roof-seat.js';
import {buildFreeBridge,elevatedOverlap} from './free-bridge.js';
const eps=1e-7;
const off=d=>[d.x,d.y,d.z];
const floor=d=>d.local.floor.map(p=>add(p,off(d)));
const area=p=>p.slice(1,-1).reduce((s,v,i)=>s+mag(cross(sub(v,p[0]),sub(p[i+2],p[0])))/2,0);
function separatedProjection(points,other,footprints){
 const axes=[[1,0,0],[0,0,1]];
 for(const ring of footprints)for(const [i,p] of ring.entries()){
  const v=sub(p,ring[(i+1)%ring.length]);if(mag(v)>eps)axes.push(unit([v[2],0,-v[0]]))
 }
 for(const n of axes){
  const a=points.map(p=>dot(p,n)),b=other.map(p=>dot(p,n));
  if(Math.min(...a)-Math.max(...b)>eps||Math.min(...b)-Math.max(...a)>eps)return true
 }
 return false
}
function shell(d){
 const rim=floor(d);
 if(rim.reduce((sum,p,i)=>sum+cross(sub(p,rim[0]),sub(rim[(i+1)%rim.length],rim[0]))[1],0)>0)rim.reverse();
 return [...d.local.faces.map((f,i)=>({...f,id:d.id,faceKey:d.id+'/0/'+i,p:f.p.map(p=>add(p,off(d)))})),
  {p:rim,n:[0,-1,0],id:d.id,faceKey:d.id+'/floor',bottom:true}];
}
// A cut can leave separate islands of the same original module. Only fragments
// sharing a positive-length boundary belong to one physical panel.
function connectedFragments(a,b){
 for(let i=0;i<a.length;i++){
  const p=a[i],q=a[(i+1)%a.length],l=dist(p,q);if(l<eps)continue;
  const u=unit(sub(q,p));
  for(let j=0;j<b.length;j++){
   const r=sub(b[j],p),s=sub(b[(j+1)%b.length],p);
   if(mag(cross(u,r))>eps||mag(cross(u,s))>eps)continue;
   const x=dot(r,u),y=dot(s,u);
   if(Math.min(l,Math.max(x,y))-Math.max(0,Math.min(x,y))>eps)return true
  }
 }
 return false
}
function splitIslands(faces){
 const groups=new Map();for(const f of faces){if(!groups.has(f.faceKey))groups.set(f.faceKey,[]);groups.get(f.faceKey).push(f)}
 for(const [key,items] of groups){
  if(items.length<2)continue;
  const unseen=new Set(items);let island=0;
  while(unseen.size){
   const first=unseen.values().next().value,stack=[first];unseen.delete(first);
   while(stack.length){const f=stack.pop();if(island)f.faceKey=key+'/piece-'+island;
    for(const g of unseen)if(connectedFragments(f.p,g.p)){unseen.delete(g);stack.push(g)}
   }
   island++
  }
 }
}
export function freeExterior(input,contours,{preview=false}={}){
 const parts=input.map(d=>({...d,template:{hex:0,pent:0,half:0,cut:0,transition:0}}));
 const solids=parts.map(shell),joints=[];
 for(const d of parts){
  if(!d.link)continue;
  const parent=parts.find(p=>p.id===d.parent),index=parts.indexOf(parent),childIndex=parts.indexOf(d);
  // Keep the landing of every existing passage and reserve facing modules
  // used by other neighbours, including branches that are built later.
  // A detached ground dome has no landing to reserve. Any separating
  // horizontal projection proves even the convex envelope of this pair
  // misses it; use every shell vertex so an overhanging face stays protected.
  const detached=new Set();
  if(d.dir!=='top'&&Math.abs(parent.y)<eps&&Math.abs(d.y)<eps){
   const envelope=[...solids[index],...solids[childIndex]].flatMap(f=>f.p);
   for(const third of parts){
    if(third===parent||third===d||third.dir==='top'||Math.abs(third.y)>eps)continue;
    const points=solids[parts.indexOf(third)].flatMap(f=>f.p);
    if(points.length&&separatedProjection(envelope,points,[floor(parent),floor(d),floor(third)]))detached.add(third)
   }
  }
  const canCut=(part,n,k)=>{
   const beyond=p=>dot(p,n)>k+eps;
   const body=solids[parts.indexOf(part)];
   if(body.some(f=>f.sideCap&&f.p.some(beyond)))return false;
   for(const bridge of solids.slice(parts.length)){
    if(bridge.some(f=>f.owners?.includes(part.id)&&f.p.some(beyond)))return false
   }
   for(const third of parts){
    if(third===parent||third===d||detached.has(third))continue;
    const link=third.parent===part.id?third.link:part.parent===third.id?part.link:null;
    if(!link)continue;
    const i=third.parent===part.id?link.parentFace:link.childFace;
    if(part.local.faces[i]?.p.some(p=>beyond(add(p,off(part)))))return false;
    const other=solids[parts.indexOf(third)];
    if(!other.some(f=>f.p.some(beyond)))continue;
    const values=(body,ax)=>body.flatMap(f=>f.p.map(p=>p[ax]));
    if([0,1,2].every(ax=>{
     const a=values(body,ax),b=values(other,ax);
     return Math.max(...a)>=Math.min(...b)-eps&&Math.max(...b)>=Math.min(...a)-eps
    }))return false
   }
   return true
  };
  // Exactly coincident domes already have one unchanged exterior.
  const independent=parts.length===2+detached.size;
  const merged=dist(off(parent),off(d))>eps&&independent
   ?planMergedShell([parent,d],[solids[index],solids[childIndex]],contours):null;
  if(merged){solids[index]=merged.body;solids[childIndex]=[]}
  const seat=merged?null:planRoofSeat(parent,d,solids[index],solids[childIndex],contours);
  const blend=merged||seat?null:planSideBlend(parent,d,solids[index],solids[childIndex],contours,canCut,{refineFoot:independent});
  const bridge=d.dir==='top'&&!seat?buildFreeBridge(parent,d):null;
  if(blend){solids[index]=blend.parentBody;solids[childIndex]=blend.childBody;solids.push(blend.solid)}
  if(seat){
   if(seat.upper)solids[childIndex]=seat.upper;
   solids.push(seat.collar)
  }
  if(bridge)for(const piece of bridge.pieces??[bridge.faces])solids.push(piece.map(f=>({...f,id:d.id,owners:[parent.id,d.id]})));
  let kind='bridge';
  if(!seat&&!bridge){
   const a=floor(parent),b=floor(d);
   if(d.dir==='top'&&Math.abs(d.y-parent.y)>eps)kind=elevatedOverlap(parent,d,a,b)?'overlap':'open';
   else {const gap=planGap(a,b);kind=gap < -eps?'overlap':gap<=eps?'touch':'open'}
  }
  const wholeFoot=seat||bridge?.roofModule!=null;
  const j={a:d.id,b:parent.id,fa:wholeFoot?null:d.link.childFace,
   fb:seat?null:bridge?.roofModule??d.link.parentFace,kind,depth:d.depth??0,offset:d.offset??0};
  if(merged)j.mergedShell=merged.info;
  if(blend)j.sideBlend=blend.info;
  if(seat)j.roofSeat=seat.info;
  else if(bridge?.roofModule!=null)j.roofFallback=true;
  joints.push(j);d.connection=j
 }
 const patches=preview?[]:localSeamSolids(parts,solids,contours);
 for(const patch of patches)solids.push(patch.solid);
 return measureBodies(parts,solids,joints,contours,patches)
}
export {shell as sourceBody};
export function measureBodies(input,solids,links,contours,patches=[]){
 const joints=links.map(j=>({...j})),parts=input.map(d=>({...d,connection:joints.find(j=>j.a===d.id),
  template:{hex:0,pent:0,half:0,cut:0,transition:0}}));
 const cells=freeUnionCells(solids),faces=[],seen=new Set(),bounds=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
 let footprint=0,volume=0,surface=0;
 for(const f of cells){
  const ar=area(f.p);
  for(const p of f.p)for(let k=0;k<3;k++){bounds[k][0]=Math.min(bounds[k][0],p[k]);bounds[k][1]=Math.max(bounds[k][1],p[k])}
  volume+=dot(f.p[0],f.n)*ar/3;
  if(f.bottom&&Math.abs(f.p[0][1])<eps){footprint+=ar;continue}
  surface+=ar;const kind=f.bottom?'transition':f.kind==='transition'?'transition':f.trimmed?'cut':f.kind;
  faces.push({...f,bottom:false,kind});
 }
 splitIslands(faces);
 for(const f of faces)if(!seen.has(f.faceKey)){seen.add(f.faceKey);parts.find(p=>p.id===f.id).template[f.kind]++}
 for(const d of parts){if(!d.connection)continue;
  if(Object.values(d.template).every(v=>v===0))d.connection.kind='contained';
  else if(d.connection.kind==='bridge'&&!d.template.transition)d.connection.kind='overlap'
 }
 const edges=contours(faces);
 const localSeams=patches.map(({owners,width,chord})=>{
  const edge=chord&&edges.find(e=>[e.a,e.b].some(p=>dist(p,chord.a)<eps)&&[e.a,e.b].some(p=>dist(p,chord.b)<eps));
  const result={owners,width,chord:edge?chord:null};
  const j=joints.find(j=>owners.includes(j.a)&&owners.includes(j.b));
  if(j)j.localSeam={width,chord:result.chord??j.localSeam?.chord??null,count:(j.localSeam?.count??0)+1};
  return result
 });
 const m={localSeams,freePlacement:true,parts,faces,edges,bounds,volume,footprint,area:surface,joints,seams:edges.filter(e=>e.seam).length,
  length:edges.reduce((s,e)=>s+dist(e.a,e.b),0),dim:Object.fromEntries(['w','h','l'].map((k,i)=>[k,bounds[i][1]-bounds[i][0]]))}
 return m
}
