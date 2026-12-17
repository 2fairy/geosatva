import {frontOf,drawingAssembly} from '../src/assembly-drawings.js';
import {catalogue,projection} from '../src/sheets.js';
import {mean,dot} from '../src/geometry.js';
import {windowSection} from '../src/window-section.js';
import {zomeSkin} from '../src/zome-skin.js';
import {spanAt,area} from '../src/space-contours.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {bounds,decimal,lerp} from './project-plan-geometry.mjs';
import {dark,paper,ink,grey,metres,pair,format,count,measure,chart,project,hatch,datum,reflections,outline,shade,ground,focus,weight} from './project-ink.mjs';

const reflect=([x,y])=>[x,-y];
const quantities=(n,area)=>format(area,1).map(s=>n+' · '+s);

// Project the same recessed front as projectDaylight, including the ZOME
// weather seat. On very oblique faces the frame hides part of the pane.
// Clip the highlight to its host outline; later faces still occlude it.
function visiblePane(frame,surface,screen){
 let pane=windowSection(surface).front.map(v=>screen(v.toArray()));
 const sign=Math.sign(frame.reduce((n,[x,y],i)=>n+x*frame.at(i-1)[1]-y*frame.at(i-1)[0],0));
 for(const [i,[x,y]] of frame.entries()){
  const [u,v]=frame.at(i-1);
  const side=([a,b])=>sign*((x-u)*(v-b)-(y-v)*(u-a));
  const output=[];
  for(const [j,end] of pane.entries()){
   const start=pane.at(j-1),a=side(start),b=side(end);
   if((a>=0)!==(b>=0))output.push(lerp(start,end,a/(a-b)));
   if(b>=0)output.push(end);
  }
  pane=output;
 }
 return area(pane)>1e-6?pane:[];
}

// Both elevations use the same hidden-line clipping and portal as the
// fabrication report. The tent has its own trimmed front with a flap.
export function facades({plan,stats:s,model},{snapshot:m}){
 const c=plan.canopy,front=c?[0,0,1]:frontOf(m.opening);
 const body=c?{faces:[...c.panels.map(f=>({...f,n:f.normal})),
  ...c.door.map(f=>({...f,n:f.normal,door:true}))],edges:c.bars}:drawingAssembly(m);
 const pen=chart('facades',['Раскладка','Elevations'],c?
  ['Штриховка показывает полог. Размер проёма дан в проекции. Припуски и крепления не учтены.',
   'Hatching marks the flap. The opening is measured in projection. Seam allowances and fixings are excluded.']:
  ['Чёрным показаны окна с рамами. Марки М отсылают к чертежам модулей в PDF каркаса.',
   'Black panels show glazing including frames. M references identify module drawings in the frame PDF.']);
 const facts=[];
 const windows=new Map();
 if(c){
  if(c.door.length)facts.push([['Площадь полога','Flap area'],measure(c.flap,2),'flap']);
  if(c.seal>0)facts.push([['Молния на входе','Entrance zip'],metres(c.seal),'zip']);
  facts.push([['Площадь покрытия','Cover area'],measure(c.area),'cover']);
 }else{
  if(s.daylight?.count){
   facts.push([['Окон в куполе','Windows'],count(s.glassCount),'windows'],
    [['Площадь стекла без рам','Clear glass area'],measure(s.daylight.area,2),'glass']);
   const {panels}=zomeSkin(model??m,new Set(m.opening?.excludedCells??[]));
   for(const f of (model??m).faces)if(m.glassCells.has(f.faceKey))windows.set(f.faceKey,panels.get(f.faceKey)??f);
  }
  if(s.opaqueCount)facts.push([['Панелей без окон','Solid panels'],count(s.opaqueCount),'solid']);
 }
 pen.web(c?['Вход','Entrance']:['Фасады','Facades'],c?[
  'Полог закрывает вход в тент. Молния идёт по бокам и сверху. Ширина и высота показаны при взгляде прямо на вход.',
  'A flap closes the entrance. The zip runs up the sides and across the top. Dimensions show the opening as seen from the front.'
 ]:[
  'Цветом показаны окна вместе с рамами. Выберите панель на фасаде или в списке, чтобы найти её чертёж по номеру в PDF каркаса.',
  'Colour marks complete windows, including frames. Select a panel on the facade or in the list to find its drawing in the frame PDF.'
 ],{'glazed-panel':focus.solid,flap:focus.solid},facts);
 const groups=new Map();
 if(!c)for(const g of catalogue(m).groups)for(const f of g.items)groups.set(f.faceKey,g);
 const examples=[],visible=new Set();
 for(const sign of [1,-1]){
  const face=sign>0,dy=face?0:489;
  const direction=front.map(v=>sign*v),view=projection(body,direction);
  const {at:map,scale}=project(view.faces.flatMap(f=>f.q.map(reflect)),[108,94+dy,784,346]);
  const at=q=>map(reflect(q));
  const polygons=view.faces.map(f=>f.q.map(at));
  const [l,h,,foot]=bounds(polygons.flat());
  const exterior=outline(polygons);
  ground(pen,l,h,foot);
  pen.line([[l-66,foot],[h+66,foot]],1.9,dark,'sill');
  for(const [index,f] of view.faces.entries()){
   const glass=c?f.door:m.glassCells.has(f.faceKey);
   if(!c&&f.faceKey==null)continue;
   const p=polygons[index];
   // Suppress lines between pieces of the same clipped cell. Only
   // geometrically visible edges below draw the actual panel boundaries.
   const key=c?(glass?'flap cover':'cover'):(glass?'windows':'solid');
   pen.part(key,()=>{
    pen.polygon(p,.25,glass?dark:paper,glass?dark:paper,glass?(c?'flap':'glazed-panel'):'cover');
    if(!c&&groups.has(f.faceKey)){
     const g=groups.get(f.faceKey);
     visible.add(g);
     pen.sheet.paths.at(-1).module=g.label;
    }
    if(glass&&c)hatch(p,pen,5,.72,paper,1.3);
    else if(glass){
     const surface=windows.get(f.faceKey);
     if(surface&&dot(surface.n,direction)>1e-8)
      pen.overlay(visiblePane(p,surface,q=>at(view.to(q))),'glass','pane',true);
     pen.part('windows glass',()=>reflections(p,pen));
    }else{
     const [side,up]=view.to(f.n);
     shade(p,pen,side*.94-up*.46,.68+side*.37);
    }
   });
   if(!c&&!face&&groups.has(f.faceKey)&&area(p)>290){
    const anchor=mean(f.p);
    if(view.visible(anchor))examples.push({p:at(view.to(anchor)),glass,group:groups.get(f.faceKey),area:area(p)});
   }
  }
  for(const edge of view.lines){
   const p=edge.map(at);
   // The tent front looks along +Z, so these clipped view coordinates
   // are the canopy's own XYZ. Highlight its visible jambs and header
   // after the flap hatching, never the floor or an internal seam.
   const zip=c&&face&&edge.every(([x,y,z])=>z>0&&x>=c.lo-1e-6&&x<=c.hi+1e-6&&y<=c.top+1e-6)&&
    [[0,c.lo],[0,c.hi],[1,c.top]].some(([k,t])=>edge.every(v=>Math.abs(v[k]-t)<1e-6));
   pen.part(zip?'zip':undefined,()=>{
    pen.line(p,exterior(p)?weight.outline:weight.detail,dark,face?'front':'back');
    if(zip)pen.overlay(p,'zip','line',false,weight.outline*2);
   });
  }
  if(s.outlet){
   // Hide the rear run behind the real roof. The cut-out on the
   // socket page uses this same centreline and facet identifier.
   const [through,bend,tip]=plan.best.flue.points.slice(-3).map(p=>datum(plan,p));
   const stroke=projection({faces:body.faces,edges:[{a:through,b:bend},{a:bend,b:tip}]},direction);
   const radius=Math.max(2.6,.056*scale);
   for(const [w,color] of [[2*radius+3,paper],[2*radius+1,dark],[radius,paper]]){
    for(const segment of stroke.lines)pen.line(segment.map(at),w,color,'visible-stack');
   }
   if(view.visible(tip)){
    const [x,y]=at(view.to(tip)),r=.116*scale;
    pen.line([[x-r,y],[x+r,y]],3.5,dark,'stack-cap');
   }
  }
  pen.text([500,51+dy],face?['Со стороны входа','Entrance side']:['Обратная сторона','Opposite side'],'center',true,374);
 }
 if(c){
  pen.tag(51,false,['Полог','Flap'],format(c.flap,2),null,{highlight:true,part:c.door.length?'flap':'cover'});
  pen.tag(51,true,['Проём','Opening'],[0,1].map(en=>decimal(c.hi-c.lo,2,en)+' × '+decimal(c.top,2,en)+(en?' m':' м')),
   null,{part:c.door.length?'flap':undefined});
  pen.tag(540,false,['Покрытие','Cover'],format(c.area),null,{part:'cover'});
  pen.tag(540,true,['Молния','Zip length'],metres(c.seal),null,{part:c.seal?'zip':undefined});
 }else{
  pen.sheet.modules=[...visible].map(({label,items,sample})=>({label,count:items.length,glass:sample.glass}))
   .sort((a,b)=>Number(a.label.slice(1))-Number(b.label.slice(1)));
  pen.tag(51,false,['Окна','Windows'],quantities(s.glassCount,s.glassArea),null,
   {highlight:true,part:s.glassCount?'windows glass':undefined,valuePart:s.glassCount?'windows':undefined,
    value:format(s.glassArea,1).map((n,i)=>n+(i?' incl. frames':' с рамами'))});
  pen.tag(51,true,['Без окон','Solid panels'],quantities(s.opaqueCount,s.opaqueArea),null,{part:s.opaqueCount?'solid':undefined});
  // One representative of the two outermost visible families. Tie the
  // codes to the frame PDF, never to an index in the projected mesh.
  const marked=new Set();
  for(const right of [false,true]){
   const rank=({p:[x,y],area,glass})=>(right?1000-x:x)+.45*(y-540)-.25*Math.sqrt(area)+(glass===right?500:0);
   const v=examples.filter(q=>!marked.has(q.group)&&(right?q.p[0]>500:q.p[0]<500)).sort((a,b)=>rank(a)-rank(b))[0];
   if(!v)continue;
   marked.add(v.group);
   const name=v.glass?['Окно','Window']:['Панель','Panel'];
   pen.tag(540,right,name,pair(v.group.label+' × '+v.group.items.length,'шт.','pcs'),v.p,
    {highlight:v.glass,part:v.glass?'windows glass':'solid',valuePart:v.glass?'windows':'solid'});
  }
 }
 return pen.sheet;
}


// A longitudinal section through the centre of the water entry. A bench
// away from this plane appears in plan only. Its displacement is included
// by poolGeometry when it calculates the water volume.
export function basin({plan,stats:s}){
 const {pool:p,sauna}=plan.best,g=sauna&&saunaGeometry(sauna);
 const pen=chart('basin',['Чаша','Basin'],p.sunken?
  ['Чаша ниже пола пересекает зону основания. Вырез в отделке показан условно. Опоры и гидроизоляцию нужно спроектировать отдельно.',
   'The recessed basin occupies the foundation zone. The finish cut is indicative. Supports and waterproofing need a separate design.']:
  ['Купель стоит над полом. Объём учитывает ступени и сиденья. Нагрузку на основание нужно проверить отдельно.',
   'The raised tub displaces water at the steps and seats. Floor loads need an independent check.']);
 pen.web(p.sunken?['Бассейн','Pool']:['Купель','Plunge tub'],p.sunken?[
  'Борт находится у пола, а чаша уходит ниже него. На разрезе видно, как ступени спускаются в воду. Для чаши отдельно рассчитывают опоры и гидроизоляцию.',
  'The basin sits below the floor. The section shows the steps into the water. Supports and waterproofing need a separate design.'
 ]:[
  'Купель стоит на полу. Ступени ведут к борту и дальше в воду. При расчёте объёма учтены ступени и сиденья. Нагрузку на пол нужно проверить.',
  'The tub stands on the floor. Steps lead over the rim into the water. Volume accounts for steps and seats. Check the floor load separately.'
 ],{'water-plan':focus.tint,ripples:focus.line,waterline:focus.line,'water-section':focus.tint},[
  [['Глубина воды','Water depth'],measure(s.waterDepth,2,'м'),'depth'],
  [['Объём воды','Water volume'],measure(s.waterLitres/1000,1,'м³'),'volume'],
  ...p.inside.length?[[['Ступени в чаше','Steps inside'],count(p.inside.length),'pool-steps']]:[],
  ...g?[[['Площадь парной','Sauna area'],measure(s.saunaArea),'sauna']]:[]
 ]);
 pen.links({'water-plan':'volume','water-section':'depth volume',waterline:'depth','wet-step':'pool-steps'});
 const shapes=[p.outer,...p.steps,...(g?[g.outer]:[])];
 const {at}=project(shapes.flat(),[185,66,630,440]);
 const [x,z]=p.center;
 const [lo,hi]=spanAt(p.outer,0,x),[a,b]=spanAt(p.inner,0,x);
 if(g)pen.part('sauna',()=>{
  pen.polygon(g.outer.map(at),weight.outline,dark,paper,'sauna-outline');
  for(const wall of g.walls)pen.polygon(wall.map(at),1,dark,dark);
  for(const row of g.benches){
   pen.polygon(row.map(at),2.4);
   hatch(row.map(at),pen,5,.2);
  }
  pen.tag(80,false,['Парная','Sauna'],format(s.saunaArea));
 });
 else pen.tag(80,false,['Ширина','Across flats'],metres(p.across));
 pen.tag(80,true,['Вода','Water'],format(p.waterArea),null,
  {highlight:true,part:'volume',value:['Вид сверху','Plan view']});
 pen.polygon(p.outer.map(at),weight.outline);
 hatch(p.outer.map(at),pen,4.2);
 pen.polygon(p.inner.map(at),3.2,dark,paper,'water-plan');
 // A sparse guilloche within the wetted outline.
 const [l,h,,end]=bounds(p.inner);
 for(let v=1;v<33;v++){
  const t=a+(end-a)*v/33,u=spanAt(p.inner,1,t);
  const w=Math.min((h-l)*.045,(u[1]-u[0])*.13);
  const wave=Array.from({length:49},(_,i)=>{
   const f=i/48;
   const swell=Math.sin(Math.PI*f)*(Math.cos(f*13+v*.39)*.58+Math.sin(f*8-v*.33)*.45);
   return at([u[0]+w+(u[1]-u[0]-2*w)*f,t+swell*w*.6]);
  });
  pen.part('volume',()=>pen.line(wave,v%7===0?1.6:.85,ink,'ripples'));
 }
 for(const shape of [...p.steps,...p.inside,...p.benches]){
  const row=shape.map(at);
  pen.part(p.inside.includes(shape)?'pool-steps':undefined,()=>{
   pen.polygon(row,weight.detail);
   shade(row,pen,.54);
  });
 }
 const last=Math.max(hi,...p.steps.flat().map(q=>q[1]));
 pen.line([at([x,lo]),at([x,last])],1.7,ink,'cut-line',[13,6,2,6]);
 for(const depth of [lo,last])pen.dotAt(at([x,depth]),5.5,dark,paper);
 // Heights use a common datum. Positive heights plot above the floor.
 const axis=project([[lo,-p.top],[last,-p.bottom]],[126,583,748,225]).at;
 const point=(depth,y)=>axis([depth,-y]);
 const rect=(u,v,base,top)=>[point(u,base),point(v,base),point(v,top),point(u,top)];
 const leftX=point(lo,0)[0],rightX=point(last,0)[0],level=point(z,0)[1];
 pen.line([[leftX-62,level],[rightX+62,level]],2.2,ink,'datum',[11,4]);
 for(const u of [leftX-59,rightX+9])for(let i=0;i<5;i++)
  pen.line([[u+10*i,level+4],[u+10*i-8,level+13]],1.15,grey);
 const wall=[point(lo,p.bottom),point(hi,p.bottom),point(hi,p.top),point(b,p.top),point(b,p.base),
  point(a,p.base),point(a,p.top),point(lo,p.top)];
 pen.polygon(rect(a,b,p.base,p.waterY),.5,paper,paper,'water-section');
 pen.polygon(wall,weight.outline,dark,paper,'basin-shell');
 hatch(wall,pen,4.5);
 for(let n=1;n<21;n++){
  const y=p.base+(p.waterY-p.base)*n/21;
  const wave=Array.from({length:37},(_,i)=>{
   const t=i/36,depth=a+(b-a)*t;
   return point(depth,y+.014*Math.sin(t*18+n*.47)*Math.sin(t*Math.PI));
  });
  pen.part('depth volume',()=>pen.line(wave,n%5===0?1.15:.72,ink,'ripples'));
 }
 for(const [list,kind,base] of [[p.parts.benches,'seat',p.base],[p.parts.inside,'wet-step',p.base],[p.parts.steps,'dry-step',0]]){
  for(const q of list){
   const extent=spanAt(q.shape,0,x);
   if(extent){
    const outline=rect(...extent,base,q.top);
    pen.polygon(outline,weight.detail,dark,paper,kind);
    pen.part(kind==='wet-step'?'pool-steps':undefined,()=>hatch(outline,pen,5.3,-.74));
   }
  }
 }
 const firstWet=p.parts.inside.filter(q=>q.top>p.waterY).flatMap(q=>spanAt(q.shape,0,x)??[]);
 pen.line([point(a,p.waterY),point(Math.min(b,...firstWet),p.waterY)],weight.outline,dark,'waterline');
 pen.tag(533,false,['Глубина','Depth'],metres(p.waterDepth),point(a,p.waterY),
  {highlight:true,part:'depth',name:['Вода','Water'],value:['Вид в разрезе','Section view']});
 const step=p.parts.inside[0];
 if(step){
  const [u,v]=spanAt(step.shape,0,x);
  pen.tag(533,true,['Ступени','Steps'],pair(p.inside.length,'в чаше','inside'),point((u+v)/2,step.top),{part:'pool-steps'});
 }
 pen.part('volume',()=>{
  pen.text([500,892],['Объём воды','Water volume'],'center');
  pen.text([500,933],[p.litres.toLocaleString('ru-RU')+' л',p.litres.toLocaleString('en-US')+' L'],'center',true);
 });
 return pen.sheet;
}
