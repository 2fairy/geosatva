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

// Keep each starter cassette on its roof bay. When a tall lift exceeds
// the panel area limit, every bay meets its neighbours at the same levels.
export function skirtPanels(a,b,height,limit=panelLimit,longestBay=dist(a,b)){
 if(!Number.isFinite(limit)||limit<=0)throw new RangeError('Недопустимая площадь кассеты юбки');
 const rows=Math.max(1,Math.ceil(height*longestBay/limit-1e-8));
 const at=(p,row)=>[p[0],height*row/rows,p[2]];
 return Array.from({length:rows},(_,i)=>[at(a,i),at(b,i),at(b,i+1),at(a,i+1)]);
}

// Subdivide a vertical bay into planar wall panels. The central HEXA cell
// occupies three quarters of its bay, a diamond or triangle one half.
export function wallPanels(a,b,height,system,limit=panelLimit,longestBay=dist(a,b)){
 if(!Number.isFinite(limit)||limit<=0)throw new RangeError('Недопустимая площадь стеновой панели');
 const fraction=system==='tria'||system==='zome'?.5:.75;
 // Adjacent bays must agree on course levels even when their widths differ.
 const required=height*longestBay*fraction/limit;
 const rows=Math.max(1,Math.ceil(required-1e-8));
 const at=(t,y)=>[a[0]+t*(b[0]-a[0]),y,a[2]+t*(b[2]-a[2])];
 const result=[];
 // On a tall wall, end the first and last cell at a full-width shoulder.
 // The floor and roof then meet one panel per bay. At an interior course
 // boundary the two coplanar corner scraps form a single triangular panel.
 const staggered=rows>1&&system!=='tria';
 const shoulder=system==='zome'?.5:.25;
 const courses=staggered?Math.max(3,Math.ceil(required+2*shoulder-1e-8)):rows;
 const offset=staggered?shoulder:0;
 const levels=courses-2*offset;
 for(let row=0;row<courses;row++){
  const point=(t,y)=>at(t,height*(row+y-offset)/levels);
  const A=point(0,0),B=point(1,0),C=point(1,1),D=point(0,1);
  if(system==='tria'){result.push([A,B,C],[A,C,D]);continue}
  const foot=point(.5,0),peak=point(.5,1),left=point(0,shoulder),right=point(1,shoulder);
  const topLeft=point(0,1-shoulder),topRight=point(1,1-shoulder);
  const center=system==='zome'?[foot,right,peak,left]:[foot,right,topRight,peak,topLeft,left];
  if(!staggered){
   result.push([A,foot,left],[foot,B,right],[D,topLeft,peak],[peak,topRight,C],center);
   continue;
  }
  if(row>0){
   result.push([point(0,-shoulder),foot,left],[foot,point(1,-shoulder),right]);
  }
  if(row===0)center.shift();
  if(row===courses-1)center.splice(center.indexOf(peak),1);
  result.push(center);
 }
 return result;
}

// Extrude only the exposed, directed boundary of the finished union.
// Keeping the floor fixed also keeps the door sill and deck at the same datum.
export function raiseShell(m,height,contours,firstFloor=false,limit=panelLimit){
 m.firstFloor=firstFloor;
 if(height===0){m.skirtHeight=0;return m}
 if(!Number.isFinite(height)||height<0||height>3)throw new RangeError('Высота юбки вне диапазона 0–3000 мм');
 const up=([x,y,z])=>[x,y+height,z],ground=([x,,z])=>[x,0,z];
 const faces=m.faces.map(f=>f.bottom?f:{...f,p:f.p.map(up)});
 const source=new Map(faces.map(f=>[f.faceKey,f]));
 let count=0,area=0;
 const boundary=m.edges.filter(e=>Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))<=1e-6&&
  e.signature.split(',').filter(k=>source.has(k)&&!source.get(k).bottom).length===1);
 const longestBay=boundary.reduce((max,e)=>Math.max(max,dist(e.a,e.b)),0);
 for(const e of boundary){
  const keys=e.signature.split(',').filter(k=>source.has(k)&&!source.get(k).bottom);
  const key=keys[0],host=source.get(key),sign=e.faceDirections[key];
  const [a,b]=(sign>0?[e.a,e.b]:[e.b,e.a]).map(ground);
  const n=unit(cross(sub(b,a),[0,1,0]));
  const cells=firstFloor?wallPanels(a,b,height,m.system,limit,longestBay):skirtPanels(a,b,height,limit,longestBay);
  const wallBay=host.id+'/bay/'+count;
  for(const polygon of cells)faces.push({id:host.id,owners:e.owners,faceKey:host.id+'/skirt/'+count++,
   kind:firstFloor?'wall':'skirt',firstFloor,wallBay,skirt:true,host:key,
   hd6Type:!firstFloor&&m.hd6&&Math.abs(height-.403)<1e-7&&cells.length===1&&host.hd6Type?host.hd6Type+'1':undefined,p:polygon,n});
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
