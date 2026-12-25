// Nominal geometry in editor metres, Y up. Both WebGL and the Sculta bake
// consume these same blanks. Only the analytical seam bars need mitre cuts.
import {add,sub,dot,cross,unit,mag,dist,mul} from './geometry.js';
import {buildRailSolids} from './rail-ends.js';

const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
export const segmentKey=(a,b)=>[key(a),key(b)].sort().join('|');
export const boxOf=points=>[0,1,2].map(i=>points.reduce(([lo,hi],p)=>[Math.min(lo,p[i]),Math.max(hi,p[i])],[Infinity,-Infinity]));
const serial=(letter,i)=>letter+String(i+1).padStart(3,'0');
const check=p=>p?.length===3&&p.every(Number.isFinite);

function axes(a,b,normal){
 const u=unit(sub(b,a));
 const side=cross(normal??(Math.abs(u[1])>.99?[0,0,1]:[0,1,0]),u);
 if(mag(side)<1e-8)throw Error('Направление сечения совпадает с осью рейки');
 return {u,side:unit(side),n:unit(cross(u,side))};
}

export function timberAssembly(){
 const panels=[],beams=[],edges=new Map(),placed=new Map(),duplicates=[];
 function panel(points,kind,name,options={}){
  const p=points.slice();
  if(p.length<3||!p.every(check))throw Error('Неверные вершины · '+name);
  const sum=p.reduce((v,a,i)=>add(v,cross(sub(a,p[0]),sub(p[(i+1)%p.length],p[0]))),[0,0,0]);
  const area=mag(sum)/2;
  if(area<1e-9)throw Error('Нулевая площадь · '+name);
  let n=unit(sum);
  if(options.normal&&dot(n,options.normal)<0){p.reverse();n=mul(n,-1)}
  const error=Math.max(...p.map(v=>Math.abs(dot(n,sub(v,p[0])))));
  if(error>1e-6)throw Error('Неплоская грань · '+name+' · '+error);
  const id=serial('P',panels.length);
  const part={id,name,kind,n,p,area,error,cell:options.cell??id,thickness:options.thickness??(kind==='floor'?.04:0),
   rim:options.rim??['metal','glass','siding'].includes(kind)};
  if(options.liningShell)part.liningShell=options.liningShell;
  panels.push(part);
  return part;
 }
 function beam(a,b,width,depth,kind,name,normal){
  if(!check(a)||!check(b)||dist(a,b)<1e-6||!(width>0&&depth>0))throw Error('Неверное сечение или длина · '+name);
  const key=segmentKey(a,b);
  if(placed.has(key)){
   duplicates.push({id:placed.get(key).id,name});
   return placed.get(key);
  }
  const part={id:serial('B',beams.length),a,b,width,depth,kind,name,frame:axes(a,b,normal),length:dist(a,b)};
  beams.push(part);placed.set(key,part);
  return part;
 }
 function edge(a,b,n,kind='wood',name='Ребро',width=.075,depth=.115){
  const key=segmentKey(a,b);
  if(!edges.has(key))edges.set(key,{a,b,kind,name,width,depth,normals:[]});
  const item=edges.get(key);
  if(!item.normals.some(v=>dist(v,n)<1e-7))item.normals.push(n);
 }
 function finish(floorY){
  const ribs=[];
  for(const {a,b,kind,name,width,depth,normals} of edges.values()){
   const axis=normals.reduce(add,[0,0,0]);
   if(mag(axis)<1e-6)throw Error('Встречные нормали · '+name);
   const r=beam(a,b,width,depth,kind,name,unit(axis));
   if(r.section)continue;
   if(Math.min(a[1],b[1])>=floorY-1e-8)r.floorY=floorY;
   const w=width/2;
   // The outer shoulders follow both adjacent planes. Keep the centre
   // of the ridge at the exact panel boundary for common end cuts.
   const slope=Math.max(...normals.map(n=>Math.abs(dot(n,r.frame.side))/Math.max(.001,dot(n,r.frame.n))));
   const drop=Math.min(depth*.8,w*slope);
   r.section=[[-w,-depth],[w,-depth],[w,-drop],...(drop>1e-8?[[0,0]]:[]),[-w,-drop]];
   ribs.push(r);
  }
  const solids=buildRailSolids(ribs);
  for(const [i,r] of ribs.entries()){
   const solid=solids[i];
   if(!solid.valid)throw Error('Не удалось подрезать '+r.id+' · '+r.name+' · '+solid.issues.join(', '));
   r.solid=solid;
   const x=solid.surfaces.flat().map(p=>dot(p,r.frame.u));
   r.length=Math.max(...x)-Math.min(...x);
  }
  return {panels,beams,duplicates};
 }
 return {beam,panel,edge,finish};
}
