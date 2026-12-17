// The catalogue plates are projections of the same cut snapshot
// as the fabrication drawings. No meshes, dimensions or project files
// are written by this renderer.
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {houseStories} from '../src/house-stories.js';
import {drawingAssembly} from '../src/assembly-drawings.js';
import {projection} from '../src/sheets.js';
import {dot,mean,dist} from '../src/geometry.js';
import {area} from '../src/space-contours.js';
import {projectSource,projectDetails} from './project-source.mjs';
import {dark,paper,outline,hatch,shade} from './project-ink.mjs';
import {center,lerp} from './project-plan-geometry.mjs';
import {camera,baseView,boardSeams,run,path,mark,shape,clip,floor,edgePairs,hull} from './house-etch-view.mjs';
import {interior,fittings} from './house-etch-interior.mjs';
import {filmInk} from './house-etch-film.mjs';
import {houseHighlights} from './house-etch-highlights.mjs';

function build(source){
 const data=projectDetails(source),m=data.snapshot,tent=source.plan.canopy;
 const faces=tent?[...tent.panels,...tent.door].map(f=>({p:f.p,n:f.normal,flap:tent.door.includes(f)})):
  m.faces.filter(f=>!f.bottom);
 const scene={source,...data,faces,tent};
 scene.view=camera(scene);
 return scene;
}

// A constant-width white reveal has to survive at the reduced catalogue
// size, including on narrow, foreshortened diamonds. Inset each edge by
// its normal rather than shrinking the window around its centroid.
function glazing(p,pen){
 const o=center(p);
 const sides=edgePairs(p).flatMap(([a,b])=>{
  const length=dist(a,b);
  if(length<.01)return [];
  const cross=([x,y])=>((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/length;
  const sign=Math.sign(cross(o));
  return [q=>cross(q)*sign];
 });
 const width=Math.min(4.05,...sides.map(side=>side(o)*.38));
 const inner=sides.reduce((q,side)=>trim(q,v=>side(v)-width),p);
 pen.polygon(p,.22,paper,paper);
 if(inner.length<3)return;
 pen.polygon(inner,.29,dark,dark);
 const middle=center(inner),slant=.71;
 const delta=([x,y])=>(x-middle[0])*(1-slant*slant)**.5+(y-middle[1])*slant;
 const spacing=Math.min(3.02,...sides.map(side=>side(middle)*.25));
 for(const sign of [-1,1]){
  const hits=[];
  for(const [a,b] of edgePairs(inner)){
   const x=delta(a)-spacing*sign,y=delta(b)-spacing*sign;
   if((x<0)!==(y<0))hits.push(lerp(a,b,x/(x-y)));
  }
  if(hits.length!==2||dist(...hits)<9||spacing<.9)continue;
  const t=sign>0?.19:.235;
  const chord=[lerp(...hits,.5-t),lerp(...hits,.5+t)].sort((a,b)=>a[1]-b[1]);
  const len=dist(...chord),start=(len>32?.5-16/len:0)+sign*.038;
  const end=start+Math.min(1,32/len);
  pen.line([lerp(...chord,start),lerp(...chord,end)],sign>0?1.86:2.08,paper);
 }
 return inner;
}

// Short converging pen cuts follow the tension of the fabric at its
// corners. The actual seams and the zipper remain single full-length bars.
function canvas(p,pen){
 if(area(p)<380)return;
 const o=center(p);
 for(const [j,a] of p.entries()){
  if(a[1]<o[1]||a[0]<o[0]-1)continue;
  const b=p.at(j-1),c=p[(j+1)%p.length];
  if(Math.min(dist(a,b),dist(a,c))<9)continue;
  for(const [k,q] of [b,c].entries()){
   const end=lerp(lerp(a,o,k?.25:.41),q,.092);
   pen.line([lerp(a,q,.033),lerp(lerp(a,end,.42),q,.018),end],k?.66:.88,dark);
  }
 }
}

// Cast a tapered fringe from the canopy over the plane of the real
// door. The pen follows the projected header and stays inside the leaf.
function doorway(pen,opening,view){
 if(!opening?.dimensions?.projection)return;
 const p=hull(opening.fillings.filter(q=>q.name.startsWith('Дверь · секция'))
  .flatMap(q=>q.surfaces.flat()).map(view.at));
 if(p.length<3)return;
 const canopy=opening.skins.flat().filter(triangle=>triangle.every(q=>q[1]>=opening.dimensions.height-.075))
  .map(triangle=>triangle.map(view.at));
 const crossings=(shape,x)=>edgePairs(shape).flatMap(([a,b])=>(a[0]<x)!==(b[0]<x)?
  [a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]:[]);
 const xs=p.map(q=>q[0]),l=Math.min(...xs),r=Math.max(...xs);
 const drop=Math.min(19,view.scale*opening.dimensions.projection*.55);
 for(let i=0,x=l+1.3;x<r-1;x+=2.79,i++){
  const y=crossings(p,x).sort((a,b)=>a-b);
  if(y.length!==2)continue;
  const top=Math.max(y[0],...canopy.flatMap(face=>crossings(face,x)));
  const v=(x-l)/(r-l),h=drop*(.76+.14*Math.cos(v*5.4)+.09*Math.sin(i*3.89));
  if(y[1]-top>h)pen.line([[x,top],[x,top+h]],i%4?.65:1.04,dark);
 }
}

const ribWidth=(m,tent)=>tent?2.14:m.system==='zome'?2.15:m.system==='hexa'?3.02:2.62;

function outerView(scene,facade){
 const {view,snapshot:m,faces,tent}=scene,film=tent?.cover==='film';
 const body=tent?{faces,edges:tent.bars}:drawingAssembly(m);
 const edges=tent?body.edges:m.edges;
 const front=projection({faces:body.faces,edges},view.direction);
 const shapes=front.faces.map(f=>f.q.map(view.project)),silhouette=outline(shapes);
 const ink=run(pen=>{
  for(const [i,f] of front.faces.entries()){
   const p=shapes[i];
   if(area(p)<.12)continue;
   const glass=!tent&&m.glassCells.has(f.faceKey);
   const main=tent||f.faceKey!=null;
   facade?.push({p,roof:main});
   const [side,vertical]=front.to(f.n);
   if(glass){
    const pane=glazing(p,pen);
    if(pane)facade?.push({p:pane,roof:true,windows:true});
    continue;
   }
   pen.polygon(p,.22,paper,paper);
   if(film)continue;
   if(f.flap)hatch(p,pen,4.2,.69,dark,.95);
   else if(main){
    if(tent)canvas(p,pen);
    shade(p,pen,(side*.92-vertical*.77-.025)*(tent?1.55:1.18),.6+side*.4);
   }
   else if(vertical<-.63||side>.68)hatch(p,pen,2.6,.51,dark,.64);
  }
  if(!tent)doorway(pen,m.opening,view);
  for(const line of front.lines){
   const p=line.map(view.project);
   pen.line(p,silhouette(p)?5.18:ribWidth(m,tent),dark);
  }
  if(!tent){
   // Keep the entry reveals and canopy; don't thicken every detail as
   // if it were a full module seam.
   const extra=projection({faces:body.faces,edges:body.edges.slice(edges.length)},view.direction);
   for(const line of extra.lines){
    const p=line.map(view.project);
    if(Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])>.72)pen.line(p,silhouette(p)?3.65:1.6,dark);
   }
  }else{
   for(const {a,b,edge} of tent.bars)if(edge)pen.line([view.at(a),view.at(b)],4.2,dark);
  }
 });
 return ink+(film?filmInk(scene,front.faces,shapes):'');
}

function trim(p,signed){
 const out=[];
 for(const [a,b] of edgePairs(p)){
  const da=signed(a),db=signed(b);
  if(da>=0)out.push(a);
  if((da<0)!==(db<0))out.push(a.map((x,k)=>x+(b[k]-x)*da/(da-db)));
 }
 return out;
}

// A sloping architectural cut with a low, horizontal return. It is
// continuous across joined buildings; the cut can never add a new cell.
function split({faces,view,source,snapshot}){
 // Align the cutting plane with the longest joint axis, otherwise in an
 // oblique view a whole side volume can be left in front of the cut.
 let axis=view.side,length=0;
 for(const a of snapshot.parts)for(const b of snapshot.parts){
  const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z);
  if(d<=length+1e-6)continue;
  const weight=Math.sign(view.side([-z,0,x]))/d;
  if(Math.abs(weight)<1e-6)continue;
  axis=([u,,v])=>(x*v-z*u)*weight;
  length=d;
 }
 const span=view.all.map(axis),l=Math.min(...span),r=Math.max(...span);
 const h=source.stats.height,level=Math.min(.403,h*.095);
 const cross=q=>(length?.535:.62)*h-(axis(q)-(l+r)/2)*(h*1.94/(r-l))-q[1];
 const back=[],near=[];
 // A door can split one cassette into triangular fragments. Edges in
 // the middle of those fragments aren't seams in either impression.
 const seen=new Set(),fragments=new Map();
 for(const {faceKey:key} of faces){
  if(key&&seen.has(key))fragments.set(key,[]);
  seen.add(key);
 }
 for(const e of snapshot.edges)for(const key of e.signature.split(','))fragments.get(key)?.push(e);
 for(const f of faces){
  const front=dot(f.n,view.direction)>0;
  const lower=trim(f.p,q=>level-q[1]);
  const upper=trim(trim(f.p,q=>q[1]-level),cross);
  for(const p of [lower,upper]){
   if(p.length<3||area(p.map(view.at))<.05)continue;
   const strokes=[],cuts=[];
   for(const [a,b] of edgePairs(p)){
    if(dist(a,b)<1e-5)continue;
    const atLevel=Math.abs(a[1]-level)+Math.abs(b[1]-level)<1e-6;
    if(atLevel){
     // Don't draw a seam across the part of the panel that was split
     // only to evaluate the two halves of the clipping function.
     if(p===upper)continue;
     const x=cross(a),y=cross(b);
     if(x<=0&&y<=0)cuts.push([a,b]);
     else if(x<=0||y<=0){
      const mid=a.map((v,k)=>v+(b[k]-v)*x/(x-y));
      cuts.push(x<=0?[a,mid]:[mid,b]);
     }
    }else if(Math.abs(cross(a))+Math.abs(cross(b))<1e-6)cuts.push([a,b]);
    else{
     const original=fragments.get(f.faceKey);
     if(original?.length){
      const mid=mean([a,b]);
      if(!original.some(e=>dist(e.a,mid)+dist(mid,e.b)-dist(e.a,e.b)<1e-6))continue;
     }
     strokes.push([a,b]);
    }
   }
   (front?near:back).push({f,p,strokes,cuts});
  }
 }
 return {back,near};
}

function cutSurface({view,tent,snapshot:m},items,front){
 const {at,depth}=view;
 let section='';
 const drawing=run(pen=>{
  for(const {f,p,strokes,cuts} of items.sort((a,b)=>depth(mean(a.p))-depth(mean(b.p)))){
   const points=p.map(at),glass=!tent&&m.glassCells.has(f.faceKey);
   if(glass)glazing(points,pen);
   else{
    pen.polygon(points,.18,paper,paper);
    if(tent&&tent.cover!=='film')canvas(points,pen);
    const [side,up]=view.to(f.n);
    shade(points,pen,front?.68*side-.44*up:Math.max(-side*.65,.56*up),.66+side*.27);
   }
   for(const e of strokes){
    const foot=front&&e.every(q=>Math.abs(q[1])<1e-5);
    pen.line(e.map(at),foot?5.18:front?ribWidth(m,tent):tent?1.55:1.31,dark);
   }
   for(const e of cuts)section+=path(e.map(at));
  }
 });
 return drawing+mark(section,tent?3.7:7.7)+(!tent?mark(section,3.25,paper):'');
}

function floorView({plans,view,tent}){
 if(tent)return '';
 return plans.map((p,i)=>{
  const ring=floor(p.ring),outline=ring.map(view.at);
  return shape(outline,3)+clip('boards'+i,outline,boardSeams(view,ring,0,true));
 }).join('');
}
function cutView(scene){
 const {back,near}=split(scene);
 const rear='<g id="section">'+floorView(scene)+cutSurface(scene,back,false);
 const front=cutSurface(scene,near,true)+'</g>';
 if(!scene.source.stats.hasLayout)return {full:rear+front,fixed:rear+front};
 const {full,fixed}=interior(scene);
 const plate=ink=>rear+'<g id="room">'+ink+'</g>'+front;
 return {full:plate(full),fixed:plate(fixed)};
}

function printer(scene,mirror){
 const base=baseView(scene),{front,back}=fittings(scene);
 return content=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" stroke-linecap="round" stroke-linejoin="round">'+
  '<rect width="800" height="800" fill="#fff"/>'+(mirror?'<g transform="translate(800 0) scale(-1 1)">':'')+
  base+back+'<g id="shell">'+content+'</g><g id="foreground">'+front+'</g>'+(mirror?'</g>':'')+'</svg>\n';
}

// Standalone plates reuse the open project. The caller retains ownership
// of source.dispose(). For both plates use houseEtchings to share the
// entire base impression, including the camera and far deck edge.
export function houseShellSvg(source,{mirror=false}={}){
 const scene=build(source);
 return printer(scene,mirror)(outerView(scene));
}

export function houseSectionSvg(source,{mirror=false,empty=false}={}){
 const scene=build(source);
 const print=printer(scene,mirror),section=cutView(scene);
 return print(empty?section.fixed:section.full);
}

export function houseEtchings(source,{mirror=false}={}){
 const scene=build(source),print=printer(scene,mirror);
 const facade=[],outside=print(outerView(scene,facade)),section=cutView(scene);
 return {outside,cut:print(section.full),empty:print(section.fixed),
  highlights:houseHighlights(scene,facade,mirror)};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const only=process.argv.slice(2);
 for(const name of only)if(!houseStories.some(q=>q.id===name))throw Error('Unknown house '+name);
 for(const {id,items} of houseStories){
  if(only.length&&!only.includes(id))continue;
  const source=await projectSource(items[0]);
  try{
   const {outside,cut}=houseEtchings(source);
   for(const [suffix,plate] of [['',outside],['-cut',cut]]){
    if(/NaN|undefined|Infinity/.test(plate))throw Error('Invalid plate '+id+suffix);
    await writeFile(new URL('../assets/plates/ink-'+id+suffix+'.svg',import.meta.url),plate);
   }
   console.log(id,source.stats.parts,source.stats.glassCount,outside.length,cut.length);
  }finally{source.dispose()}
 }
}
