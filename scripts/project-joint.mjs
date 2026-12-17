// Orthographic views of the same panel and its installed neighbour. The
// structural edge, the visible weather edge and the inner mitre can differ.
import {basis,catalogue} from '../src/sheets.js';
import {add,sub,cross,dot,dist,mean,unit} from '../src/geometry.js';
import {liningFaces} from '../src/panel-lining.js';
import {zomeSkin} from '../src/zome-skin.js';
import {center} from './project-plan-geometry.mjs';
import {chart,project,hatch,outline,dark,ink,grey,paper,focus,weight,count} from './project-ink.mjs';

const same=(a,b)=>dist(a,b)<1e-6;
function adjacent(model,snapshot){
 const [kind,count]={hexa:['hex',6],tria:['triangle',3],zome:['diamond',4]}[model.system]??[];
 if(!kind)return;
 const originals=new Map(model.faces.map((f,i)=>[f.faceKey,{...f,i}]));
 const members=new Map();
 for(const r of snapshot.rails.rails)for(const id of r.signature.split(',')){
  if(!members.has(id))members.set(id,[]);
  members.get(id).push(r);
 }
 // Reject any panel cut by the portal or a neighbouring dome. Do not
 // substitute a regular polygon or an inferred frame if a part is missing.
 const lookup=new Map();
 for(const item of catalogue(snapshot).items){
  const {faceKey:key,fragments}=item,f=originals.get(key),rails=members.get(key);
  if(item.glass||item.kind!==kind||fragments.length!==1||fragments[0].length!==count||
   !f||f.trimmed||f.p.length!==count||!f.p.every(p=>fragments[0].some(q=>same(p,q)))||
   !rails||rails.length<count||!rails.every(r=>r.solid?.valid))continue;
  lookup.set(key,{...f,rails,mark:item.group});
 }
 let best;
 for(const {a,b,signature} of snapshot.edges){
  const pair=signature.split(',');
  if(pair.length!==2)continue;
  const [first,second]=pair.map(k=>lookup.get(k));
  if(!first||!second||first===second||dot(first.n,second.n)<.6)continue;
  if(![first,second].every(m=>m.p.some((p,i)=>same(p,a)&&
   (same(m.p.at(i-1),b)||same(m.p[(i+1)%count],b)))))continue;
  const length=dist(a,b);
  if(length<.1)continue;
  const rank=Math.abs(a[1]-b[1])/length+.23*length-.14*(a[1]+b[1]);
  if(best&&rank<=best.rank)continue;
  // Look outwards from the actual seam. Gravity determines screen up.
  // On overlapping ZOME sheets the upper lip has to be drawn last.
  const direction=unit(add(first.n,second.n)),to=basis(direction);
  const c=mean(first.p),d=mean(second.p);
  const swap=model.lappedSkin?c[1]>d[1]:to(c)[0]>to(d)[0];
  const [fixed,moving]=swap?[second,first]:[first,second];
  best={fixed,moving,a,b,length,rank,direction};
 }
 return best;
}

function view(direction,points,box){
 const to=basis(direction);
 const front=p=>{const [x,y]=to(p);return [x,-y]};
 const {at}=project(points.map(front),box);
 return (p,dx=0,dy=0)=>{const [x,y]=at(front(p));return [x+dx,y+dy]};
}

// Keep the sawn profiles and end cuts. Only the faces facing the viewer
// are painted. A shared rail is one member of the house frame.
function frame(pen,panel,at){
 const surfaces=[];
 for(const rail of panel.rails)for(const p of rail.solid.surfaces){
  const normal=cross(sub(p[1],p[0]),sub(p[2],p[0]));
  if(dot(panel.n,normal)>1e-10)surfaces.push({p:p.map(at),depth:dot(mean(p),panel.n),rail:rail.index});
 }
 const silhouette=outline(surfaces.map(s=>s.p));
 for(const {p,rail} of surfaces.sort((a,b)=>a.depth-b.depth)){
  pen.polygon(p,weight.fine,ink,paper,'panel-rib');
  pen.sheet.paths.at(-1).rail=rail;
 }
 for(const {p} of surfaces)for(const [i,v] of p.entries()){
  const edge=[p.at(i-1),v];
  if(silhouette(edge))pen.line(edge,weight.detail,dark,'rib-edge');
 }
}

export function jointSheet(source,{snapshot}){
 const model=source.model??snapshot;
 const pair=adjacent(model,snapshot);
 if(!pair)return;
 const {fixed,moving,a,b,length,direction}=pair;
 const skin=zomeSkin(model,new Set(snapshot.opening?.excludedCells??[]));
 const inside=liningFaces(model.faces)[moving.i].p;
 const weather=m=>skin.panels.get(m.faceKey)?.p??m.p;
 const outside=weather(moving),lapped=outside!==moving.p;
 const pen=chart('joint',['Стык','Joint'],[
  'Первые три вида показывают слои одной панели. На четвёртом две готовые панели соединены по общему ребру каркаса. '+(lapped?'Наружные листы идут внахлёст. ':'')+
   'Глубина внутренней обшивки принята по модели. Крепёж и скрытое заполнение не показаны.',
  'Three views of one panel and the finished pair. The dimension is the shared frame edge. Lining depth is nominal. Fasteners and concealed infill are omitted.'
 ]);
 pen.web(['Стык','Joint'],lapped?[
  'У ромба внутри обшивка, по краям — рёбра. Снаружи нижний край верхнего листа выступает над соседним. Так вода может стекать с одного листа на другой.',
  'The diamond has a lining and ribs around its edges. Outside, the lower lip overlaps the next sheet so water can run from one sheet to the next.'
 ]:[
  'Между внутренней обшивкой и наружным листом проходят рёбра. На участке готовые панели соединяют по общей кромке. Цвет помогает узнать ту же панель в сборе.',
  'Ribs sit between the lining and the outer sheet. Finished panels meet edge to edge on site. Colour identifies the same panel in the assembled pair.'
 ],{'outer-face':focus.tint,'joint-edge':focus.line},[
  [['1. Обшивка','1. Lining'],['Изнутри','Inside'],'lining'],
  [['2. Рёбра каркаса','2. Frame ribs'],count(moving.rails.length),'frame'],
  [['3. Готовая панель','3. Finished panel'],[moving.mark,moving.mark],'outer'],
  [['4. Стык панелей','4. Joint'],lapped?['Внахлёст','Overlap']:['Край к краю','Edge to edge'],'joint']
 ]);
 pen.sheet.joint={fixed:fixed.faceKey,moving:moving.faceKey,seam:length,marks:[fixed.mark,moving.mark],lapped};
 const all=[...inside,...outside,...moving.rails.flatMap(r=>r.solid.surfaces.flat())];
 const face=view(moving.n,all,[42,126,416,312]);
 const joined=view(direction,[...fixed.p,...moving.p,...weather(fixed),...outside],[527,595,446,339]);

 function caption(x,y,name,detail,web={}){
  pen.text([x,y],name,'center',true,448,web.name,web.highlight);
  pen.text([x,y+34],detail,'center',false,448,web.value);
 }
 function lining(at,kind){
  const p=inside.map(at);
  pen.polygon(p,weight.outline,dark,paper,kind);
  hatch(p,pen,9,.73,grey,1);
 }
 function plate(m,at,kind){
  const plane=weather(m),p=plane.map(at);
  if(plane!==m.p){
   // Use the actual, non-coplanar ZOME returns from the editor.
   const vertices=new Set([...m.p,...plane]);
   for(const triangle of skin.flashing)if(triangle.every(v=>vertices.has(v)))
    pen.polygon(triangle.map(at),weight.fine,ink,paper,'drip-edge');
  }
  pen.polygon(p,weight.outline,dark,paper,kind);
  if(m===moving)pen.sheet.paths.at(-1).webKind='outer-face';
  pen.text(center(p),[m.mark,m.mark],'center',false,100,undefined,m===moving);
 }
 pen.part('lining',()=>{
  caption(250,58,['1. Изнутри','1. Inside'],['Лист обшивки','Inner lining']);
  lining(p=>face(p),'inner-panel');
 });
 const framed=p=>face(p,500);
 pen.part('frame',()=>{
  caption(750,58,['2. Каркас','2. Frame'],['Рёбра по краям','Ribs along the edges']);
  pen.part('frame',()=>lining(framed,'frame-backing'),'detail');
  frame(pen,moving,framed);
 });
 pen.part('outer',()=>{
  caption(250,541,['3. Готовая панель','3. Finished panel'],['Снаружи','Outside'],{highlight:true});
  plate(moving,p=>face(p,0,483),'closed-panel');
 });
 pen.part('joint',()=>{
  const mm=Math.round(length*1000);
  caption(750,541,['4. Общее ребро','4. Shared edge'],[mm+' мм',mm+' mm'],{
   name:['4. Стык панелей','4. Joined panels'],highlight:true,
   value:lapped?['Листы внахлёст','Overlapping sheets']:['Край к краю','Edge to edge']
  });
  plate(fixed,p=>joined(p),'closed-panel');
  plate(moving,p=>joined(p),'installed');
  // A lapped sheet hides the nominal edge. Highlight the exposed lip and
  // keep the structural seam length exclusively in the print dimension.
  const lip=[a,b].map(q=>outside[moving.p.findIndex(v=>same(v,q))]);
  pen.line(lip.map(p=>joined(p)),weight.route,dark,'joint-edge');
 });
 return pen.sheet;
}
