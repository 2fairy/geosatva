// Composition in metres. Only two compatible module outlines open a joint.
import {hd6Shape,referenceShell} from "./house-shell.js";
import {add,sub,mul,dot,cross,mag,unit,dist,mean} from './geometry.js';
import {applyJointDepths,placeSide,defaultBearing,facePairs,planGap} from './docking.js';
import {totalLength} from './section-shell.js';
import {applyJointOffsets} from './joint-offset.js';
import {extendedShell} from './extended-shell.js';
import {modularShell,adaptiveShell} from './modular-shell.js';
import {placeFreeSide,placeFreeTop} from './free-placement.js';
import {applyCrownSlope} from './crown-slope.js';
import {strictSingleShell} from './strict-single.js';
import {systemMesh} from './system-mesh.js';
import {freeExterior} from './free-exterior.js';
const E=1e-8,cache=new Map(),pal=(id,parent,dir,w=6,l=6,h=3.2)=>({id,parent,dir,w,l,h});
export function preset(type,n=type==='temple'?6:type==='court'?4:2,freePlacement=false){
 const c={type,version:2,freePlacement,nodes:[pal(1,0,'root')],serial:1};resizeCount(c,n);return c;
}
export function append(c,side,selected){
 const i=c.nodes.length,root=c.nodes[0];let parent=root.id,dir=side;
 if(!dir){if(c.type==='temple'){dir=['top','left','right','back','front'][i-1]||'right'}
 else if(c.type==='court'){dir=i%2?'right':'back';parent=c.nodes[i%2?i-1:i-2].id}
 else dir='right'}
 if(side==='top'||(c.freePlacement&&side&&selected)){parent=selected||root.id}
 else if(side||(!side&&c.type==='row')||(!side&&c.type==='temple'&&i>5)){
 const p=layout(c).filter(p=>p.role!=='top');p.sort((a,b)=>dir==='left'?a.x-b.x:b.x-a.x);parent=p[0].id}
 const id=++c.serial;const node=dir==='top'?pal(id,parent,dir,2.4,2.4,3.8):c.type==='temple'?pal(id,parent,dir,4.4,4.4,2.6):pal(id,parent,dir);
 if(dir!=='top'&&(side||c.type!=='temple')){
 const anchor=c.nodes.find(n=>n.id===parent);for(const k of ['w','l','h','size','growth','bays','extendMiddle','systemMiddle'])if(anchor?.[k]!=null)node[k]=anchor[k]}
 if(c.system==='tria'||c.system==='zome')node.depth=dir==='top'?0:Math.round(node.w*(c.system==='zome' ? .42 : .35)*20)/20;
 c.nodes.push(node);
 if(!c.freePlacement&&!side&&c.type==='temple'&&dir!=='top'){const fitted=fitNeighbour(c,id);if(fitted)Object.assign(node,fitted)}
 return node
}
export function resizeCount(c,n){while(c.nodes.length<n)append(c);if(c.nodes.length>n)c.nodes.splice(n)}
function base(node,mirror,shedCrown,stock,strict=false,maxCellArea){
 const size=node.size||1,density=node.growth==='scale'?1:size;
 // Explicit old recipes remain reproducible for archived geometry fixtures.
 // Browser state is migrated to plain physical dimensions before layout.
 const args=[node.w*size,totalLength(node)*size,node.h*size],legacy=node.size!=null;
 const section=node.extendMiddle?[stock?.width??95,stock?.depth??45,!!stock?.proportional,!!stock?.compensate]:[];
 const key=args.concat(maxCellArea,node.fitGrid,legacy?density:'auto',!!strict,mirror,!!shedCrown,!!node.extendMiddle,section).join('/');
 if(!cache.has(key)){if(cache.size>80)cache.clear();let r=strict?strictSingleShell(...args,{maxCellArea,preferredTemplate:node.fitGrid,extendMiddle:!!node.extendMiddle,shedCrown,stock}):node.extendMiddle?extendedShell(...args,undefined,shedCrown,stock):legacy?modularShell(...args,density):adaptiveShell(...args);
 if(shedCrown&&!r.strictLayout&&!r.extension?.handlesCrown){
  const original=r;r=applyCrownSlope(r,5);
  const i=r.crownSlope.faceIndex;if(i!=null)r.topAnchor=mean(original.faces[i].p);
 }
 if(mirror){const flip=([x,y,z])=>[-x,y,z];if(r.topAnchor)r.topAnchor=flip(r.topAnchor);r.floor=r.floor.map(flip).reverse();r.faces=r.faces.map(f=>({...f,n:flip(f.n),p:f.p.map(flip).reverse()}))}
 cache.set(key,r)}return cache.get(key);
}
export function layout(c,{refine=false}={}){
 const out=[];for(const node of c.nodes){
 const size=node.size||1,parent=out.find(p=>p.id===node.parent),mirror=node.fixedMirror??(parent&&node.dir!=='top'?!parent.mirror:false);
 const part={...node,w:node.w*size,h:node.h*size,l:totalLength(node)*size,x:0,y:0,z:0,mirror,role:node.dir==='top'?'top':'base',maxCellArea:c.maxCellArea,local:null};
 if(c.hd6Pair&&c.nodes.length===2&&c.system==='hexa'&&!c.customGrid)part.local={...referenceShell(part),system:'hexa'};
 else if(hd6Shape(c))part.local=referenceShell(part);
 else if(c.system&&c.system!=='hexa')part.local=systemMesh(c.system,part,c.maxCellArea,refine,c.productionGrid);
 else part.local=base(node,mirror,node.roofSlope??(c.shedCrown===true),c.stock,c.strictPanels,c.maxCellArea);
 if(c.freePlacement&&c.stock)part.designStock=c.stock;
 if(!parent){out.push({...part,joint:'root'});continue}
 if(node.dir==='top'&&!c.freePlacement){
 // Incompatible roof/base rims are previews only. Keep both roofs intact.
 const floor=part.local.floor.map(p=>add(p,[parent.x,0,parent.z]));
 const below=out.filter(o=>planGap(floor,o.local.floor.map(p=>add(p,[o.x,0,o.z])))<1e-7);
 out.push({...part,x:parent.x,z:parent.z,y:Math.max(...below.map(p=>p.y+p.h))+.15,joint:'top-preview'});continue}
 if(c.freePlacement){
  const source=out.find(p=>p.id===node.reflectFrom&&p.parent===node.parent);
  if(source){out.push(reflectWing(parent,source,part));continue}
  const d=(node.dir==='top'?placeFreeTop:placeFreeSide)(parent,part,node.bearing??defaultBearing[node.dir]??0);
  for(const [key,p] of [['parentFace',parent],['childFace',d]])if(Number.isInteger(node[key])&&p.local.faces[node[key]]){
    d.link[key]=node[key];d.link.manual=true
  }
  out.push(d)
 }else out.push(placeSide(parent,part,out,node.bearing??defaultBearing[node.dir]))
 }return c.freePlacement?out:applyJointOffsets(applyJointDepths(out))
}
// Try the fewest changed dimensions first, preserving any compatible depth.
export function fitNeighbour(c,id){
 const n=c.nodes.find(p=>p.id===id),p=c.nodes.find(p=>p.id===n?.parent);
 if(!p||n.dir==='top')return;
 const size=p.size||1,ratio=(n.size||1)/size,from=[n.w,totalLength(n),n.h].map(v=>v*ratio),to=[p.w,totalLength(p),p.h];
 const candidates=Array.from({length:8},(_,mask)=>from.map((v,i)=>mask&(1<<i)?to[i]:v))
 .sort((a,b)=>cost(a)-cost(b));
 function cost(a){return a.reduce((s,v,i)=>s+(Math.abs(v-from[i])>1e-8?10+Math.abs(Math.log(v/from[i])):0),0)}
 for(const [w,l,h] of candidates){const config={...n,w,l:l/(totalLength(n)/n.l),h};
 if(p.size!=null)Object.assign(config,{size,growth:p.growth});
 if([config.w,config.l,config.h].some(v=>v<.1||v>1000))continue;
 const nodes=c.nodes.slice(0,c.nodes.indexOf(n)+1).map(d=>d.id===id?config:d);
 if(layout({...c,nodes}).at(-1).joint==='joined')return config}
}
const polygonArea=p=>p.length<3?0:mag(p.slice(1,-1).reduce((sum,v,i)=>add(sum,cross(sub(v,p[0]),sub(p[i+2],p[0]))),[0,0,0]))/2;
const key=v=>v.map(x=>Math.round(x*1e6)).join('/');
export function contours(faces){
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
 const signature=members.map(f=>f.faceKey).sort().join(','),owners=[...new Set(members.flatMap(f=>f.owners??[f.id]))];
 const normals=members.filter(f=>!f.bottom).map(f=>f.n),n=unit(normals.reduce(add,[0,0,0]));
 const a=add(line.o,mul(line.u,lo)),b=add(line.o,mul(line.u,hi));
 if(prev&&prev.signature===signature&&dist(prev.b,a)<1e-6){prev.b=b;continue}
 prev={a,b,n,signature,owners,seam:owners.length>1,faceDirections:Object.fromEntries(members.map(f=>[f.faceKey,Math.sign(counts.get(f.faceKey).s)]))};edges.push(prev)
 }}
 return edges
}
export function exterior(input,options){
 if(input.some(d=>d.link))return freeExterior(input,contours,options);
 const parts=input.map(d=>({...d,template:{hex:0,pent:0,half:0}})),joints=[],removed=new Set(),id=(d,i)=>d+'/0/'+i;
 for(const [i,d] of parts.entries())for(const other of parts.slice(0,i)){
 if(d.y>=other.y+other.h-E||other.y>=d.y+d.h-E)continue;
 const worldFloor=p=>p.local.floor.map(v=>add(v,[p.x,p.y,p.z]));
 const gap=planGap(worldFloor(d),worldFloor(other));
 if(gap< -1e-7)throw RangeError('Купола пересекаются');
 if(gap>1e-7||Math.abs(d.y-other.y)>E)continue;
 for(const j of facePairs(d,other)){const a=id(j.a,j.fa),b=id(j.b,j.fb);
 if(!removed.has(a)&&!removed.has(b)){removed.add(a);removed.add(b);
 const ring=d.local.faces[j.fa].p,ys=ring.map(p=>p[1]);joints.push({...j,height:Math.max(...ys)-Math.min(...ys),width:Math.max(...ring.flatMap(p=>ring.map(q=>Math.hypot(p[0]-q[0],p[2]-q[2]))))})}}
 }
 const faces=[],points=[];let volume=0,footprint=0,area=0;
 for(const d of parts){const off=[d.x,d.y,d.z];
 if(d.y<E)footprint+=polygonArea(d.local.floor);
 for(const [i,f] of d.local.faces.entries()){
 const p=f.p.map(v=>add(v,off)),faceKey=id(d.id,i),ar=polygonArea(f.p);
 points.push(...p);
 // Signed tetrahedra in the dome's local frame. The floor is at y=0.
 for(let i=1;i<f.p.length-1;i++)volume+=dot(f.p[0],cross(f.p[i],f.p[i+1]))/6;
 if(removed.has(faceKey))continue;d.template[f.kind]=(d.template[f.kind]??0)+1;area+=ar;faces.push({...f,id:d.id,p,faceKey})
 }}
 const edges=contours(faces),bounds=[0,1,2].map(i=>points.reduce(([a,b],p)=>[Math.min(a,p[i]),Math.max(b,p[i])],[Infinity,-Infinity]));
 return {parts,faces,edges,bounds,volume,footprint,area,joints,seams:edges.filter(e=>e.seam).length,length:edges.reduce((s,e)=>s+dist(e.a,e.b),0),dim:Object.fromEntries(['w','h','l'].map((k,i)=>[k,bounds[i][1]-bounds[i][0]]))};
}

// The first wing supplies the actual planes. Reflect the complete placed mesh,
// including the crown slope, so even an asymmetric port selection is paired.
export function addWings(c,parent){
 if(c.nodes.length>6)return;
 const right=append(c,'right',parent),left=append(c,'left',parent);
 if(!c.system||c.system==='hexa')right.depth=left.depth=Math.round(right.w*2/3*20)/20;
 const root=c.nodes[0];
 if(c.strictPanels&&c.freePlacement&&c.nodes.length===3&&root.id===parent&&root.w===6&&root.l===6&&root.h===3.2){
  root.separateCrowns=true;
  right.depth=left.depth=1.5;
 }
 left.reflectFrom=right.id;
 return right
}
export function syncWings(c,n){
 const peer=c.nodes.find(p=>p.id===n.reflectFrom||p.reflectFrom===n.id);
 if(!peer)return;
 for(const key of ['w','l','h','extendMiddle','systemMiddle','depth','shiftZ','fitGrid'])peer[key]=n[key];
 peer.shiftX=-(n.shiftX??0);
 const a=n.bearing??defaultBearing[n.dir];
 peer.bearing=a<0?-180-a:180-a;
}
function reflectWing(parent,source,part){
 const flip=([x,y,z])=>[-x,y,z],point=([x,y,z])=>[2*parent.x-x,y,z];
 const s=source.local,l=source.link;
 const local={...s,faces:s.faces.map(f=>({...f,p:f.p.map(flip).reverse(),n:flip(f.n)})),floor:s.floor.map(flip).reverse(),
  intrinsicAxes:s.intrinsicAxes?.map(flip),topAnchor:s.topAnchor&&flip(s.topAnchor)};
 return {...part,local,x:2*parent.x-source.x,y:source.y,z:source.z,joint:'free',mirror:!source.mirror,
  link:{...l,child:part.id,bearing:part.bearing??180,normal:flip(l.normal),portalNormal:flip(l.portalNormal),
   tangent:mul(flip(l.tangent),-1),anchor:point(l.anchor),nominal:point(l.nominal),offset:-l.offset}}
}
