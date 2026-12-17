// Vector overlays live in the same 800 × 800 plane as the prints. The
// facade is opaque in paint order, section overlays use the survey datum.
import {area,cutBox,pointInside} from '../src/space-contours.js';
import {deckTop} from '../src/space-zones.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {datum,trim} from './project-ink.mjs';
import {bounds,box,lerp} from './project-plan-geometry.mjs';
import {edgePairs,floor,path,ring} from './house-etch-view.mjs';

const key=([x,y])=>Math.round(x*1e6)+'/'+Math.round(y*1e6);
function loops(edges,id=key){
 const remaining=new Set(edges),at=new Map();
 for(const e of edges)for(const p of e){
  if(!at.has(id(p)))at.set(id(p),[]);
  at.get(id(p)).push(e);
 }
 const result=[];
 for(const first of remaining){
  const [start]=first,points=[start];
  let e=first,p=start;
  while(e){
   remaining.delete(e);
   p=id(p)===id(e[0])?e[1]:e[0];
   if(id(p)===id(start))break;
   points.push(p);
   e=at.get(id(p)).find(other=>remaining.has(other));
  }
  if(e&&points.length>=3)result.push(points);
 }
 return result;
}

// Use the original closed envelope and the same threshold as standingVolume.
// In a joined house there can be several disjoint level lines. Do not
// invent a bridge by sorting the vertices around a common centroid.
export function standingRings({model,stats}){
 const h=stats.standingHeight,edges=[];
 if(!stats.standingArea)return [];
 for(const {p,bottom} of model.faces){
  if(bottom)continue;
  const hits=[];
  for(const [[x,y,z],[u,v,w]] of edgePairs(p)){
   if((y>=h)!==(v>=h))hits.push(lerp([x,z],[u,w],(h-y)/(v-y)));
  }
  for(let i=1;i<hits.length;i+=2)if(key(hits[i])!==key(hits[i-1]))edges.push([hits[i-1],hits[i]]);
 }
 const rings=loops(edges),total=rings.reduce((n,r)=>n+area(r),0);
 return Math.abs(total-stats.standingArea)<1e-5?rings:[];
}

// Split each projected edge at crossings with other faces. Its two sides
// then have constant visible materials. This keeps the silhouette concave
// at a joint and cuts a covered window off exactly at the overlapping face.
function visibleRings(layers,kinds,screen=false){
 const lines=new Map(),edges=Object.fromEntries(kinds.map(kind=>[kind,new Map()]));
 // Split fragments may share only part of an edge. Weld the resulting
 // segments once, including at a three-way junction of a door reveal.
 const point=screen?([x,y])=>Math.round(x*1e4)+'/'+Math.round(y*1e4):key;
 const segment=(a,b)=>[point(a),point(b)].sort().join('|');
 for(const f of layers){
  if(screen)f.p=f.p.map(v=>v.map(trim)); // exactly as strokesSvg prints the faces
  f.bounds=bounds(f.p);
  for(const [a,b] of edgePairs(f.p)){
   const k=segment(a,b);
   if(point(a)!==point(b)&&!lines.has(k))lines.set(k,{a,b,rect:bounds([a,b])});
  }
 }
 const top=[...layers].reverse();
 for(const {a,b,rect:[l,r,t,h]} of lines.values()){
  const near=([L,R,T,H])=>L<=r+1e-6&&R>=l-1e-6&&T<=h+1e-6&&H>=t-1e-6;
  const faces=top.filter(f=>near(f.bounds));
  const owner=([x,y])=>faces.find(f=>pointInside(f.p,x,y));
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),cuts=[0,1];
  const side=([x,y])=>((x-a[0])*dy-(y-a[1])*dx)/length;
  const cut=([x,y])=>{
   const u=((x-a[0])*dx+(y-a[1])*dy)/(length*length);
   if(u>0&&u<1)cuts.push(u);
  };
  for(const {a:p,b:q,rect} of lines.values()){
   if(!near(rect))continue;
   const s=side(p),v=side(q);
   if(Math.abs(s)<1e-8)cut(p);
   if(Math.abs(v)<1e-8)cut(q);
   if(s*v<0)cut(lerp(p,q,s/(s-v)));
  }
  cuts.sort((x,y)=>x-y);
  for(let i=1;i<cuts.length;i++){
   const u=cuts[i-1],v=cuts[i];
   if((v-u)*length<1e-6)continue;
   const [x,y]=lerp(a,b,(u+v)/2),k=1e-7/length;
   const left=owner([x-dy*k,y+dx*k]),right=owner([x+dy*k,y-dx*k]);
   for(const kind of kinds)if(!!left?.[kind]!==!!right?.[kind]){
    const p=lerp(a,b,u),q=lerp(a,b,v);
    if(point(p)!==point(q))edges[kind].set(segment(p,q),[p,q]);
   }
  }
 }
 const closed=map=>loops([...map.values()],point).filter(p=>area(p)>(screen?.05:1e-9));
 return Object.fromEntries(kinds.map(kind=>[kind,closed(edges[kind])]));
}

// Match upperArea: the full mattress footprint counts once, including
// the part under the lower slope. Only the usable part of a net opening
// or flue sleeve is deducted. Perform the union in metres before projection.
export function usableLoftRings(c){
 if(!c?.upper)return [];
 const layers=[{p:c.usable,loft:true}];
 for(const bed of [c.bed,...c.extraBeds??[]])layers.push({p:box(bed),loft:true});
 for(const hole of [c.flue?.hole,...(c.hammock?.nets??[]).map(n=>n.box)]){
  if(!hole)continue;
  const p=cutBox(c.usable,hole);
  if(p.length>=3)layers.push({p});
 }
 return visibleRings(layers,['loft']).loft;
}

// Place the dimensions across the centre of the plan. Projecting the
// corners of a box around a circular dome could run off the paper.
function dimensions({source:{model},view},draw,project){
 const [[l,r],[lo,hi],[a,b]]=model.bounds;
 const x=(l+r)/2,z=(a+b)/2;
 function arrow(p,q){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
  if(len<1e-5)return '';
  const u=dx/len,v=dy/len,w=Math.min(11,len*.22);
  function tip([x,y],s){
   const point=k=>[x+s*u*w+v*k*w*.36,y+s*v*w-u*k*w*.36];
   return draw([[x,y],point(1),point(-1)]);
  }
  return draw([p,q],false)+tip(p,1)+tip(q,-1);
 }
 const width=arrow(project([l,lo,z]),project([r,lo,z]));
 const depth=arrow(project([x,lo,a]),project([x,lo,b]));
 const [u,,v]=view.all.reduce((a,b)=>a[1]>=b[1]?a:b);
 const height=arrow(view.at([u,lo,v]),view.at([u,hi,v]));
 return {width,depth,height,bounds:width+depth+height};
}

export function houseHighlights(scene,facade,mirror){
 const {source,view,plans,base,tent}=scene,{stats,plan}=source;
 const draw=(p,closed=true)=>path(mirror?p.map(([x,y])=>[800-x,y]):p,closed);
 // Tent panels are drawn in the door frame. The canopy's interior floor
 // follows the lining, while the two published areas use the outer shell.
 const project=tent?([x,y,z])=>{const [u,v]=plan.shell.local(x,z);return view.at([u,y,v])}:view.at;
 const world=p=>draw(p.map(project));
 const horizontal=p=>world(p.map(([x,z])=>[x,0,z]));
 const local=(p,y)=>p?.length>=3?world(p.map(([x,z])=>datum(plan,[x,y,z]))):'';
 const ground=plans.map(p=>world(floor(p.ring))).join('');
 const standing=standingRings(source).map(horizontal).join('');
 const terrace=base?plans.filter(p=>p.width).map(p=>
  world(ring(floor(p.rim),base.terrace.boards[0]?.top??0))+world(floor(p.ring))).join(''):'';
 const c=stats.hasLayout?plan.best:null;
 const net=(c?.hammock?.nets??[]).map(n=>local(box(n.box),deckTop)).join('');
 const loft=usableLoftRings(c).map(p=>local(p,deckTop)).join('');
 const water=c?.pool?local(c.pool.inner,c.pool.waterY):'';
 const sauna=c?.sauna?local(c.sauna.section?saunaGeometry(c.sauna).floor:c.sauna.shape,.012):'';
 const visible=visibleRings(facade,['windows','roof'],true);
 const contours=rings=>rings.map(p=>draw(p)).join('');
 return {ground,standing,terrace,loft,net,water,sauna,
  roof:contours(visible.roof),windows:contours(visible.windows),...dimensions(scene,draw,project)};
}
