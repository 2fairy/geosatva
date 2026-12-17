// Draw visible Sculta blanks in plan coordinates. A solid prints as an
// outline and a few internal ridges, never as its tessellation.
import {Color,Matrix4,Vector3,MeshBasicMaterial} from 'three';
import {buildFurniture} from '../src/furniture-preview.js';
import {spaceStack} from '../src/space-stack.js';
import {detailAssembly} from '../src/space-details.js';
import {cords} from '../src/space-hammock-plan.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {deckTop} from '../src/space-zones.js';
import {area} from '../src/space-contours.js';
import {mean,dist} from '../src/geometry.js';
import {bounds,lerp} from './project-plan-geometry.mjs';
import {dark,paper,datum,hatch} from './project-ink.mjs';
import {hull,path,mark,shape,clip,edgePairs,run} from './house-etch-view.mjs';

// A KASANE buffer has many independent stems and blades. Its indexed
// quads advance along one shoot before starting the next one. Keep
// three transverse sections of each so the gaps between shoots remain
// open, even when the frame uses just two pixels for a leaf.
function plantCuts(geometry){
 const v=geometry.attributes.position,indices=geometry.index.array;
 const cuts=[];
 let last=-1;
 for(let i=0;i<indices.length;i+=6){
  if(indices[i]>last)cuts.push({start:indices[i],stride:indices[i+2]-indices[i]});
  for(let k=0;k<6;k++)last=Math.max(last,indices[i+k]);
 }
 return cuts.flatMap(({start,stride},i)=>{
  const end=cuts[i+1]?.start??v.count,rows=(end-start)/stride;
  if(stride<2||!Number.isInteger(rows)||rows<3)return [];
  const sample=(row,col)=>new Vector3().fromBufferAttribute(v,start+row*stride+col);
  const slices=[0,Math.floor(rows/2),rows-1].map(row=>{
   const a=sample(row,0),b=sample(row,stride-1);
   if(stride<=3)return [a,b];
   return [a.lerp(sample(row,Math.floor(stride/2)),.5)];
  });
  return [slices];
 });
}

function plantInk(cuts,at,size){
 const blades=cuts.map(([base,mid,tip])=>{
  const [a,b]=base.map(at),[c,d]=mid.map(at),[e,f]=tip.map(at);
  const length=dist(a,c)+dist(c,e);
  const wide=d&&dist(c,d)>1.24;
  return {length,d:wide?path([a,c,e,f,d,b],true):path([a,c,e]),wide};
 }).filter(q=>q.length>3.6).sort((a,b)=>b.length-a.length);
 const limit=Math.min(46,Math.max(4,Math.round(size*.41)));
 let shoots='',leaves='';
 for(const {d,wide} of blades.slice(0,limit)){
  if(wide)leaves+=d;
  else shoots+=d;
 }
 return mark(shoots,.82)+mark(leaves,.76,dark,paper);
}

function blanks(geometry){
 const v=geometry.attributes.position;
 let start=0;
 // Some mill runs are stored as a single buffer. Their separate blanks
 // must stay separate; the silhouette of a whole run would fill its gaps.
 const plant=geometry.index&&geometry.name.startsWith('KASANE · ')?plantCuts(geometry):null;
 return (geometry.userData.scultaCuts??[v.count]).map(stop=>{
  const distinct=new Map(),sample=new Vector3();
  const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate();
  for(let i=start;i<stop;i++){
   const p=sample.fromBufferAttribute(v,i);
   lo.min(p);hi.max(p);
   if(!plant)distinct.set(p.toArray().join(','),p.clone());
  }
  start=stop;
  const box=Array.from({length:8},(_,k)=>new Vector3(k&1?hi.x:lo.x,k&2?hi.y:lo.y,k&4?hi.z:lo.z));
  const square=/ · (stem|stock|upholstery)$/.test(geometry.name);
  return {vertices:[...distinct.values()],box,square,plant};
 });
}

function cabinet({box,vertices,square,plant},matrix,color,plan,view,open,limit=Infinity){
 const world=p=>{
  const q=p.clone().applyMatrix4(matrix).toArray();
  q[1]=Math.min(q[1],limit);
  return plan?datum(plan,q):q;
 };
 const corners=box.map(world),points=corners.map(view.at);
 if(corners.every(p=>p[1]>=limit))return;
 const [l,r,t,b]=bounds(points),size=Math.max(r-l,b-t);
 if(size<3.1||(r-l)*(b-t)<5)return;
 const outline=hull(plant||square&&vertices.length===8?points:vertices.map(q=>view.at(world(q))),.23);
 const extent=area(outline);
 if(extent<3.1)return;
 const black=.213*color.r+.715*color.g+.072*color.b<.031;
 const level=corners.map(view.depth),near=level.indexOf(Math.max(...level));
 let ridges='',grain='';
 if(square&&extent>32){
  for(const bit of [1,2,4]){
   const a=points[near],b=points[near^bit],length=dist(a,b);
   if(length>2.5)ridges+=path([a,lerp(a,b,1-.6/length)]);
  }
  // A short tapered hatch grounds large upright panels without filling
  // shelves, book spines or the gaps in the mezzanine rail.
  if(!black&&extent>940&&dist(points[near],points[near^2])>46){
   const k=near&~2,axis=Math.abs(points[k^1][0]-points[k][0])>Math.abs(points[k^4][0]-points[k][0])?1:4;
   const span=Math.abs(points[k^axis][0]-points[k][0]);
   for(let x=2.3;x<span-1;x+=3.4){
    const t=x/span,a=lerp(points[k],points[k^axis],t),b=lerp(points[k^2],points[k^axis^2],t);
    const h=(.072+.21*(1-t))*(1+.16*Math.cos(x*3.6));
    grain+=path([lerp(a,b,.012),lerp(a,b,h)]);
   }
  }
 }
 const ink=plant?plantInk(plant,q=>view.at(world(q)),size):'<path d="'+path(outline,true)+'"'+(open?' fill="none"':black?' fill="'+dark+'"':'')+
  (extent<25?' stroke-width=".65"':extent>450?' stroke-width="1.85"':'')+'/>'+
  (ridges?mark(ridges,.89,black?paper:dark):'')+mark(grain,.62);
 if(!ink)return;
 const ranges=[0,1,2].map(k=>{
  const axis=corners.map(q=>q[k]);
  return [Math.min(...axis),Math.max(...axis)];
 });
 return {ink,l,r,t,b,ranges,depth:view.depth(mean(corners)),behind:[]};
}

// Place pieces of a desk over their legs, or the keys over their stand,
// even when the centre of the longer piece is farther from the eye.
function order(parts,{direction},fixed){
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
  if(part.fixed)fixed?.push(part.ink);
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

// Keep fixed exterior fittings in both impressions. The terrace figures
// already use world coordinates; the flue belongs to the room frame.
function fitting(group,plan,view){
 const cache=new Map(),parts=[],matrix=new Matrix4(),dispose=new Set(),feet=[];
 let tube='';
 try{
  group.updateMatrixWorld(true);
  group.traverseVisible(node=>{
   if(!node.isMesh)return;
   dispose.add(node.geometry);
   dispose.add(node.material);
   if(node.isInstancedMesh)dispose.add(node);
   if(plan&&node.name==='Канал через центр панели'){
    const axis=plan.best.flue.points.slice(-3).map(p=>view.at(datum(plan,p)));
    tube=mark(path(axis),.112*view.scale+2.7)+mark(path(axis),.112*view.scale-.8,paper);
    return;
   }
   if(!cache.has(node.geometry))cache.set(node.geometry,blanks(node.geometry));
   for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
    if(node.isInstancedMesh){
     node.getMatrixAt(j,matrix);
     matrix.premultiply(node.matrixWorld);
    }else matrix.copy(node.matrixWorld);
    for(const part of cache.get(node.geometry)){
     const piece=cabinet(part,matrix,node.material.color,plan,view,false);
     if(piece)parts.push(piece);
     if(!plan)for(const p of part.box){
      const q=p.clone().applyMatrix4(matrix);
      if(q.y<.04)feet.push(view.at(q.toArray()),view.at([q.x-.16,q.y,q.z+.08]));
     }
    }
   }
  });
  const shadow=feet.length?run(pen=>hatch(hull(feet),pen,3.8,.66,dark,.72)):'';
  return shadow+'<g stroke="'+dark+'" fill="'+paper+'" stroke-width="1.75">'+tube+order(parts,view)+'</g>';
 }finally{for(const item of dispose)item.dispose()}
}

export function fittings({source:{plan,stats},view,plans,accessories}){
 let front='',back='';
 if(stats.hasSeating){
  const group=buildFurniture(plans,accessories,{
   beam:new MeshBasicMaterial(),cushion:new MeshBasicMaterial(),steel:new MeshBasicMaterial({color:0x202221})
  });
  const ink='<g id="terrace-set">'+fitting(group,null,view)+'</g>';
  if(view.side(group.position.toArray())>=0)front+=ink;
  else back+=ink;
 }
 if(stats.outlet){
  const f=plan.best.flue;
  const ink='<g id="outlet">'+fitting(spaceStack(plan,{outsideOnly:true}),plan,view)+'</g>';
  if(view.depth(datum(plan,f.outer))>view.depth(datum(plan,f.inner)))front+=ink;
  else back+=ink;
 }
 return {front,back};
}

function furniture(plan,view){
 const assembly=detailAssembly(plan),cache=new Map(),parts=[],loft=[],above=[];
 const {layers}=assembly;
 // Keep the residential core, stairs and deck. The activity washroom and
 // the bookcase closing its side belong to the same fit-out as the desks.
 const installed=new Set([layers.entry,layers.bath,layers.kitchen,layers.heating,layers.services,
  layers.cassette,layers.pantry,layers.loft,layers.access,layers.privacy,layers.wardrobe,layers.bays]);
 const floors=[],service=[],kitchen=[];
 const wc=plan.best.publicWC,washroom=[[],[],[],[]];
 let posts='',ropes='';
 const matrix=new Matrix4(),color=new Color();
 try{
  assembly.root.traverseVisible(node=>{
   if(!node.isMesh||node.userData.finish==='WASH')return;
   let layer=node,rail=false,cabin=false,wcReturn=false,builtIn=false;
   for(let p=node.parent;p;p=p.parent){
    if(p===assembly.root)break;
    layer=p;
    if(p.userData.kind==='station'&&p.userData.purpose==='pool'&&plan.best.pool)return;
    if(p.name==='Парная'&&plan.best.sauna?.section)return;
    if(p.name==='Потолок парной'||p.name==='Гамак')return;
    if(p.name==='Канатная сетка')rail=true;
    if(p.name==='Потолок санузла')return;
    if(p.userData.kind==='public-wc')cabin=true;
    if(p.userData.wcReturn)wcReturn=true;
    if(p.userData.kind==='sauna'||p.userData.suspension||p.name==='Скрытый шкаф')builtIn=true;
   }
   // The terminal is printed once, outside the two interchangeable
   // shell states. A convex outline across the whole bent pipe would
   // conceal the furniture below it.
   if(layer===assembly.layers.stack)return;
   const permanent=!cabin&&!wcReturn&&(builtIn||installed.has(layer)||
    layer===layers.annex&&node.name==='Добор по обшивке');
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
    // Section the library's WC in place. Front stubs reveal the pan and
    // basin; taller rear panels still describe the enclosure. Clip the
    // upright stock only, retaining the actual fixture meshes.
    let band=2,limit=Infinity;
    if(cabin&&wc){
     const [x,y,z]=matrix.elements.slice(12,15);
     if(y<.01&&node.parent.name==='Санузел · перегородки')band=0;
     else if(node.parent.name==='Санузел · пристенный шкаф'||node.name==='Ясеневые полки у парной'||node.name==='Керамический торец ниши'){
      band=1;limit=1.04;
     }else if(['Санузел · перегородки','Дверь санузла'].includes(node.parent.name)){
      const front=view.side(datum(plan,[x,0,z]))>view.side(datum(plan,[wc.x,0,wc.z]));
      band=front?3:1;
      limit=front?.246:1.04;
     }
    }
    for(const part of cache.get(g)){
     const piece=cabinet(part,matrix,color,plan,view,open,limit);
     if(!piece)continue;
     piece.fixed=permanent;
     if(cabin&&wc){
      if(piece.ranges[1][0]<1.04)washroom[band].push(piece);
      continue;
     }
     // Keep a complete intermediate floor over its own supports. Long
     // plywood strips can span several unrelated overlapping cabinets.
     if(layer===layers.loft)loft.push(piece);
     else if(plan.best.upper&&piece.ranges[1][0]>deckTop-.02)above.push(piece);
     else if(layers.bath&&piece.ranges[1][1]<.04)floors.push(piece);
     else if([layers.bath,layers.services,layers.heating].includes(layer))service.push(piece);
     else if([layers.kitchen,layers.pantry].includes(layer))kitchen.push(piece);
     else parts.push(piece);
    }
   }
  });
  const flue=plan.best.flue;
  const pipe=flue?path(flue.points.slice(0,-2).map(p=>view.at(datum(plan,p)))):'';
  // Traverse the occlusion graph once. In particular removing a desk
  // cannot change the strokes or draw order of the fitted parts behind it.
  const full=[],fixed=[];
  const both=ink=>{full.push(ink);fixed.push(ink)};
  const print=group=>full.push(order(group,view,fixed));
  both('<g stroke="'+dark+'" stroke-width="1.2" fill="'+paper+'">');
  print(floors);
  both(mark(pipe,.112*view.scale+2.3)+mark(pipe,.112*view.scale-.6,paper));
  [service,kitchen,parts].forEach(print);
  if(wc){
   full.push('<g id="public-wc">');
   for(const group of washroom)full.push(order(group,view));
   full.push('</g>');
  }
  print(loft);
  both(hammock(plan,view));
  print(above);
  both(mark(ropes,.48)+mark(posts,1.42)+'</g>');
  return {full:full.join(''),fixed:fixed.join('')};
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
 const lining=out;
 out='';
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
 const seating=out;
 out='';
 for(const {shape:p,lo,hi,role} of q.panels){
  if(lo>=.338||role==='sidelight')continue;
  const cap=at(p,Math.min(.338,hi)),foot=at(p,lo);
  out+=shape(hull([...cap,...foot]),1.4)+shape(cap,1.36);
 }
 for(const p of q.leaves)out+=mark(path(at(p,.338)),1.2);
 const print=benches=>'<g id="sauna">'+lining+benches+out+'</g>';
 return {full:print(seating),fixed:print('')};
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
 // The shell and its permanent steps stay. With the water drained the
 // bottom and the inner corners are visible through the same rim.
 const bottom=at(p.inner,p.base);
 const dry=shape(bottom,1.36)+mark(rim.map((v,i)=>path([v,bottom[i]])).join(''),1.12)+waves;
 const [x,z]=p.center;
 for(let k=1;k<=8;k++){
  const wave=Array.from({length:32},(_,i)=>{
   const a=Math.PI*i/16,r=p.innerRadius*(k/8+.027*Math.sin(3*a+k));
   return [x+r*Math.cos(a),z+r*Math.sin(a)];
  });
  waves+=mark(path(at(wave,p.waterY),true),k%3?.66:1.04);
 }
 const steps=[...p.parts.steps].reverse().map(q=>prism(q.shape,q.top,0)).join('');
 const print=inside=>'<g id="water">'+out+shape(rim,2)+clip('waterline',rim,inside)+shape(rim,2,'none')+steps+'</g>';
 return {full:print(waves),fixed:print(dry)};
}

export function interior({source:{plan},view}){
 const layers=[];
 if(plan.best.sauna?.section)layers.push(sauna(plan,view));
 if(plan.best.pool)layers.push(basin(plan,view));
 layers.push(furniture(plan,view));
 const print=key=>layers.map(layer=>layer[key]).join('');
 return {full:print('full'),fixed:print('fixed')};
}
