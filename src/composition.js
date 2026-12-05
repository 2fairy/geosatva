// Exterior study in metres. Only original cell boundaries and real surface intersections survive.
import {build,defaults,add,sub,mul,dot,cross,mag,unit,mean,dist} from './geometry.js';
import {sectionShell,totalLength,symmetricShape} from './section-shell.js';
import {growHouse} from './house-size.js';
const E=1e-8,cache=new Map(),pal=(id,parent,dir,w=6,l=6,h=3.2)=>({id,parent,dir,w,l,h});
export function preset(type,n=type==='temple'?6:type==='court'?4:2){
 const c={type,join:.9,nodes:[pal(1,0,'root')],serial:1};resizeCount(c,n);return c;
}
export function append(c,side,selected){
 const i=c.nodes.length,root=c.nodes[0];let parent=root.id,dir=side;
 if(!dir){if(c.type==='temple'){dir=['top','left','right','back','front'][i-1]||'right'}
 else if(c.type==='court'){dir=i%2?'right':'back';parent=c.nodes[i%2?i-1:i-2].id}
 else dir='right'}
 if(side==='top'){parent=selected||root.id}
 else if(side||(!side&&c.type==='row')||(!side&&c.type==='temple'&&i>5)){
 const p=layout(c).filter(p=>p.role!=='top');p.sort((a,b)=>dir==='left'?a.x-b.x:b.x-a.x);parent=p[0].id}
 const id=++c.serial;const node=dir==='top'?pal(id,parent,dir,2.4,2.4,3.8):c.type==='temple'?pal(id,parent,dir,4.4,4.4,2.6):pal(id,parent,dir);
 c.nodes.push(node);return node
}
export function resizeCount(c,n){while(c.nodes.length<n)append(c);if(c.nodes.length>n)c.nodes.splice(n)}
function base(w,l,h,bays,size=1,strict=false){
 const key=[w,l,h,bays||0,size,strict].join('/');if(cache.has(key))return cache.get(key);
 if(cache.size>80)cache.clear();if(size!==1||strict){const r=growHouse(base(w,l,h,bays),size,base(w,l,h,0).faces.find(f=>f.p.length===6&&f.p.every(p=>Math.abs(p[1]-h)<1e-8)).p,strict);cache.set(key,r);return r}if(bays){const r=sectionShell(w,l,h,bays);cache.set(key,r);return r}
 const m=build({...defaults,w,l,h},symmetricShape),faces=m.panels.map(f=>({p:f.p.map(v=>mul(v,.001)),n:f.n})),floor=m.floor.map(v=>mul(v,.001));
 const r={faces,floor};if(cache.size>80)cache.clear();cache.set(key,r);return r;
}
const cells=local=>local.cells||[local];
// Translation interval in which the projected convex footprints overlap.
function touch(a,b,d){let lo=-Infinity,hi=Infinity;for(const poly of [a,b])for(let i=0;i<poly.length;i++){
 const e=sub(poly[(i+1)%poly.length],poly[i]),n=[-e[2],0,e[0]],v=dot(n,d),A=a.map(p=>dot(p,n)),B=b.map(p=>dot(p,n));
 const l=Math.min(...A)-Math.max(...B),h=Math.max(...A)-Math.min(...B);
 if(Math.abs(v)<E){if(l>E||h< -E)return -Infinity;continue}lo=Math.max(lo,Math.min(l/v,h/v));hi=Math.min(hi,Math.max(l/v,h/v));if(lo>hi+E)return -Infinity
 }return hi}
function seatAt(parent,child){
 let seat=Infinity,covered=0,area=0;
 for(const c of cells(child)){area+=polygonArea(c.floor);for(const b of cells(parent)){
 let overlap=c.floor;const mid=mean(b.floor);for(let i=0;i<b.floor.length&&overlap.length>=3;i++){const a=b.floor[i],d=sub(b.floor[(i+1)%b.floor.length],a);let n=unit([d[2],0,-d[0]]);if(dot(n,sub(mid,a))>0)n=mul(n,-1);
 overlap=clip(overlap,{n,k:dot(n,a)},true)}
 const ar=polygonArea(overlap);if(ar<1e-12)continue;covered+=ar;
 for(const p of overlap)for(const f of b.faces)if(f.n[1]>E)seat=Math.min(seat,(dot(f.n,f.p[0])-dot(f.n,p))/f.n[1]);
 }}return {seat,overhang:!Number.isFinite(seat)||seat<0||covered<area*(1-1e-7)}
}
export function layout(c){
 const out=[];for(const node of c.nodes){const size=node.size||1,local=base(node.w,node.l,node.h,node.bays,size,node.kit===true),parent=out.find(p=>p.id===node.parent);let x=0,y=0,z=0,overhang=false;
 if(parent){x=parent.x;z=parent.z;if(node.dir==='top'){
 let seat;({seat,overhang}=seatAt(parent.local,local));
 if(overhang)seat=parent.h*.55;y=parent.y+Math.max(.001,seat-Math.min(c.join*.25,parent.h*.15,node.h*size*.2))}else{
 const d=({left:[-1,0,0],right:[1,0,0],back:[0,0,-1],front:[0,0,1]})[node.dir],t=Math.max(...cells(parent.local).flatMap(a=>cells(local).map(b=>touch(a.floor,b.floor,d))));
 const limit=Math.min(d[0]?parent.w:parent.l,(d[0]?node.w:totalLength(node))*size)*.75;
 const delta=t-Math.min(c.join,limit);x+=delta*d[0];z+=delta*d[2];y=parent.y}}
 out.push({...node,w:node.w*size,h:node.h*size,l:totalLength(node)*size,x,y,z,role:node.dir==='top'?'top':'base',overhang,local})}
 return out
}
const polygonArea=p=>p.length<3?0:mag(p.slice(1,-1).reduce((sum,v,i)=>add(sum,cross(sub(v,p[0]),sub(p[i+2],p[0]))),[0,0,0]))/2;
function clip(p,plane,inside){
 const o=[];for(let i=0;i<p.length;i++){
 const a=p[i],b=p[(i+1)%p.length],u=dot(a,plane.n)-plane.k,v=dot(b,plane.n)-plane.k;
 if(inside?u<=E:u>=-E)o.push(a);if((u>E&&v< -E)||(u< -E&&v>E))o.push(add(a,mul(sub(b,a),u/(u-v))))}
 return o.filter((v,i)=>dist(v,o[(i+1)%o.length])>E)
}
function subtract(p,other,f,id){
 if(other.planes.some(pl=>p.every(v=>dot(v,pl.n)-pl.k>E)))return [p];
 // Identical supporting planes keep one owner in the shared region.
 if(id<other.id&&other.planes.some(pl=>!pl.virtual&&dot(pl.n,f.n)>1-1e-10&&Math.abs(pl.k-f.k)<E))return [p];
 let rem=p;const out=[];for(const pl of other.planes){
 if(!rem.some(v=>dot(v,pl.n)-pl.k>E))continue;
 if(!rem.some(v=>dot(v,pl.n)-pl.k< -E)){out.push(rem);return out}
 const part=clip(rem,pl,false);if(polygonArea(part)>E*E)out.push(part);rem=clip(rem,pl,true);if(rem.length<3)return out
 }return out
}
export const strictInside=(part,p)=>(part.solids||[part]).some(s=>s.planes.every(pl=>dot(p,pl.n)-pl.k< -1e-6));
const key=v=>v.map(x=>Math.round(x*1e6)).join('/');
function contours(faces){
 const lines=new Map();
 for(const f of faces)for(let i=0;i<f.p.length;i++){
 const a=f.p[i],b=f.p[(i+1)%f.p.length],len=dist(a,b);if(len<1e-7)continue;
 let u=mul(sub(b,a),1/len);if(u.find(x=>Math.abs(x)>1e-7)<0)u=mul(u,-1);
 const o=sub(a,mul(u,dot(a,u))),k=key(u)+'|'+key(o);
 if(!lines.has(k))lines.set(k,{u,o,r:[]});const line=lines.get(k),s=dot(line.u,a),t=dot(line.u,b);
 line.r.push({lo:Math.min(s,t),hi:Math.max(s,t),sign:s<t?1:-1,f});
 }
 const edges=[];for(const line of lines.values()){
 const stops=line.r.flatMap(r=>[r.lo,r.hi]).sort((a,b)=>a-b).filter((x,i,arr)=>!i||x-arr[i-1]>1e-7);let prev=null;
 for(let i=1;i<stops.length;i++){const lo=stops[i-1],hi=stops[i],mid=(lo+hi)/2,counts=new Map();
 for(const r of line.r){if(r.lo>mid||r.hi<mid)continue;const k=r.f.faceKey;const v=counts.get(k)||{f:r.f,s:0};v.s+=r.sign;counts.set(k,v)}
 const members=[...counts.values()].filter(r=>r.s).map(r=>r.f);
 if(!members.length||members.every(f=>f.bottom)){prev=null;continue}
 const signature=members.map(f=>f.faceKey).sort().join(','),owners=[...new Set(members.map(f=>f.id))];
 const normals=members.filter(f=>!f.bottom).map(f=>f.n),n=unit(normals.reduce(add,[0,0,0]));
 const a=add(line.o,mul(line.u,lo)),b=add(line.o,mul(line.u,hi));
 if(prev&&prev.signature===signature&&dist(prev.b,a)<1e-6){prev.b=b;continue}
 prev={a,b,n,signature,owners,seam:owners.length>1};edges.push(prev)
 }}
 return edges
}
export function exterior(input){
 const parts=input.map(d=>{const off=[d.x,d.y,d.z];const solids=cells(d.local).map((cell,j)=>{
 const floor=cell.floor.map(p=>add(p,off)),faces=cell.faces.map((f,i)=>({faceKey:f.panelId?d.id+'/'+f.panelId:[d.id,j,i].join('/'),id:d.id,n:f.n,original:f.original,fullArea:f.fullArea,ref:f.ref,p:f.p.map(p=>add(p,off))}));
 const bottom={id:d.id,faceKey:[d.id,j,'base'].join('/'),n:[0,-1,0],p:floor,bottom:true};
 if(dot(cross(sub(floor[1],floor[0]),sub(floor[2],floor[0])),bottom.n)<0)bottom.p=[...floor].reverse();
 const outer=cell.shell?cell.shell.map(f=>({n:f.n,p:[add(f.p[0],off)]})):faces;
 for(const f of faces)f.k=dot(f.n,f.p[0]);
 const planes=[...outer,bottom,...(cell.caps||[]).map(pl=>({...pl,p:[add(pl.p[0],off)]}))];
 for(const f of planes)f.k=dot(f.n,f.p[0]);
 const zs=floor.map(p=>p[2]);return {id:d.id,y:d.y,faces,bottom,planes,zmin:Math.min(...zs),zmax:Math.max(...zs)}
 });return {...d,solids}});
 const polys=[],all=parts.flatMap(d=>d.solids);
 function neighbours(d){return all.filter(o=>o.id!==d.id&&o.zmin<=d.zmax+E&&o.zmax>=d.zmin-E)}
 for(const d of all)for(const f of [...d.faces,d.bottom]){
 if(f.bottom&&d.y<E)continue;let pieces=[f.p];for(const other of neighbours(d))pieces=pieces.flatMap(p=>subtract(p,other,f,d.id));
 for(const p of pieces)if(polygonArea(p)>1e-9)polys.push({...f,p})}
 for(const part of parts)if(part.local.stock){const items=new Map();
 for(const f of polys)if(f.id===part.id&&!f.bottom){const item=items.get(f.faceKey)||{area:0,full:f.fullArea};item.area+=polygonArea(f.p);items.set(f.faceKey,item)}
 const stock=part.local.stock,span=i=>Math.max(...stock.p.map(p=>p[i]))-Math.min(...stock.p.map(p=>p[i])),whole=[...items.values()].filter(o=>Math.abs(o.area-o.full)<o.full*1e-7).length;
 part.template={w:span(0),l:span(2),whole,cut:items.size-whole,strict:stock.strict,carriers:stock.carriers}
 }
 const edges=contours(polys);const points=polys.flatMap(f=>f.p),bounds=[0,1,2].map(i=>points.reduce(([a,b],p)=>[Math.min(a,p[i]),Math.max(b,p[i])],[Infinity,-Infinity]));
 const volume=polys.reduce((sum,f)=>sum+f.p.slice(1,-1).reduce((a,p,i)=>{const tri=[f.p[0],p,f.p[i+2]];return a+polygonArea(tri)*mean(tri)[1]*f.n[1]},0),0);
 let footprint=0;for(const d of all.filter(p=>p.y<E)){let ps=[d.bottom.p];for(const other of neighbours(d))if(other.y<E)ps=ps.flatMap(p=>subtract(p,other,d.bottom,d.id));footprint+=ps.reduce((s,p)=>s+polygonArea(p),0)}
 return {parts,faces:polys,edges,bounds,volume,footprint,area:polys.reduce((s,f)=>s+polygonArea(f.p),0),seams:edges.filter(e=>e.seam).length,length:edges.reduce((s,e)=>s+dist(e.a,e.b),0),dim:Object.fromEntries(['w','h','l'].map((k,i)=>[k,bounds[i][1]-bounds[i][0]]))};
}
