import {dist,mean,sub,dot,cross,mag,unit} from './geometry.js';

const pairs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const area=p=>mag(pairs(p).reduce((s,[a,b])=>cross(a,b).map((v,i)=>v+s[i]),[0,0,0]))/2;
const plan=([x,,z])=>[x,-z];
const sand=[234,222,194],mint=[203,229,217];

function table(api,title,section,labels,xs,rows,note,panels){
 const {head,text,line,muted,green}=api;
 for(let start=0;start<rows.length;start+=16){
  head(title,section);
  labels.forEach((s,i)=>text(s,xs[i],46,9,muted));
  rows.slice(start,start+16).forEach((row,i)=>{
   const y=55+i*7.7;
   row.forEach((v,j)=>text(v,xs[j],y,9,j?undefined:green));
   if(panels)api.guide?.reference(panels[start+i].label,14,y-4.8,32,7.4);
   line([14,y+2.6],[283,y+2.6]);
  });
  text(note,14,182,9,muted);
 }
}

export function skinSheets(m,cat,api){
 const {fit,line,text,poly,head,fmt,ink,muted,green,paper}=api;
 const skirts=new Set(m.faces.filter(f=>f.skirt).map(f=>f.p));
 const belt=cat.items.filter(p=>p.fragments.some(f=>skirts.has(f)));
 const surface=items=>items.reduce((sum,p)=>sum+p.fragments.reduce((a,f)=>a+area(f),0),0);
 const rows=cat.groups.map(g=>[
  g.label+(g.hd6Type?' · '+g.hd6Type:''),g.items.length,fmt(surface([g.sample]),3),fmt(surface(g.items),3),
  fmt(g.sample.edges.reduce((a,e)=>a+dist(e.a,e.b),0)*1000),
  [...new Set(g.items.map(p=>p.owner))].join(', ')
 ]);
 table(api,'Ведомость панелей оболочки','ОБШИВКА',
  ['Марка','Кол-во','Одна, м²','Всего, м²','Периметр одной, мм','Купола'],[14,48,81,118,156,230],rows,
  'Итого '+cat.items.length+' шт.  ·  '+fmt(surface(cat.items),3)+' м² по поверхности. Загибы, нахлёсты и отходы не включены. Нажмите на марку, чтобы открыть контур.',cat.groups);
 // A bottom projection from inside the open shell, without the closing floor.
 const roof=cat.items.filter(p=>p.n[1]>.001);
 if(roof.length){
  head('Оболочка изнутри · вид снизу','МОНТАЖ');
  const map=fit(roof.flatMap(p=>p.fragments.flat().map(plan)),[18,41,261,129]);
  const seen=[];
  for(const p of roof.slice().sort((a,b)=>mean(b.fragments.flat())[1]-mean(a.fragments.flat())[1])){
   for(const f of p.fragments)poly(f.map(q=>map(plan(q))),paper);
   for(const {a,b} of p.edges)line(map(plan(a)),map(plan(b)),ink,.27);
   const [x,y]=map(plan(mean(p.fragments.flat())));
   if(!seen.some(([a,b])=>Math.abs(a-x)<10&&Math.abs(b-y)<4)){
    text(p.group,x,y+1,7,green,'center');seen.push([x,y]);
   }
  }
  text('Проекция верхних панелей. Марки соответствуют ведомости и листам контуров.',14,182,9,muted);
 }
 if(!belt.length)return;
 const mm=x=>fmt(x*1000);
 // Chain panels by shared vertical seams. A gap at a doorway or a second
 // building starts a separate strip. Fragments retain the catalogue label.
 const panels=belt.map(p=>{
  const u=unit(cross([0,1,0],p.n)),points=p.fragments.flat().sort((a,b)=>dot(sub(a,b),u));
  const flat=q=>[q[0],0,q[2]],a=flat(points[0]),b=flat(points.at(-1));
  return {p,a,b,w:dist(a,b),u};
 }).filter(q=>q.w>1e-7);
 const remaining=new Set(panels);
 while(remaining.size){
  let next=[...remaining].find(q=>![...remaining].some(r=>dist(q.a,r.b)<1e-5))??remaining.values().next().value;
  const chain=[];
  while(next){
   chain.push(next);remaining.delete(next);
   next=[...remaining].find(q=>dist(q.a,next.b)<1e-5);
  }
  for(let start=0;start<chain.length;start+=15){
   const group=chain.slice(start,start+15);
   head('Развёртка юбки · '+mm(m.skirtHeight)+' мм','НИЖНИЙ ПОЯС');
   const map=fit([[0,0],[group.reduce((sum,q)=>sum+q.w,0),m.skirtHeight]],[15,49,264,44]);
   const top=fit(panels.flatMap(q=>[plan(q.a),plan(q.b)]),[18,114,106,58]);
   let offset=0;
   for(const q of panels)line(top(plan(q.a)),top(plan(q.b)),ink,.25);
   for(const {p,a,b,w,u} of group){
    const to=q=>map([offset+dot(sub(q,a),u),q[1]]);
    for(const f of p.fragments)poly(f.map(to),mint);
    for(const e of p.edges)line(to(e.a),to(e.b),ink,.32);
    const x=map([offset+w/2,0])[0],width=map([offset+w,0])[0]-map([offset,0])[0];
    if(width>9)text(p.group,x,46,8,green,'center');
    if(width>11)text(mm(w),x,99,8,ink,'center');
    line(top(plan(a)),top(plan(b)),green,1.2);
    offset+=w;
   }
   text('Выделенный участок плана',136,125,11);
   text('Длина по развёртке '+mm(offset)+' мм',136,136,10);
   text('Участок начинается в точке X / Z, мм',136,148,9,muted);
   text([group[0].a[0],group[0].a[2]].map(mm).join(' / '),136,158,10);
   text('Размеры по контуру. Подрезки проёма показаны по фактическим границам панелей.',14,181,9,muted);
  }
 }
}

export function foundationSheets(base,api){
 const {head,text,line,poly,fit,fmt,ink,muted,green,paper}=api;
 const {piles,beams,joists,boards,layers,braces=[],caps=[],starters=[]}=base;
 const mm=x=>fmt(x*1000);
 const outline=(p,map,col,stroke=ink)=>{
  const q=p.map(map);poly(q,col);
  for(const [a,b] of pairs(q))line(a,b,stroke,.19);
 };
 if(boards.length){
  head('Сборка основания по уровням','МОНТАЖ');
  const tiers=[['Черновой пол',boards],['Лаги и распорки',[...joists,...braces]],['Обвязка',beams],['Сваи и оголовки',[...piles,...caps]]];
  const axon=([x,,z])=>[.8*x-.6*z,-.32*(.6*x+.8*z)];
  const map=fit(base.parts.filter(q=>!q.terrace).flatMap(p=>p.p.map(axon)),[20,40,155,32]);
  tiers.forEach(([name,parts],i)=>{
   const to=p=>{const [x,y]=map(axon(p));return [x,y+i*35]};
   for(const q of parts)outline(q.p,to,i%2?mint:sand);
   text('0'+(4-i)+'   '+name,184,54+i*35,12);
   text('Элементов '+parts.length,184,62+i*35,9,muted);
  });
  text('Снизу вверх. Расстояния между уровнями увеличены для наглядности.',14,183,9,muted);
 }
 const terrace=base.terrace;
 const fields=[
  ['План свай и обвязки',[...beams,...caps,...piles],piles],
  ['Лаги и опорные балки',[...beams,...braces,...joists],joists],
  ['Раскладка досок чернового пола',boards,[]],
  ['Стартовый брус',starters,starters],
  ...(terrace?.boards.length?[
   ['Терраса · опоры, обвязка и лаги',[...terrace.beams,...terrace.joists,...terrace.caps,...terrace.piles],terrace.piles,terrace],
   ['Терраса · раскладка по секторам',terrace.boards,[],terrace]
  ]:[])
 ];
 for(const [title,parts,marked,outside] of fields){
  if(!parts.length)continue;
  head(title,'ОСНОВАНИЕ');
  const fitPlan=fit(parts.flatMap(q=>q.p.map(plan)),[16,42,170,131]),to=q=>fitPlan(plan(q));
  const sectors=new Map();
  for(const q of parts){
   outline(q.p,to,q.sector!=null?q.sector%2?sand:paper:marked.includes(q)?mint:sand);
   if(q.sector!=null){
    const a=sectors.get(q.sector)??[];a.push(mean(q.p));sectors.set(q.sector,a);
   }
  }
  const labels=marked.map(q=>[q.id,mean(q.p)]).concat([...sectors].map(([s,pts])=>[s,mean(pts)]));
  const used=[];
  for(const [id,p] of labels){
   const [x,y]=to(p);
   if(used.some(([u,v])=>Math.abs(u-x)<13&&Math.abs(v-y)<5))continue;
   api.doc.setFillColor(255,255,255);api.doc.roundedRect(x-6,y-2.2,12,4.4,1,1,'F');
   text(id,x,y+1,7,green,'center');used.push([x,y]);
  }
  text(outside?'Состав террасы':'Состав основания',198,55,12);
  const items=outside?[['Опоры',terrace.piles.length],['Обвязка',terrace.beams.length],['Лаги',terrace.joists.length],['Доски',terrace.boards.length],['Вынос, мм',mm(terrace.width)]]:
  [['Опоры',piles.length],['Обвязка',beams.length],['Лаги',joists.length],['Распорки',braces.length],['Доски',boards.length]];
  for(const [i,[name,count]] of items.entries()){
   text(name,198,70+i*11,10,muted);text(count,277,70+i*11,10,ink,'right');
  }
  if(outside)text('Эскиз по схеме пола HD6, листы 8–12.',198,145,9,muted);
  if(sectors.size)text('Номера на плане обозначают секторы.',198,134,9,green);
  text('Вид сверху. Ось X направлена вправо, ось Z вниз. Координаты отсчитываются от начала модели.',14,181,9,muted);
 }
 if(base.flashings?.length){
  head('Нижнее примыкание входа','ОСНОВАНИЕ  /  ММ');
  const parts=[...base.flashings,...base.thresholds];
  const map=fit(parts.flatMap(q=>q.p.map(plan)),[19,45,259,49]);
  for(const q of parts){
   outline(q.p,p=>map(plan(p)),q.kind==='flashing'?mint:sand);
   const [x,y]=map(plan(mean(q.p)));
   text(q.id,x,y+1,8,green,'center');
  }
  text('Деталь',15,109,9,muted);
  text('Толщина',44,109,9,muted);
  text('Вершины по контуру · X / Z, мм',75,109,9,muted);
  for(const [i,q] of parts.entries()){
   const y=117+i*7;
   text(q.id,15,y,9,green);
   text(mm(q.thickness),44,y,9);
   q.p.forEach(([x,,z],j)=>text(mm(x)+' / '+mm(z),75+30*j,y,8));
  }
  text('Вид сверху. ПВ — наружные пластины, ДП — доборы пола. Верх деталей на отметке 0 мм.',15,177,9,muted);
  text('Материал и крепление требуют проверки до изготовления.',15,183,9,muted);
 }
 table(api,'Стартовый брус · наружная кромка','ОСНОВАНИЕ  /  ММ',['Марка','Длина','Начало X / Z','Конец X / Z','Сечение'],[14,55,95,170,243],
  starters.map(q=>[q.id,mm(q.length),[q.a[0],q.a[2]].map(mm).join(' / '),[q.b[0],q.b[2]].map(mm).join(' / '),'65 × 129']),
  'Эскиз. Отступ 42 мм рассчитан по размерам HD6. Положение у порога и опирание уточнить.');
 table(api,'Координаты опор','ОСНОВАНИЕ  /  ММ',['Марка','X','Z','Верх','Низ','Высота'],[14,62,107,153,197,245],
  piles.map(q=>[q.id,...[q.x,q.z,q.top,q.bottom,q.thickness].map(mm)]),'Отметки условные. Глубину заложения и несущую способность определяют по участку.');
 table(api,'Обвязка, распорки и лаги','ОСНОВАНИЕ  /  ММ',['Марка','Длина','Начало X / Z','Конец X / Z','Сечение'],[14,55,95,170,243],
  [...beams,...braces,...joists].map(q=>[q.id,mm(q.length),[q.a[0],q.a[2]].map(mm).join(' / '),[q.b[0],q.b[2]].map(mm).join(' / '),[q.width,q.thickness].map(mm).join(' × ')]),
  'Размеры по осям элементов. Узлы опирания и торцевые запилы требуют проверки.');
 const bySector=new Map();
 for(const q of boards){
  if(!bySector.has(q.sector))bySector.set(q.sector,[]);
  bySector.get(q.sector).push(q);
 }
 api.guide?.section('Настил и профили досок');
 table(api,'Маркировка секторов настила','ЧЕРНОВОЙ ПОЛ',
  ['Сектор','Тип','Шт.','Доски от края к центру','Площадь, м²','Толщина, мм'],[14,51,86,120,207,250],
  [...bySector].map(([id,list])=>[id,list[0].type,list.length,list[0].id+' … '+list.at(-1).id,fmt(list.reduce((s,q)=>s+area(q.p),0),3),mm(list[0].thickness)]),
  'Ряды пронумерованы от вершины сектора к широкой кромке. На плане показаны номера секторов.');
 const groups=new Map();
 for(const q of boards){
  const sides=pairs(q.p).map(([a,b])=>mm(dist(a,b)));
  const angles=q.p.map((p,i,ps)=>{const a=unit(sub(ps[(i+ps.length-1)%ps.length],p)),b=unit(sub(ps[(i+1)%ps.length],p));
   return fmt(Math.atan2(mag(cross(a,b)),dot(a,b))*180/Math.PI)});
  const key=[q.type,q.row,...sides,...angles,q.thickness].join('|');
  if(!groups.has(key))groups.set(key,{q,sides,angles,count:0});
  groups.get(key).count++;
 }
 table(api,'Профили досок по рядам','ЧЕРНОВОЙ ПОЛ  /  ММ',['Тип · образец','Ряд','Шт.','Стороны по порядку, мм','Углы по порядку, °','Толщина'],[14,51,67,84,172,259],
  [...groups.values()].map(({q,sides,angles,count})=>[q.type+' · '+q.id,q.row,count,sides.join(' / '),angles.join(' / '),mm(q.thickness)]),
  'Всего '+boards.length+' шт.  ·  '+fmt(boards.reduce((s,q)=>s+area(q.p)*q.thickness,0),3)+' м³. Размеры без припусков на рез.');
 if(!layers.length)return;
 const levels=new Map();
 for(const p of layers){
  const key=[p.name,p.top,p.bottom].join('|');
  if(!levels.has(key))levels.set(key,{...p,area:0});
  levels.get(key).area+=area(p.p);
 }
 const stack=[...levels.values()].sort((a,b)=>b.top-a.top);
 for(let start=0;start<stack.length;start+=6){
  head('Слои внутреннего пола','СБОРКА  /  СВЕРХУ ВНИЗ');
  const group=stack.slice(start,start+6),step=127/group.length;
  const project=([x,,z])=>[x-z,-(x+z)*.27];
  const points=layers.flatMap(q=>q.p.map(project));
  group.forEach((q,i)=>{
   const y=44+step*i,to=fit(points,[16,y,113,step-4]);
   for(const p of layers)if(p.name===q.name&&p.top===q.top&&p.bottom===q.bottom)outline(p.p,v=>to(project(v)),[mint,sand,paper][i%3]);
   text(q.name+' · '+mm(q.thickness)+' мм',144,y+5,11);
   text('Верх '+mm(q.top)+' мм   /   '+fmt(q.area,2)+' м²   /   '+fmt(q.area*q.thickness,3)+' м³',144,y+13,9,muted);
  });
  text('Вертикальные интервалы условные. Трасса отопления и инженерные подключения не заданы.',14,181,9,muted);
 }
}
