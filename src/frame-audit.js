import {cross,dot,mag,mean,sub,unit} from './geometry.js';
import {otherRailIntersections} from './rail-intersections.js';

const eps=1e-6;
const limits=[
 'Сравниваются объёмные тела реек, обвязки входа и стоек. Допуск пересечений и контактов 0,001 мм.',
 'Контакт по площади и касание пола не подтверждают передачу нагрузки. Швы, крепёж и прочность не проверены.'
];
const bounds=points=>[0,1,2].map(k=>{
 let min=Infinity,max=-Infinity;
 for(const p of points){min=Math.min(p[k],min);max=Math.max(p[k],max)}
 return [min,max];
});
const near=(a,b)=>a.every(([lo,hi],i)=>lo<=b[i][1]+eps&&hi>=b[i][0]-eps);
function face(p){
 if(!Array.isArray(p)||p.length<3||!p.every(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)))return null;
 let best=0,n;
 for(let i=2;i<p.length;i++){
  const v=cross(sub(p[i-1],p[0]),sub(p[i],p[0])),a=mag(v);
  if(a>best){best=a;n=v}
 }
 if(best<1e-12)return null;
 n=unit(n);
 if(p.some(q=>Math.abs(dot(n,sub(q,p[0])))>eps))return null;
 return {p,n,b:bounds(p)};
}
function positiveContact(a,b){
 if(!near(a.b,b.b)||Math.abs(dot(a.n,b.n))<1-1e-9||b.p.some(p=>Math.abs(dot(a.n,sub(p,a.p[0])))>eps))return false;
 // In their common plane two convex faces must overlap along every edge
 // normal. A shared point or line alone is deliberately insufficient.
 for(const f of [a,b])for(const [i,p] of f.p.entries()){
  const edge=sub(f.p[(i+1)%f.p.length],p);
  if(mag(edge)<1e-10)continue;
  const n=unit(cross(a.n,edge)),x=a.p.map(v=>dot(v,n)),y=b.p.map(v=>dot(v,n));
  if(Math.min(Math.max(...x),Math.max(...y))-Math.max(Math.min(...x),Math.min(...y))<=eps)return false;
 }
 return true;
}
function cellVolume(faces){
 const o=mean(faces.flat());let volume=0;
 for(const p of faces)for(let i=2;i<p.length;i++)
  volume+=Math.abs(dot(sub(p[0],o),cross(sub(p[i-1],o),sub(p[i],o))))/6;
 return volume;
}
// The fitted band bends around multiple cladding facets. Its opposite skins
// share local XY, so pair their triangles into actual convex prisms. A convex
// hull of the entire band would fill the doorway and cause false clashes.
export function portalCells(surfaces,local){
 const cells=[],pairs=new Map();
 const key=p=>Math.round(p[0]*1e7)+','+Math.round(p[1]*1e7);
 for(const p of surfaces.flat()){
  const v=local(p),id=key(v);
  if(!pairs.has(id))pairs.set(id,[]);
  const list=pairs.get(id);
  if(!list.some(q=>Math.abs(q.z-v[2])<eps))list.push({z:v[2],p});
 }
 for(const list of pairs.values()){
  if(list.length!==2)return [];
  list.sort((a,b)=>a.z-b.z);
 }
 for(const tri of surfaces){
  const q=tri.map(local);
  if(Math.abs(cross(sub(q[1],q[0]),sub(q[2],q[0]))[2])<1e-11)continue;
  const nodes=q.map(v=>pairs.get(key(v)));
  if(q.every((p,i)=>Math.abs(p[2]-nodes[i][0].z)<eps))continue;
  if(!q.every((p,i)=>Math.abs(p[2]-nodes[i][1].z)<eps))return [];
  const other=nodes.map(n=>n[0].p);
  cells.push([tri,other,...tri.map((p,i)=>[p,tri[(i+1)%3],other[(i+1)%3],other[i]])]);
 }
 return cells;
}

export function frameAudit(m){
 const rows=[],items=[],members=m.opening?.members??[],posts=m.postStudy?.posts??[];
 const code=index=>index>=0?'№ '+(index+1):-index<=members.length?'В'+(-index):'С'+(-index-members.length);
 function include(index,name,kind,surfaces,pieces,rail){
  const row={index,mark:code(index),name,kind,issues:[],contacts:[],clashes:[],valid:false,grounded:false};
  rows.push(row);
  if(!surfaces?.length){row.issues.push('Тело не построено');return}
  const faces=surfaces.map(face);
  if(faces.some(f=>!f)){row.issues.push('Вырожденная грань или неверные координаты');return}
  const band=kind==='entry'&&m.opening?.cut?.local&&/обвязка/i.test(name)&&surfaces.every(p=>p.length===3);
  const cells=pieces?.length?pieces:band?portalCells(surfaces,m.opening.cut.local):[surfaces];
  if(!cells.length){row.issues.push('Не удалось сопоставить грани обвязки');return}
  if(cells.some(cell=>cell.length<4||cell.some(p=>!face(p))||cellVolume(cell)<1e-11)){
   row.issues.push('Вырожденное тело');return;
  }
  row.valid=true;
  const b=bounds(surfaces.flat());
  row.grounded=faces.some(f=>f.p.every(p=>Math.abs(p[1])<=eps));
  if(b[1][0]<-eps)row.issues.push('Тело ниже уровня пола');
  const ends=rail?['A','B'].map(k=>(rail.solid['end'+k+'Planes']??[]).filter(p=>p.neighbour!=null).flatMap(p=>p.polygons??[]).map(face).filter(Boolean)):[];
  items.push({row,faces,b,ends,seated:ends.map(side=>side.some(f=>f.p.every(p=>Math.abs(p[1])<=eps))),
   solid:{valid:true,pieces:cells,surfaces}});
 }
 for(const r of m.rails?.rails??[])include(r.index,'Рейка '+(r.index+1),'rail',r.solid?.surfaces,r.solid?.pieces,r);
 members.forEach((q,i)=>include(-1-i,q.name,'entry',q.surfaces,q.pieces));
 posts.forEach((q,i)=>include(-1-members.length-i,'Стойка '+(i+1),'post',q.surfaces));
 for(const [a,b] of otherRailIntersections([],items.map(q=>q.solid))){
  const x=items[a].row,y=items[b].row;
  x.clashes.push(y.index);y.clashes.push(x.index);
 }
 const sorted=items.toSorted((a,b)=>a.b[0][0]-b.b[0][0]);
 for(const [i,a] of sorted.entries())for(let j=i+1;j<sorted.length;j++){
  const b=sorted[j];
  if(b.b[0][0]>a.b[0][1]+eps)break;
  if(!near(a.b,b.b)||a.row.clashes.includes(b.row.index))continue;
  if(!a.faces.some(f=>b.faces.some(g=>positiveContact(f,g))))continue;
  for(const [u,v] of [[a,b],[b,a]]){
   u.row.contacts.push(v.row.index);
   u.ends.forEach((end,k)=>{if(!u.seated[k]&&end.some(f=>v.faces.some(g=>positiveContact(f,g))))u.seated[k]=true});
   if(u.row.kind==='post'&&u.faces.some(f=>Math.abs(f.n[1])>1e-6&&f.b[1][0]>u.b[1][0]+eps&&v.faces.some(g=>positiveContact(f,g))))u.head=true;
  }
 }
 for(const {row,ends,seated,head} of items){
  if(row.clashes.length)row.issues.push('Пересечение с '+row.clashes.map(code).join(', '));
  if(!row.grounded&&!row.contacts.length&&!row.clashes.length)row.issues.push('Нет площадки контакта с каркасом или полом');
  if(row.kind==='post'&&!head)row.issues.push('Не подтверждён контакт верха стойки');
  ends.forEach((end,k)=>{if(end.length&&!seated[k])row.issues.push('Нет контакта торца '+(k?'Б':'А'))});
 }
 return {rows,bad:rows.filter(r=>r.issues.length).length,limits:[...limits]};
}
