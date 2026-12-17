// A single drawing list drives both the SVG and its printable PDF. Analytical
// paths come from the same opening, parts and spaceStudy as the editor.
import {readFile} from 'node:fs/promises';
import {projectDetails} from './project-source.mjs';
import {drawing} from './project-plan-drawing.mjs';
import {dark,paper,ink,grey,oliveText,focus,weight,family,metres,pair,format,count,measure,trim,escape,flat,plane,datum,chart,project,
 hatch,reflections,outline,shade,strokesSvg,extremes} from './project-ink.mjs';
import {wasteSheet} from './project-drainage.mjs';
import {jointSheet} from './project-joint.mjs';
import {facades,basin} from './project-elevations.mjs';
import {bounds,center,oval} from './project-plan-geometry.mjs';
import {pointInside,area} from '../src/space-contours.js';
import {pdfTools} from '../src/pdf-runtime.js';
import {mean,dot,sub,cross,unit} from '../src/geometry.js';
import {hd6Finish} from '../src/hd6-reference.js';

function assembly(source,{snapshot,plans,base}){
 const {plan,stats:s}=source,c=plan.canopy,stairs=snapshot.opening?.approach;
 const pen=chart('assembly',c?['Сборка','Assembly']:['Слои','Layers'],c?
  ['Покрытие и рёбра тента показаны над контуром на земле. Вырез полога учтён.','The membrane and ribs sit over the ground footprint. The flap is included.']:
  ['Панели, рёбра и основание показаны раздельно. На участке панели стыкуют целиком.','The panels, ribs and base are shown apart. Complete panels are joined on site.']);
 const facts=[];
 if(!c)facts.push([['Панелей в куполе','Dome panels'],count(s.glassCount+s.opaqueCount),'panels']);
 facts.push([['Рёбер в каркасе','Frame ribs'],count(s.ribCount),'ribs'],
  [['Площадь покрытия','Cover area'],measure(s.coverArea),'cover']);
 if(c?.door.length)facts.push([['Площадь полога','Flap area'],measure(s.flapArea,2),'flap']);
 pen.web(pen.sheet.title,c?[
  'Покрытие натягивают на каркас. У входа рёбра обходят проём, чтобы полог можно было открыть.',
  'The cover stretches over a frame. Its ribs run around the entrance so the flap can open.'
 ]:[
  'У каждой панели есть каркас из рёбер. В середине рисунка видно, как рёбра соседних панелей сходятся над основанием.',
  'Ribs form the frame of each panel. The middle drawing shows how neighbouring frames meet above the base.'
 ],{rib:focus.line},facts);
 pen.links({rib:'ribs'});
 const faces=c?[...c.panels,...c.door].map(f=>({p:f.p,n:f.normal,door:c.door.includes(f)})):
  snapshot.faces.filter(f=>!f.bottom&&f.p.length>2);
 const ribs=c?c.bars:snapshot.rails.rails;
 const yaw=s.outlet?.startsWith('2/') ? .52 : -.46,co=Math.cos(yaw),si=Math.sin(yaw);
 const cam=[si,.39,co],iso=([x,y,z])=>[x*co-z*si,(x*si+z*co)*.35-y*.93675];
 const rim=c?[c.floor.map(([x,z])=>[x,0,z])]:plans.map(p=>p.rim.map(plane));
 const steps=stairs?.parts.filter(q=>['tread','landing','apron'].includes(q.kind))??[];
 const all=faces.flatMap(f=>f.p);
 const lower=rim.flat().concat(steps.flatMap(q=>q.p));
 const [l,r,t,b]=bounds(all.map(iso)),[left,right,top,bottom]=bounds(lower.map(iso));
 const scale=Math.min(565/(r-l),680/(right-left),892/(2*(b-t)+bottom-top+.5));
 const x=(l+r)/2,y=50-t*scale;
 const shell=p=>{const [u,v]=iso(p);return [500+(u-x)*scale,y+v*scale]};
 const gap=(903-(2*(b-t)+bottom-top)*scale)/2;
 const shift=(b-t)*scale+gap,baseY=50+2*shift;
 const skeleton=p=>{const [u,v]=shell(p);return [u,v+shift]};
 const foundation=p=>{const [u,v]=iso(p);return [500+(u-x)*scale,baseY+(v-top)*scale]};
 const frame=all.map(skeleton),body=all.map(shell);
 const [a1]=extremes(body),[a2,b2]=extremes(frame);
 for(const p of extremes(all.filter(p=>Math.abs(p[1])<.001).length?all.filter(p=>Math.abs(p[1])<.001).map(shell):body)){
  pen.line([p,[p[0],baseY+9]],1.15,grey,'guide',[5,8]);
 }
 // Draw support stems first. The deck surface masks their upper ends.
 if(base){
  const posts=[...base.piles,...base.terrace.piles];
  for(const q of posts){
   const from=foundation([q.x,q.bottom,q.z]),end=foundation([q.x,0,q.z]);
   pen.line([from,end],5.4,dark,'pile');
   pen.line([from,end],1.85,paper);
  }
 }
 for(const p of rim){
  const q=p.map(foundation);
  pen.polygon(q,weight.outline,dark,paper,'perimeter');
  if(c)hatch(q,pen,13,.83,grey);
 }
 if(base){
  for(const plank of base.terrace.boards)pen.polygon(plank.p.map(foundation),.83,ink,paper,'deck');
  for(const p of rim)pen.polygon(p.map(foundation),4.6,dark,null,'deck-edge');
  for(const p of plans)pen.polygon(p.ring.map(v=>foundation(plane(v))),3.2,dark,paper,'house');
  for(const q of base.beams)pen.polygon(q.p.map(foundation),1.95,dark,paper,'beam');
  for(const q of base.joists)pen.polygon(q.p.map(foundation),1.15,ink,paper,'joist');
  for(const q of steps)pen.polygon(q.p.map(foundation),2.3,dark,paper,'step');
 }
 // The far side is a hairline under the visible lattice. Keep every cut
 // member exactly once, including the much shorter ones around the portal.
 const mid=mean(all);
 const depth=q=>dot(sub(q,mid),cam);
 const far=({a,b})=>depth(lerp3(a,b,.5))<0;
 const front=[];
 for(const rib of ribs){
  const p=[rib.a,rib.b].map(skeleton);
  if(far(rib))pen.line(p,1.13,grey,'rib');
  else front.push(p);
 }
 // Lay the knock-out under the entire near net before inking it. A white
 // stroke per rib would sever the neighbouring members at every joint.
 for(const p of front)pen.line(p,5.6,paper);
 for(const p of front)pen.line(p,3.55,dark,'rib');
 const sorted=[...faces].sort((a,b)=>depth(mean(a.p))-depth(mean(b.p)));
 const polygons=sorted.map(f=>f.p.map(shell));
 const exterior=outline(polygons);
 for(const [i,f] of sorted.entries()){
  const p=polygons[i];
  const window=!c&&snapshot.glassCells.has(f.faceKey);
  pen.part(f.door?'cover flap':'cover',()=>{
   pen.polygon(p,weight.detail,dark,window?dark:paper,window?'window':'panel');
   // The number describes individual panels. The area describes all
   // surfaces, including windows. Keep edges and faces independent.
   if(!c)pen.overlay(p,'panels','line',true);
   if(window)reflections(p,pen);
   else if(f.door)hatch(p,pen,4.7);
   else if(dot(f.n,cam)>0){
    const side=f.n[0]*co-f.n[2]*si;
    shade(p,pen,side*.9-f.n[1]*.48,.67+side*.4);
   }
  });
  pen.part(c?'cover':'panels',()=>{
   for(let j=0;j<p.length;j++){
    const edge=[p.at(j-1),p[j]];
    if(exterior(edge))pen.line(edge,weight.outline,dark,'silhouette');
   }
  });
 }
 if(s.outlet){
  const f=plan.best.flue;
  const p=f.points.slice(-3).map(v=>shell(datum(plan,v)));
  const normal=mean(f.roof.map(v=>datum(plan,v)));
  // A rear outlet remains a dashed registration on the exploded map.
  const behind=depth(normal)<0;
  pen.line(p,7,paper);
  pen.line(p,3.7,dark,'flue',behind?[3,5]:null);pen.dotAt(p[0],4);
 }
 // A silhouette extremum may be an opaque face. Pick a point actually
 // covered by the window (or flap) after the nearer faces are painted.
 const anchors=[];
 for(const [i,f] of sorted.entries()){
  if(!(c?f.door:snapshot.glassCells.has(f.faceKey)))continue;
  const p=polygons[i],q=center(p);
  if(!pointInside(p,...q)||polygons.some((other,j)=>j>i&&pointInside(other,...q)))continue;
  anchors.push({q,score:q[0]+Math.sqrt(area(p))-.35*Math.abs(q[1]-169)});
 }
 const anchor=anchors.sort((a,b)=>b.score-a.score)[0]?.q;
 const cover=c?['Покрытие','Cover']:['Панели','Panels'];
 const value=c?(s.cover==='film'?['Плёнка','Film']:['Ткань','Fabric']):
  (s.glassCount?['С окнами и без','Solid and glazed']:['Без окон','Solid']);
 pen.tag(80,false,c?value:cover,format(s.coverArea),a1,{name:cover,value,part:c?'cover':'panels cover'});
 if(c)pen.tag(184,true,['Полог','Flap'],format(s.flapArea),anchor,{part:c.door.length?'flap':'cover'});
 else if(s.glassCount)pen.tag(169,true,['Окна','Windows'],pair(s.glassCount,'шт.','panels'),anchor,{part:'panels'});
 pen.tag(a2[1]-27,false,['Рёбра','Ribs'],pair(s.ribCount,'шт.','pcs'),a2,
  {highlight:true,part:'ribs',value:c?['Под покрытием','Under the cover']:undefined});
 pen.tag(b2[1]+24,true,['Длина','Length'],metres(s.ribLength,1),b2,
  {highlight:true,part:'ribs',value:metres(s.ribLength,1).map((n,i)=>n+(i?' in all':' суммарно'))});
 if(c)pen.tag(939,false,['Грунт','Ground'],['Без настила','No decking']);
 else{
  pen.tag(927,false,['Опоры','Supports'],pair(base.piles.length+base.terrace.piles.length,'шт.','pcs'));
  if(stairs){
   const rise=stairs.rises+' × '+Math.round(stairs.rise*1000);
   pen.tag(927,true,['Лестница','Stairs'],[rise+' мм',rise+' mm']);
  }
 }
 return pen.sheet;
}
const lerp3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

function foundation({stats:s},{snapshot,plans,base,accessories}){
 const approach=snapshot.opening?.approach;
 const remark=s.purpose==='pool'?['Чаша требует отдельного проекта опирания.','The pool requires a separate support design.']:
  ['Положение опор из модели. Нагрузки и грунт требуют отдельной проверки.','Support positions from the model. Check loads and ground conditions separately.'];
 const pen=chart('foundation',['Основание','Foundation'],remark);
 const facts=[[['Опоры под домом','House supports'],count(base.piles.length),'house-supports']];
 if(base.terrace.piles.length)facts.push([['Опоры под террасой','Deck supports'],count(base.terrace.piles.length),'deck-supports']);
 pen.web(['Опоры','Supports'],s.purpose==='pool'?[
  'Точки показывают, где балки опираются на сваи. Опоры под чашей нужно спроектировать отдельно.',
  'The dots mark piles supporting the beams. The pool needs a separate support design.'
 ]:[
  'На сваи укладывают балки, затем собирают каркас пола. Точки показывают места опор в модели. Для участка их проверяют по грунту и нагрузке.',
  'Beams rest on piles and carry the floor frame. Dots show the model’s support positions. Check the soil and loads for the site.'
 ],{'support-point':focus.solid},facts);
 const rims=plans.map(p=>p.rim.map(plane)),steps=approach?.parts.filter(q=>['tread','landing','apron'].includes(q.kind))??[];
 if(steps.length){
  const rise=approach.rises+' × '+Math.round(approach.rise*1000);
  facts.push([['Лестница у входа','Entrance stairs'],[rise+' мм',rise+' mm'],'stairs']);
  pen.links({step:'stairs'});
 }
 const points=[...rims.flat(),...steps.flatMap(q=>q.p)].map(flat);
 const g=project(points,[124,78,752,626]),at=v=>g.at(flat(v));
 for(const loop of rims)pen.polygon(loop.map(at),3,dark,paper,'perimeter');
 for(const p of base.terrace.boards)pen.polygon(p.p.map(at),.84,ink,paper,'deck');
 for(const loop of rims)pen.polygon(loop.map(at),5,dark,null,'deck-edge');
 for(const p of plans)pen.polygon(p.ring.map(v=>at(plane(v))),weight.outline,dark,paper,'house');
 for(const {joists,beams} of [base,base.terrace]){
  for(const p of joists)pen.polygon(p.p.map(at),weight.fine,ink,paper,'joist');
  for(const p of beams)pen.polygon(p.p.map(at),weight.detail,dark,paper,'beam');
 }
 // Show every support on the plan, including those beneath the porch.
 for(const p of steps)pen.polygon(p.p.map(at),weight.detail,dark,paper,'step');
 const supports=[];
 for(const [list,key] of [[base.piles,'house-supports'],[base.terrace.piles,'deck-supports']])for(const p of list){
  const q=at([p.x,0,p.z]);
  supports.push({q,key});
  pen.dotAt(q,9.2,paper);
  pen.part(key,()=>pen.dotAt(q,7.8,dark,dark,'support-point'));
  pen.dotAt(q,1.6,paper);
 }
 const a=s.terrace,posts=base.piles.length+base.terrace.piles.length;
 const near=([x,y])=>Math.hypot(x-228,y-76);
 const closest=supports.sort((a,b)=>near(a.q)-near(b.q))[0];
 pen.tag(76,false,['Опоры','Supports'],pair(posts,'шт.','pcs'),closest?.q,
  {highlight:true,value:['Под балками','Under the beams'],leaderPart:closest?.key,
   part:base.terrace.piles.length?'house-supports deck-supports':'house-supports'});
 pen.tag(76,true,a?['Терраса','Deck']:['Крыльцо','Porch'],a?
  metres(a,1).map((n,i)=>n+(i?' wide':' в ширину')):['У входа','Entry only'],null,
  {part:base.terrace.piles.length?'deck-supports':steps.length?'stairs':undefined});
 if(approach){
  const n=approach.rises,h=Math.round(approach.rise*1000),d=Math.round(approach.tread*1000);
  pen.part(steps.length?'stairs':undefined,()=>{
   pen.tag(670,false,['Лестница','Stairs'],[n+' × '+h+' мм вверх',n+' × '+h+' mm rise']);
   pen.tag(670,true,['Ступени','Steps'],[(n-1)+' × '+d+' мм вглубь',(n-1)+' × '+d+' mm deep']);
  });
 }
 // Layer thicknesses are labelled; very thin layers are graphically
 // enlarged so they remain distinguishable on paper and narrow displays.
 if(accessories.heatedFloor!==false&&base.layers.length){
  const titles=[['Пенофол','Foam foil'],['Пеноплекс','XPS'],['Плёнка','Aluminium film'],['Стяжка','Screed']];
  const stack=hd6Finish.map((q,i)=>({...q,title:titles[i]})).reverse();
  for(const [i,row] of stack.entries()){
   const x=43+i*237,y=831,v=5+row.depth*475,h=Math.round(row.depth*1000);
   const p=[[x,y],[x+158,y],[x+195,y-24],[x+37,y-24]];
   const cut=[[x,y],[x+158,y],[x+158,y+v],[x,y+v]];
   pen.polygon(cut,2.8);
   if(i===0){
    // Broken aggregate in the screed, regular cut strokes in the foam.
    for(let j=0;j<39;j++){
     const a=x+5+j*3.86,b=y+5+(j*13%19);
     pen.line([[a,b],[a+1.6,b+(j%3)-1]],j%4===0?2:1,ink,'aggregate');
    }
   }else if(i===2)hatch(cut,pen,5,-.83);
   pen.polygon([[x+158,y],[x+195,y-24],[x+195,y-24+v],[x+158,y+v]],2.8,dark,dark);
   pen.polygon(p,2.8,dark,i===1?dark:paper,'floor-layer');
   if(i===1)reflections(p,pen);
   else if(i===3)hatch(p,pen,4.2,1.02);
   else shade(p,pen,.93,.91);
   pen.text([x,907],row.title,'left',true,207);
   pen.text([x,940],[h+' мм',h+' mm']);
  }
 }
 return pen.sheet;
}

function routeSheet({plan},{services:q}){
 const pen=chart('routes',['Коммуникации','Services'],[
  'Резерв под полом. Длина учитывает подъёмы. Состав сетей, диаметры и уклоны не заданы.',
  'Reserved space below the floor, including risers. Networks, diameters and slopes are unspecified.'
 ]);
 const view=drawing(plan),f=plan.best.flue;
 const size=[0,1].map(en=>Math.round(q.width*1000)+' × '+Math.round(q.height*1000)+(en?' mm':' мм'));
 const width=[Math.round(q.reserveWidth*1000)+' мм',Math.round(q.reserveWidth*1000)+' mm'];
 pen.web(['Под полом','Underfloor'],[
  'От края дома к кухне и санузлу намечен путь для труб. По бокам оставлено место для доступа. Диаметры и уклоны ещё нужно рассчитать.',
  'The proposed route runs under the floor to the kitchen and bathroom, with space for access on both sides. Pipe sizes and gradients still need design.'
 ],{'service-lane':{...focus.line,w:weight.route},allowance:focus.line,'service-strip':focus.band,
  'level-change':focus.edge,'service-end':focus.line,'service-dot':focus.solid},[
  [['Длина пути для труб','Pipe route length'],metres(q.length),'pipe-route'],
  [['Ширина с запасом','Width with access'],pair(Math.round(q.reserveWidth*100),'см','cm'),'access']
 ]);
 const targets={allowance:'access','service-strip':'access','service-lane':'pipe-route',
  'level-change':'pipe-route','service-end':'pipe-route','service-dot':'pipe-route'};
 pen.links(targets);
 const legs=q.lanes.map(lane=>lane.map(flat));
 const pillars=q.supports.filter(p=>!p.terrace);
 const envelope=[...view.floors.flat(),...legs.flat(),...pillars.map(p=>[p.x,p.z])];
 const g=project(envelope,[170,130,660,640]),at=g.at;
 // Floor polygons deliberately close across the portal and the shared
 // passage. Ink only the walls and threshold split by the plan renderer.
 for(const {p,closed,kind,dash,stroke,fill} of view.shapes){
  if(kind==='floor'||kind==='route'||kind==='standing'||kind==='overhead')continue;
  const edge=p.map(at);
  if(kind==='wall'){pen.line(edge,weight.outline,dark,'perimeter');continue}
  if(kind==='window'){
   pen.polygon(edge,1,ink,paper,'glass-outline');
   hatch(edge,pen,4.7,.74,grey,.76);
   continue;
  }
  if(!stroke&&!fill)continue;
  const wet=['washroom','wet-wing','bath','shower-tray','kitchen'].includes(kind);
  const mask=fill&&closed?(fill===stroke?ink:paper):null;
  pen.line(edge,wet?weight.detail:weight.fine,!stroke?paper:wet?ink:grey,'room',dash?.map(v=>v*4.5),mask,closed);
 }
 for(const p of pillars)pen.polygon(oval(at([p.x,p.z]),Math.max(3.2,g.scale*p.radius)),2.2,dark,paper,'pile');
 const extent=Math.max(9,q.reserveWidth*g.scale);
 for(const leg of legs)pen.line(leg.map(at),extent+5,paper);
 for(const leg of legs)pen.line(leg.map(at),extent,ink,'allowance');
 for(const leg of legs)pen.line(leg.map(at),extent-2.8,paper,'service-strip');
 for(const leg of legs)pen.line(leg.map(at),4.7,dark,'service-lane');
 const first=q.lanes[0];
 for(let i=1;i<first.length-1;i++)if(first[i][1]!==first[i-1][1]){
  const p=at(legs[0][i]);
  pen.polygon(oval(p,10,10,4),2.6,dark,paper,'level-change');
  pen.dotAt(p,3,dark,dark,'service-dot');
  const mm=Math.round((first[i][1]-first[i-1][1])*1000);
  pen.sheet.note=['Ромб — подъём на '+mm+' мм за обвязкой. Длина с подъёмами. Диаметры и уклоны не заданы.',
   'Diamond marks a '+mm+' mm rise past the beam. Length includes risers. Diameters and gradients are unspecified.'];
  pen.sheet.webNote=[
   'Под полом намечен путь к кухне и санузлу. У ромба трубы поднимаются на '+mm+' мм, чтобы обойти балку. Диаметры и уклоны ещё нужно рассчитать.',
   'The route runs to the kitchen and bathroom. At the diamond it rises '+mm+' mm to clear a beam. Pipe sizes and gradients still need design.'
  ];
 }
 const labels={kitchen:['Кухня','Kitchen'],bath:['Санузел','Washroom']};
 const stops=legs.map((leg,i)=>({p:at(leg.at(-1)),label:labels[q.terminals[i]],
  note:q.terminals[i]==='bath'&&plan.best.familyBath?['К раковине','To the basin']:['Вверх к полу','Up to the floor']}));
 stops.push({p:at(legs[0][0]),label:['К дому','To the house'],note:['Со стороны улицы','From outside']});
 if(f){
  const p=f.points.map(point=>at(flat(point)));
  pen.line(p,7,paper);pen.line(p,2.7,dark,'outlet',[7,7]);
  const roof=at(flat(f.outer));
  pen.polygon(oval(roof,15,15,6),2.6,dark,paper,'outlet-panel');
  stops.push({p:roof,label:['Дымоход','Flue'],note:[f.key,f.key],flue:true});
 }
 // A second dome can leave the entire opposite margin free. Locate the
 // two callouts as close as possible to their ends, with no text over
 // the footprint and no diagonal leader crossing the other room.
 const order=stops.sort((a,b)=>a.p[0]-b.p[0]),end=Math.ceil(order.length/2);
 for(const [right,list] of [order.slice(0,end),order.slice(end)].entries()){
  list.sort((a,b)=>a.p[1]-b.p[1]);
  const margin=view.floors.flat().map(at).filter(([x])=>right?x>746:x<254).map(([,y])=>y);
  const top=Math.min(...margin)-55,bottom=Math.max(...margin)+54;
  const free=y=>y<top||y>bottom;
  const reachesMargin=({p:[x]})=>right?x>772:x<228;
  let best=Infinity,levels=[93,733];
  for(let y=72;y<=824;y+=8){
   if(!free(y))continue;
   const distance=Math.abs(list[0].p[1]-y);
   if(list.length===1&&distance<best){best=distance;levels=[y]}
   if(list.length===1)continue;
   if(reachesMargin(list[1])&&y>list[1].p[1]-22)continue;
   for(let z=y+104;z<=824;z+=8){
    if(reachesMargin(list[0])&&z<list[0].p[1]+22)continue;
    const cost=distance+Math.abs(list[1].p[1]-z);
    if(free(z)&&cost<best){best=cost;levels=[y,z]}
   }
  }
  list.forEach(({p,label,note,flue},i)=>{
   pen.tag(levels[i],right,label,note,p,{highlight:!flue,part:flue?undefined:'pipe-route',
    value:flue?['Через панель','Through the panel']:undefined});
   pen.dotAt(p,9,dark,paper,flue?'':'service-end');
   pen.dotAt(p,4,dark,dark,flue?'':'service-dot');
  });
 }
 // Retain full dimensions in print. The screen legend repeats the
 // actual marks so that a reader does not have to guess their meaning.
 const sample=(kind,x,w,color=dark,dash)=>({kind,p:[[x-56,878],[x+56,878]],w,color,dash,part:targets[kind]});
 const dot=(kind,x,r,fill)=>({kind,p:oval([x,878],r),w:weight.detail,color:dark,closed:true,fill,part:targets[kind]});
 pen.sheet.webLegend=[
  sample('allowance',174,18),sample('service-strip',174,14),sample('service-lane',174,weight.route),
  dot('pile',500,8,paper),
  ...(f?[sample('outlet',826,2.7,dark,[7,7])]:[dot('service-end',826,9,paper),dot('service-dot',826,4,dark)])
 ];
 const strip=(x,title,value,meaning,part)=>{
  pen.text([x,888],title,'center',true,278,['','']);
  pen.text([x,926],value,'center',false,270,meaning,false,part);
 };
 strip(174,['Длина пути','Path length'],metres(q.length),['Путь труб под полом','Underfloor pipe route'],'pipe-route access');
 strip(500,['Место для труб','Space for pipes'],size,['Опоры дома','House supports']);
 strip(826,['Ширина с запасом','Width with access'],width,
  f?['Путь дымохода','Flue route']:['Подвод к полу','Up to the floor'],f?undefined:'pipe-route');
 return pen.sheet;
}

function socketSheet({plan}){
 const f=plan.best.flue;
 const pen=chart('socket',['Вывод трубы','Flue outlet'],[
  'Панель '+f.key+'. Ось через центры двух контуров. Проходка и отступы требуют отдельного проекта.',
  'Panel '+f.key+'. The axis passes through both centres. Penetration and clearances need separate design.'
 ]);
 const stove=f.kind==='wood',tip=metres(f.points.at(-1)[1]);
 pen.web(['Дымоход','Flue'],[
  'От '+(stove?'печи':'котла')+' труба выходит через центр панели без окна. Сверху показана эта панель, снизу — путь трубы в разрезе. Сам проход и зазоры требуют отдельного проекта.',
  'The flue runs from the '+(stove?'stove':'boiler')+' through the centre of a solid panel. See the panel above and the flue in section below. The penetration and clearances need separate design.'
 ],{'flue-axis':focus.line,'flue-centre':focus.solid,cap:focus.line},[
  [['Верх трубы над полом','Flue top above floor'],tip,'flue-top'],
  [['Высота у обшивки','Height at lining'],metres(f.inner[1]),'flue-panel']
 ]);
 pen.links({roof:'flue-panel',lining:'flue-panel',collar:'flue-panel','flue-centre':'flue-panel',
  'centre-line':'flue-panel',section:'flue-panel',cap:'flue-top','flue-axis':'flue-top'});
 // The two six-point centroids are coupled by the route, not by an
 // assumed regular hexagon or a cylinder normal to the floor.
 const u=unit(cross([0,1,0],f.axis)),v=unit(cross(f.axis,u));
 const planar=p=>{const d=sub(p,f.outer);return [dot(d,u),-dot(d,v)]};
 const front=project(f.roof.map(planar),[89,79,424,423]).at;
 const ring=f.roof.map(p=>front(planar(p))),mark=front(planar(f.outer));
 pen.polygon(ring,weight.outline,dark,paper,'roof');
 pen.part('flue-panel',()=>shade(ring,pen,1,.65));
 for(const p of ring)pen.line([p,mark],1.2,grey,'centre-line',[5,8]);
 pen.polygon(f.lining.map(p=>front(planar(p))),1.2,ink,null,'lining');
 for(const [r,w] of [[48,4.3],[34,2.1],[28,2.3]]){
  const contour=oval(mark,r,r,48);
  pen.polygon(contour,w,dark,paper,'collar');
  if(r===48)pen.part('flue-panel',()=>hatch(contour,pen,3.2));
 }
 pen.dotAt(mark,22,dark,dark,'flue-centre');
 pen.tag(165,true,['Центр грани','Panel centre'],[f.key,f.key],mark,
  {name:['Дымоход','Flue'],value:['В центре панели','At the panel centre'],highlight:true,part:'flue-panel'});
 const middle=mean(f.roof),[x,y,z]=middle;
 const d=Math.hypot(f.axis[0],f.axis[2]);
 const horizontal=d<1e-7?[1,0,0]:[f.axis[0]/d,0,f.axis[2]/d];
 const section=p=>[dot(sub(p,[x,y,z]),horizontal),-p[1]];
 const k=project(f.points.map(section),[310,555,380,389]);
 const map=p=>k.at(section(p));
 const path=f.points.map(map);
 const a=map(f.inner),b=map(f.outer);
 const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
 const offset=(p,h)=>[p[0]-dy*h/l,p[1]+dx*h/l];
 const through=[offset(a,-102),offset(b,-102),offset(b,102),offset(a,102)];
 pen.polygon(through,weight.outline,dark,paper,'section');pen.part('flue-panel',()=>hatch(through,pen,4.3));
 pen.line(path,19,dark,'flue-axis');pen.line(path,10,paper);
 for(const point of [a,b])pen.line([offset(point,-19),offset(point,19)],5,dark);
 const top=path.at(-1);
 pen.line([[top[0]-13,top[1]],[top[0]+13,top[1]]],6,dark,'cap');
 pen.tag(548,true,['Верх трубы','Flue top'],tip,top,{value:['Снаружи дома','Outside the house'],highlight:true,part:'flue-top'});
 const aboveFloor=y=>metres(y).map((n,i)=>n+(i?' above floor':' от пола'));
 pen.tag(659,false,['Обшивка','Lining'],aboveFloor(f.inner[1]),a,{name:['У панели','At the panel'],part:'flue-panel'});
 pen.tag(874,false,stove?['Печь','Stove']:['Котёл','Boiler'],aboveFloor(f.points[0][1]),path[0]);
 return pen.sheet;
}

export function engineeringSheets(source){
 const data=projectDetails(source);
 const out=[assembly(source,data),facades(source,data)];
 if(!source.plan.canopy){
  const joint=jointSheet(source,data);
  if(joint)out.unshift(joint);
 }
 if(data.base)out.push(foundation(source,data));
 if(source.stats.waterDepth)out.push(basin(source));
 if(data.services?.lanes.length)out.push(routeSheet(source,data));
 const waste=wasteSheet(source,data);
 if(waste)out.push(waste);
 if(source.stats.outlet)out.push(socketSheet(source));
 return out;
}

function valid(sheet){
 for(const path of sheet.paths)for(const p of path.p){
  if(p.some(v=>!Number.isFinite(v)||v<0||v>1000))throw Error('Outside '+sheet.kind+' drawing: '+p+' '+path.kind);
 }
}

export function technologySvg(sheet,en=false){
 valid(sheet);
 const text=(ru,eng)=>escape(en?eng:ru);
 const words=sheet.labels.filter(label=>label.webWords?.[0]!=='').map(({p:[x,y],words,webWords=words,size,align,weight,highlight,part})=>
  `<text x="${trim(x)}" y="${trim(y)}" font-size="${size}" font-weight="${weight}"${highlight?' fill="'+oliveText+'"':''} text-anchor="${align==='left'?'start':align==='right'?'end':'middle'}"${part?' data-part="'+escape(part)+'"':''} data-en="${escape(webWords[1])}">${text(...webWords)}</text>`);
 const note=sheet.webNote??sheet.note??sheet.title;
 const title=sheet.webTitle??sheet.title;
 return `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 1000 1000" stroke-linejoin="round" stroke-linecap="round"><title data-en="${escape(title[1])}">${text(...title)}</title><desc data-en="${escape(note[1])}">${text(...note)}</desc><rect width="1000" height="1000" fill="#fff"/><g fill="none">${strokesSvg(sheet.paths,sheet.styles)}${strokesSvg(sheet.webLegend??[],sheet.styles)}</g><g font-family="${family}" stroke="none" fill="${dark}">${words.join('')}</g></svg>`;
}

let manrope;
export async function systemsPdf(source,sheets=engineeringSheets(source)){
 const {item}=source;
 const [PDF]=await pdfTools();
 const doc=new PDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:3});
 manrope??=await readFile(new URL('../assets/manrope-variable.ttf',import.meta.url),'base64');
 doc.addFileToVFS('Manrope.ttf',manrope);
 doc.addFont('Manrope.ttf','Manrope','normal');
 doc.setFont('Manrope','normal');
 doc.setProperties({author:'Геосатва',title:'Геосатва · '+item.title[0],subject:'Схемы устройства'});
 function text(t,x,y,size,align='left',limit=180,weight=500){
  doc.setFontSize(size);
  const w=doc.getTextWidth(t);
  if(w>limit)doc.setFontSize(size*limit/w);
  // jsPDF subsets the default outlines of the variable font (weight 200).
  // Reinforce them in text mode so Cyrillic remains selectable in print.
  doc.setDrawColor(dark);doc.setTextColor(dark);
  doc.setLineWidth(doc.getFontSize()*25.4/72*(weight===650?.04:.022));
  doc.text(t,x,y,{align,renderingMode:'fillThenStroke'});
 }
 const k=.186;
 for(const [i,s] of sheets.entries()){
  valid(s);
  if(i)doc.addPage();
  doc.setLineJoin('round');doc.setLineCap('round');
  text('ГЕОСАТВА',14,17,9,'left',100,650);
  text(item.code+'    /    '+String(i+1).padStart(2,'0')+'   —   '+String(sheets.length).padStart(2,'0'),196,17,9,'right');
  text(s.title[0],14,34,23,'left',180,650);
  text(item.title[0],14,43,11);
  for(const {p,w,color,closed,dash,fill} of s.paths){
   doc.setDrawColor(color);doc.setLineWidth(k*w);
   if(fill)doc.setFillColor(fill);
   if(dash)doc.setLineDashPattern(dash.map(v=>v*k),0);
   const delta=p.slice(1).map(([x,y],j)=>[(x-p[j][0])*k,(y-p[j][1])*k]);
   doc.lines(delta,12+p[0][0]*k,52+p[0][1]*k,[1,1],fill?'FD':'S',closed);
   if(dash)doc.setLineDashPattern([],0);
  }
  for(const {p:[x,y],words,size,limit,align,weight} of s.labels)
   text(words[0],12+x*k,52+y*k,k*size*72/25.4,align,k*limit,weight);
  doc.setFontSize(10);
  const note=doc.splitTextToSize(s.note[0],171);
  for(const [j,label] of note.entries())text(label,14,254+j*5.2,10);
  text('Эскиз · Без масштаба',14,282,8.5);
  text('Для монтажа требуется рабочий проект',196,282,8.5,'right');
 }
 return new Uint8Array(doc.output('arraybuffer'));
}
