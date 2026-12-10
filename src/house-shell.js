import {hd6Reference} from './hd6-reference.js';
import {cross,dot,dist,sub,unit} from './geometry.js';

export const hd6Size={w:7.023857148065131,l:7.071290658017991,h:4.069731693749054};
import {panelSizes} from "./modular-shell.js";
export const hd6Shape=c=>(c.design==='hd6'||c.shellFamily==='hd6')&&c.nodes.length===1&&(c.system??'hexa')==='hexa'&&!c.customGrid&&
 (!c.productionGrid||panelSizes(referenceShell(c.nodes[0]).faces).maxArea<=hd6Limits.maxArea+1e-8);
let sourceHD6;
export function referenceShell(part){
 const r=sourceHD6??=hd6Reference();
 const map=([x,y,z])=>[x*part.w/hd6Size.w,y*part.h/hd6Size.h,z*part.l/hd6Size.l];
 const faces=[...r.panels,...r.entry.removed].sort((a,b)=>a.id-b.id).map(f=>{
  const p=f.p.map(map),n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  return {p,n,kind:f.base.length?'half':p.length===5?'pent':'hex',hd6Type:f.type,referenceWindow:[15,30].includes(f.id)};
 });
 return {faces,floor:r.rim.map(map),meshInfo:{template:'HD6'}};
}

const reference=referenceShell(hd6Size);
const skirt=reference.floor.map((a,i)=>{
 const b=reference.floor.at(i-1),up=([x,,z])=>[x,.403,z];
 return {p:[a,b,up(b),up(a)]};
});
export const hd6Limits=panelSizes([...reference.faces,...skirt]);
export const panelLimit=Math.floor(hd6Limits.maxArea*100)/100;

// Extrude only the exposed, directed boundary of the finished union.
// Keeping the floor fixed also keeps the door sill and deck at the same datum.
export function raiseShell(m,height,contours){
 if(height===0){m.skirtHeight=0;return m}
 if(!Number.isFinite(height)||height<0||height>3)throw new RangeError('Высота юбки вне диапазона 0–3000 мм');
 const up=([x,y,z])=>[x,y+height,z],ground=([x,,z])=>[x,0,z];
 const faces=m.faces.map(f=>f.bottom?f:{...f,p:f.p.map(up)});
 const source=new Map(faces.map(f=>[f.faceKey,f]));
 let count=0,area=0;
 for(const e of m.edges){
  if(Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))>1e-6)continue;
  const keys=e.signature.split(',').filter(k=>source.has(k)&&!source.get(k).bottom);
  if(keys.length!==1)continue;
  const key=keys[0],host=source.get(key),sign=e.faceDirections[key];
  const [a,b]=(sign>0?[e.a,e.b]:[e.b,e.a]).map(ground);
  const p=[a,b,up(b),up(a)],n=unit(cross(sub(b,a),[0,1,0]));
  faces.push({id:host.id,owners:e.owners,faceKey:host.id+'/skirt/'+count++,kind:'skirt',skirt:true,host:key,
   hd6Type:host.hd6Type?host.hd6Type+'1':undefined,p,n});
  area+=height*dist(a,b);
 }
 const edges=contours(faces);
 m.faces=faces;m.edges=edges;m.skirtHeight=height;
 m.bounds[1][1]+=height;m.dim.h+=height;
 m.area+=area;
 if(m.volume!=null&&m.footprint!=null)m.volume+=height*m.footprint;
 m.seams=edges.filter(e=>e.seam).length;m.length=edges.reduce((s,e)=>s+dist(e.a,e.b),0);
 if(m.strictPanels)m.strictPanels.count+=count;
 for(const part of m.parts){
  if(part.dir==='top')part.y+=height;
  else part.template.skirt=faces.filter(f=>f.skirt&&f.id===part.id).length;
 }
 return m;
}

// A horizontal trim of the joined exterior. The discarded part is below the
// floor and the unchanged upper courses are translated to the new datum.
export function trimShell(m,cut,contours){
 if(!cut)return m;
 if(!Number.isFinite(cut)||cut<0||cut>=Math.min(...m.parts.filter(p=>p.dir!=='top').map(p=>p.h))||cut>1.5)
  throw new RangeError('Срез должен быть ниже вершины каждого купола');
 if(m.parts.some(p=>p.dir==='top'&&p.y<=cut))throw new RangeError('Срез пересекает верхний ярус');
 const faces=[];
 let area=0,volume=0,footprint=0;
 const box=Array.from({length:3},()=>[Infinity,-Infinity]);
 for(const f of m.faces){
  if(f.bottom)continue;
  const p=[];
  for(const [i,a] of f.p.entries()){
   const b=f.p[(i+1)%f.p.length],s=a[1]-cut,t=b[1]-cut;
   if(s>=-1e-8)p.push([a[0],Math.max(0,s),a[2]]);
   if(s>1e-8&&t< -1e-8||s< -1e-8&&t>1e-8){
    const u=s/(s-t);p.push([a[0]+u*(b[0]-a[0]),0,a[2]+u*(b[2]-a[2])]);
   }
  }
  if(p.length<3)continue;
  const changed=f.p.some(v=>v[1]<cut-1e-8);
  const a=p.slice(2).reduce((sum,q,i)=>sum+dot(f.n,cross(sub(p[i+1],p[0]),sub(q,p[0])))/2,0);
  if(a<1e-10)continue;
  area+=a;volume+=a*dot(f.n,p[0])/3;footprint+=a*f.n[1];
  for(const q of p)for(let k=0;k<3;k++){
   box[k][0]=Math.min(box[k][0],q[k]);box[k][1]=Math.max(box[k][1],q[k]);
  }
  faces.push({...f,p,...(changed?{kind:'cut',trimmed:true,floorTrim:true,hd6Type:undefined}:{})});
 }
 if(!faces.length||footprint<=0)throw new RangeError('Срез не образует основания');
 const edges=contours(faces);
 for(const part of m.parts){
  if(part.dir==='top')part.y-=cut;
  part.template={pent:0,hex:0,half:0,triangle:0,diamond:0,cut:0,transition:0};
  for(const f of faces)if(f.id===part.id)part.template[f.kind]=(part.template[f.kind]??0)+1;
 }
 if(m.strictPanels)m.strictPanels.count=new Set(faces.map(f=>f.faceKey)).size;
 const complete=m.strictPanels?.complete!==false;
 return {...m,hd6:false,hd6Scale:null,cutHeight:cut,faces,edges,area,volume:complete?volume:null,footprint:complete?footprint:null,
  bounds:box,dim:Object.fromEntries(['w','h','l'].map((k,i)=>[k,box[i][1]-box[i][0]])),
  seams:edges.filter(e=>e.seam).length,length:edges.reduce((s,e)=>s+dist(e.a,e.b),0)};
}
