// Draw visible Sculta blanks in plan coordinates. A solid prints as an
// outline and a few internal ridges, never as its tessellation.
import {Color,Matrix4,Vector3} from 'three';
import {detailAssembly} from '../src/space-details.js';
import {cords} from '../src/space-hammock-plan.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {deckTop} from '../src/space-zones.js';
import {area} from '../src/space-contours.js';
import {mean,dist} from '../src/geometry.js';
import {bounds,lerp} from './project-plan-geometry.mjs';
import {dark,paper,datum} from './project-ink.mjs';
import {hull,path,mark,shape,clip,edgePairs} from './house-etch-view.mjs';

function blanks(geometry){
 const v=geometry.attributes.position;
 let start=0;
 // Some mill runs are stored as a single buffer. Their separate blanks
 // must stay separate; the silhouette of a whole run would fill its gaps.
 const runs=(geometry.userData.scultaCuts??[v.count]).map(stop=>{
   const distinct=new Map();
   for(let i=start;i<stop;i++){
    const p=new Vector3().fromBufferAttribute(v,i);
    distinct.set(p.toArray().join(','),p);
   }
   start=stop;
   return [...distinct.values()];
  });
 return runs.map(vertices=>{
  const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate();
  for(const p of vertices){lo.min(p);hi.max(p)}
  const box=Array.from({length:8},(_,k)=>new Vector3(k&1?hi.x:lo.x,k&2?hi.y:lo.y,k&4?hi.z:lo.z));
  const square=/ · (stem|stock|upholstery)$/.test(geometry.name);
  return {vertices,box,square};
 });
}

function cabinet({box,vertices,square},matrix,color,plan,view,open){
 const world=p=>datum(plan,p.clone().applyMatrix4(matrix).toArray());
 const corners=box.map(world),points=corners.map(view.at);
 const [l,r,t,b]=bounds(points),size=Math.max(r-l,b-t);
 if(size<3.1||(r-l)*(b-t)<5)return;
 const outline=hull((square&&vertices.length===8)?points:vertices.map(q=>view.at(world(q))),.23);
 const extent=area(outline);
 if(extent<3.1)return;
 const black=.213*color.r+.715*color.g+.072*color.b<.031;
 const level=corners.map(view.depth),near=level.indexOf(Math.max(...level));
 let ridges='';
 if(square&&extent>32){
  for(const bit of [1,2,4]){
   const a=points[near],b=points[near^bit],length=dist(a,b);
   if(length>2.5)ridges+=path([a,lerp(a,b,1-.6/length)]);
  }
 }
 const ink='<path d="'+path(outline,true)+'"'+(open?' fill="none"':black?' fill="'+dark+'"':'')+
  (extent<25?' stroke-width=".65"':extent>450?' stroke-width="1.85"':'')+'/>'+
  (ridges?mark(ridges,.89,black?paper:dark):'');
 const ranges=[0,1,2].map(k=>{
  const axis=corners.map(q=>q[k]);
  return [Math.min(...axis),Math.max(...axis)];
 });
 return {ink,l,r,t,b,ranges,depth:view.depth(mean(corners)),behind:[]};
}

// Place pieces of a desk over their legs, or the keys over their stand,
// even when the centre of the longer piece is farther from the eye.
function order(parts,{direction}){
 parts.sort((a,b)=>a.l-b.l);
 for(let i=0;i<parts.length;i++){
  const a=parts[i];
  for(let j=i+1;j<parts.length&&parts[j].l<a.r;j++){
   const b=parts[j];
   if(a.b<b.t||b.b<a.t)continue;
   for(const k of [1,0,2]){
    const [u,v]=a.ranges[k],[s,t]=b.ranges[k];
    if(v>s+.001&&t>u+.001)continue;
    if((v<=s+.001)===(direction[k]>0))b.behind.push(a);
    else a.behind.push(b);
    break;
   }
  }
 }
 let out='';
 function draw(part){
  if(part.done)return;
  part.done=true;
  for(const other of part.behind)draw(other);
  out+=part.ink;
 }
 parts.sort((a,b)=>a.depth-b.depth).forEach(draw);
 return out;
}

// The threads are finer than the smallest solid that can be printed.
// Project their model centre lines instead of dropping the entire net.
function hammock(plan,view){
 if(!plan.best.hammock?.nets?.length)return '';
 const at=p=>view.at(datum(plan,p));
 let web='',ties='';
 for(const net of plan.best.hammock.nets)cords(net,(a,b,r,kind)=>{
  const d=path([at(a),at(b)]);
  if(kind==='web')web+=d;
  else ties+=d;
 });
 return '<g id="hammock">'+mark(web,.53)+mark(ties,.86)+'</g>';
}

function furniture(plan,view){
 const assembly=detailAssembly(plan),cache=new Map(),parts=[],loft=[],above=[];
 const floors=[],service=[],kitchen=[];
 let posts='',ropes='';
 const matrix=new Matrix4(),color=new Color();
 try{
  assembly.root.traverseVisible(node=>{
   if(!node.isMesh||node.userData.finish==='WASH')return;
   let layer=node,rail=false;
   for(let p=node.parent;p;p=p.parent){
    if(p===assembly.root)break;
    layer=p;
    if(p.userData.kind==='station'&&p.userData.purpose==='pool'&&plan.best.pool)return;
    if(p.name==='Парная'&&plan.best.sauna?.section)return;
    if(p.name==='Потолок парной'||p.name==='Гамак')return;
    if(p.name==='Канатная сетка')rail=true;
   }
   const g=node.geometry;
   const open=g.name.includes('capsuleRim · ')||node.material.transparent&&node.material.opacity<.52;
   if(!cache.has(g))cache.set(g,blanks(g));
   for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
    if(node.isInstancedMesh){
     node.getMatrixAt(j,matrix);
     matrix.premultiply(node.matrixWorld);
    }else matrix.copy(node.matrixWorld);
    if(node.instanceColor)node.getColorAt(j,color);
    else color.copy(node.material.color??new Color());
    if(rail){
     const ends=[-.5,.5].map(y=>view.at(datum(plan,new Vector3(0,y,0).applyMatrix4(matrix).toArray())));
     if(dist(...ends)<.35)continue;
     const d=path(ends);
     if(Math.hypot(...matrix.elements.slice(0,3))>.01)posts+=d;
     else ropes+=d;
     continue;
    }
    for(const part of cache.get(g)){
     const piece=cabinet(part,matrix,color,plan,view,open);
     if(!piece)continue;
     // Keep a complete intermediate floor over its own supports. Long
     // plywood strips can span several unrelated overlapping cabinets.
     const {layers}=assembly;
     if(layer===layers.loft)loft.push(piece);
     else if(plan.best.upper&&piece.ranges[1][0]>deckTop-.02)above.push(piece);
     else if(layers.bath&&piece.ranges[1][1]<.04)floors.push(piece);
     else if([layers.bath,layers.services,layers.heating,layers.stack].includes(layer))service.push(piece);
     else if([layers.kitchen,layers.pantry].includes(layer))kitchen.push(piece);
     else parts.push(piece);
    }
   }
  });
  return '<g stroke="'+dark+'" stroke-width="1.2" fill="'+paper+'">'+
   [floors,service,kitchen,parts,loft].map(group=>order(group,view)).join('')+
   hammock(plan,view)+order(above,view)+mark(ropes,.48)+mark(posts,1.42)+'</g>';
 }finally{assembly.dispose()}
}

// A radial steam room is a hollow part of the shell. Its lining and
// continuous curved seats are milled in shared buffers, so project their
// section profiles directly. Leave the removable lid off, as in the walk.
function sauna(plan,view){
 const s=plan.best.sauna,q=saunaGeometry(s);
 const project=p=>view.at(datum(plan,p));
 const at=(points,y)=>points.map(([x,z])=>project([x,y,z]));
 let out=shape(at(q.floor,.012),1.7);
 const edges=new Map();
 for(const {p,cut,role,key,kind} of q.skin){
  if(cut||role==='crown')continue;
  const triangle=p.map(project);
  out+=shape(triangle,.25,paper,paper);
  for(const [a,b] of edgePairs(triangle)){
   const k=[key,kind,...[a,b].map(v=>v.map(t=>t.toFixed(3)).join('/')).sort()].join('|');
   if(edges.has(k))edges.delete(k);
   else edges.set(k,path([a,b]));
  }
 }
 out+=mark([...edges.values()].join(''),1.1);
 for(const [i,poly] of q.benches.entries()){
  const top=q.tops[i],end=poly.length/2,back=poly.slice(0,end),front=poly.slice(end).reverse();
  const face=at(front,top).concat(at([...front].reverse(),.012));
  out+=shape(face,1.52)+shape(at(poly,top),1.7);
  const slats=i?7:9;
  let grain='';
  for(let j=1;j<slats;j++)grain+=path(at(front.map((v,k)=>lerp(v,back[k],j/slats)),top));
  out+=mark(grain,.62);
 }
 // The near wall is cut at the actual joint above the stone sill.
 // Keep the doorway and sidelight open, including the sliding leaf.
 for(const {shape:p,lo,hi,role} of q.panels){
  if(lo>=.338||role==='sidelight')continue;
  const cap=at(p,Math.min(.338,hi)),foot=at(p,lo);
  out+=shape(hull([...cap,...foot]),1.4)+shape(cap,1.36);
 }
 for(const p of q.leaves)out+=mark(path(at(p,.338)),1.2);
 return '<g id="sauna">'+out+'</g>';
}

// The water surface is transparent in the model. Draw the inner seat
// levels through it, then crop the ripples against the actual inner rim.
function basin(plan,view){
 const p=plan.best.pool;
 const world=([x,z],h)=>datum(plan,[x,h,z]);
 const at=(points,h)=>points.map(q=>view.at(world(q,h)));
 function prism(points,top,bottom,planks=false){
  const depth=pair=>view.depth(mean(pair.map(q=>world(q,top))));
  let out='';
  for(const [a,b] of edgePairs(points).sort((a,b)=>depth(a)-depth(b))){
   const [q,r]=at([a,b],top),[s,t]=at([a,b],bottom);
   out+=shape([q,r,t,s],1.9);
   if(planks){
    let lines='';
    for(let i=1;i<9;i++)lines+=path([lerp(q,r,i/9),lerp(s,t,i/9)]);
    out+=mark(lines,.73);
   }
  }
  return out+shape(at(points,top),2);
 }
 // The outside of a recessed basin is below the finished floor. Only
 // its rim may mask the boards, never the footprint of its underside.
 let out=prism(p.outer,p.top,Math.max(0,p.bottom),!p.sunken),waves='';
 const rim=at(p.inner,p.top);
 for(const seat of [...p.parts.benches,...p.parts.inside])waves+=shape(at(seat.shape,seat.top),.88);
 const [x,z]=p.center;
 for(let k=1;k<=8;k++){
  const wave=Array.from({length:32},(_,i)=>{
   const a=Math.PI*i/16,r=p.innerRadius*(k/8+.027*Math.sin(3*a+k));
   return [x+r*Math.cos(a),z+r*Math.sin(a)];
  });
  waves+=mark(path(at(wave,p.waterY),true),k%3?.66:1.04);
 }
 out+=shape(rim,2)+clip('waterline',rim,waves)+shape(rim,2,'none');
 for(const q of [...p.parts.steps].reverse())out+=prism(q.shape,q.top,0);
 return '<g id="water">'+out+'</g>';
}

export function interior({source:{plan},view}){
 return (plan.best.sauna?.section?sauna(plan,view):'')+
  (plan.best.pool?basin(plan,view):'')+furniture(plan,view);
}
