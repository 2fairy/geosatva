import {dist,sub,dot,cross,unit,mean,mag} from './geometry.js';
import {edgeRows,edgeSheets,sceneCover} from './pdf-edges.js';
import {timberSheet,boardAlbum} from './timber-report.js';
import {railSheets} from './rail-report.js';
import {catalogue,projection,basis} from './sheets.js';
const fmt=(x,d=1)=>Number.isFinite(x)?x.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:d}):'—';
const ink=[30,54,49],muted=[84,103,94],rule=[195,206,194],paper=[245,247,241],green=[11,98,78];
let tools;
async function load(){
 if(!tools)tools=(async()=>{
 if(!window.jspdf){await new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL('../node_modules/jspdf/dist/jspdf.umd.min.js',import.meta.url);s.onload=ok;s.onerror=no;document.head.append(s)})}
 const r=await fetch(new URL('../assets/DejaVuSans.ttf',import.meta.url));if(!r.ok)throw Error('Шрифт не загрузился');
 const b=new Uint8Array(await r.arrayBuffer());let str='';for(let i=0;i<b.length;i+=16000)str+=String.fromCharCode(...b.subarray(i,i+16000));
 return [window.jspdf.jsPDF,btoa(str)]
 })().catch(e=>{tools=null;throw e});return tools
}
function fit(points,[x,y,w,h]){
 const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];for(const p of points)for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k])}
 const s=Math.min(w/Math.max(hi[0]-lo[0],1e-8),h/Math.max(hi[1]-lo[1],1e-8));
 return p=>[x+w/2+(p[0]-(lo[0]+hi[0])/2)*s,y+h/2-(p[1]-(lo[1]+hi[1])/2)*s]
}
export async function makeReport(m,{edgeIndex=null,sceneImage=null,material,detailOnly=false}={}){
 const [PDF,font]=await load(),doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 doc.addFileToVFS('Gran.ttf',font);doc.addFont('Gran.ttf','Gran','normal');doc.setFont('Gran');doc.setProperties({title:'Грань. Геометрия купольной композиции',subject:'Общие виды, маркировка и размеры модулей',author:'Грань'});
 const cat=catalogue(m),rows=edgeRows(m),date=new Date().toLocaleDateString('ru-RU');let pages=0;
 const text=(s,x,y,sz=10,c=ink,align='left')=>{doc.setFontSize(sz);doc.setTextColor(...c);doc.text(String(s),x,y,{align})};
 const line=(a,b,c=rule,w=.22)=>{if(![...a,...b].every(Number.isFinite))return;doc.setLineWidth(w);doc.setDrawColor(...c);doc.line(...a,...b)};
 const poly=(ps,col)=>{if(ps.length<3||ps.some(q=>!q.every(Number.isFinite)))return;doc.setFillColor(...col);doc.lines(ps.slice(1).map((q,i)=>[q[0]-ps[i][0],q[1]-ps[i][1]]),...ps[0], [1,1],'F',true)};
 function head(title,kicker){if(pages++)doc.addPage();text('ГРАНЬ   /   '+kicker,14,13,9,green);text(title,14,27,21);line([14,33],[283,33])}
 function view(model,dir,rect,labels=[],seen){
 if(!model.faces.length)return;
 const v=projection(model,dir),map=fit(model.faces.flatMap(f=>f.p.map(v.to)),rect);
 for(const f of v.faces){const k=Math.max(0,dot(f.n,unit([-.4,1,.65])));poly(f.q.map(map),[202+Math.round(k*32),216+Math.round(k*22),202+Math.round(k*26)])}
 for(const [a,b] of v.lines)line(map(a),map(b),ink,.43);
 const marked=new Set(),used=[],dense=labels.length>350;
 for(const p of labels){if(dot(p.n,unit(dir))<.16)continue;
 const polys=[...p.fragments].sort((a,b)=>area(b)-area(a));
 const pt=polys.map(mean).find(v.visible);if(!pt)continue;if(dense&&marked.has(p.group)){seen?.add(p);continue}
 const [x,y]=map(v.to(pt));doc.setFontSize(7);const w=Math.max(8.2,doc.getTextWidth(p.group)+1.5);
 if(used.some(([a,b,c])=>Math.abs(x-a)<(w+c)/2+.4&&Math.abs(y-b)<4.7))continue;
 used.push([x,y,w]);seen?.add(p);marked.add(p.group);doc.setFillColor(...paper);doc.roundedRect(x-w/2,y-2.2,w,4.4,1,1,'F');text(p.group,x,y+.9,7,green,'center')}
 }
 const area=p=>p.slice(1,-1).reduce((a,v,i)=>a+mag(cross(sub(v,p[0]),sub(p[i+2],p[0])))/2,0);
 const api={doc,head,text,line,poly,fit,fmt,ink,muted,green,paper};
 if(detailOnly){
  timberSheet(m,edgeIndex,material,api);
  railSheets(m,edgeIndex,api);
 }else{
 head('Купольная композиция','ОБЩИЙ ВИД');
 const captured=sceneCover(rows,sceneImage,api),bad=rows.filter(r=>r.bad).length;
 text(captured?'Вид из редактора':rows.length?'Каркас · аксонометрия':'В текущей модели нет рёбер',15,166,9,muted);
 text('Рёбер '+rows.length+'   /   С замечаниями '+bad+'   /   Без готовой детали '+rows.filter(r=>r.stock==null).length,15,173,10,bad?[177,55,34]:ink);
 if(m.strictPanels){
  const q=m.strictPanels;
  if(!q.complete)text('Оболочка не замкнута. Открытых рёбер '+fmt(q.openEdges,0)+' · снято '+fmt(q.missingArea,2)+' м². Объём и сток не определены.',15,179,9,[177,55,34]);
  if(q.unified?.length)text('Общая раскладка меняет наружную форму соединённых куполов.',15,185,9,muted);
 }
 const dimensions=d=>[d?.w,d?.l,d?.h].every(Number.isFinite)?[d.w,d.l,d.h].map(x=>fmt(x,3)).join(' × ')+' м':'—';
 const stats=[['Купола',m.parts.length],['Модули оболочки',cat.items.length+' шт.'],['Типы контуров',cat.groups.length],['Габариты по контуру · Ш × Д × В',dimensions(m.dim)],['Габариты древесины · Ш × Д × В',dimensions(m.stockDimensions)],['Основание на земле',Number.isFinite(m.footprint)?fmt(m.footprint,2)+' м²':'Не замкнуто'],['Площадь блоков',fmt(m.area,2)+' м²'],['Объём огибающей',Number.isFinite(m.volume)?fmt(m.volume,2)+' м³':'Не замкнут'],['Сумма длин рёбер',fmt(m.length,2)+' м']];
 stats.forEach(([k,v],i)=>{const y=43+i*15.6;text(k,200,y,8,muted);doc.setFontSize(13);text(v,200,y+7,Math.min(13,13*81/doc.getTextWidth(String(v))));line([200,y+10],[282,y+10])});
 timberSheet(m,edgeIndex,material,api);
 edgeSheets(rows,edgeIndex,api);
 head('Состав куполов','БЛОКИ');const xs=[14,35,102,142,177,208,248];
 const merged=m.joints.find(j=>j.mergedShell)?.mergedShell;
 ['Купол',(merged||m.strictPanels?.unified?.length)?'Заданный габарит, м':'Габарит в сборке, м','6 углов','5 углов','Половины','Сближ., м','Сдвиг, м'].forEach((t,i)=>text(t,xs[i],50,10,muted));
 m.parts.forEach((p,j)=>{const y=61+j*11,d=p.assembledDimensions||p;
  [p.id,[d.w,d.l,d.h].map(v=>fmt(v,2)).join(' × '),p.template.hex,p.template.pent,p.template.half,
   p.link?fmt(p.link.depth,2):p.joint==='joined'?fmt(p.jointDepth?.applied??0,2):'—',
   p.link?fmt(p.link.offset,2):p.joint==='joined'?fmt(p.jointOffset?.applied??0,2):'—'].forEach((v,i)=>text(v,xs[i],y,10));line([14,y+3],[280,y+3])});
 if(Number.isFinite(merged?.shape?.maxRay))text('Единая сетка по наружным габаритам. Максимальное измеренное по лучам отклонение от исходной оболочки '+fmt(merged.shape.maxRay*1000,0)+' мм.',14,151,9,muted);
 if(m.drainage){
  const {flatFaces,basins}=m.drainage.counts;
  text('Сток по плоскостям · горизонтальных граней '+flatFaces+'  /  низин без выхода '+basins+'. Покрытие и водоотвод не рассчитаны.',14,158,9,muted);
 }
 const separate=m.parts.filter(p=>['mismatch','blocked','top-preview'].includes(p.joint));
 if(m.freePlacement&&!m.strictPanels)text('Подрезанных модулей '+cat.items.filter(p=>p.kind==='cut').length+'     /     Панелей переходов и верхнего основания '+cat.items.filter(p=>p.kind==='transition').length,14,163,9,muted);
 if(m.transitions){const t=m.transitions.total;if(t.hex+t.pent+t.other)text('Контуры перехода · 6 углов '+t.hex+'   /   5 углов '+t.pent+'   /   другие '+t.other,14,168,9,muted)}
 const incomplete=m.joints.filter(j=>j.incomplete||j.kind==='open').map(j=>j.b+'–'+j.a);
 if(incomplete.length)text('Не замкнуты стыки '+incomplete.join(', '),14,173,9,[177,55,34]);
 text((m.freePlacement?'Связей в схеме: ':'Совмещено контуров: ')+m.joints.length+(separate.length?'     /     Без стыка с родителем: '+separate.map(p=>p.id).join(', '):''),14,177,9,muted);
 text('Размеры относятся к модели. Соединения между куполами требуют отдельного проекта.',14,182,9,muted);
 const routes=m.joints.filter(j=>j.passageClearance);
 if(routes.length){
  head('Просвет в прямом стыке','ПРОХОДЫ');
  text('Полоса '+Math.round(routes[0].passageClearance.width*100)+' см между помещениями. Требуемая высота до оболочки, реек и стоек 220 см.',14,45,10,muted);
  text(routes.every(j=>j.passageClearance.floorAllowance===.1)?'Заложено 10 см на чистый пол. Облицовка потолка не учтена.':'Ширина 80 см принята для эскиза. Отделка и чистый пол не учтены.',14,52,9,muted);
  for(const [i,j] of routes.entries()){
   const c=j.passageClearance,y=66+i*13;text('Купола '+j.b+' и '+j.a,14,y,11);
   text(Number.isFinite(c.height)&&c.height>0?'Просвет '+Math.floor((c.height+1e-8)*100)+' см'+(c.ok?'':' · ниже 220 см'):'Проход по полосе не подтверждён',100,y,11);line([14,y+3],[280,y+3])
  }
 }
 if(m.postStudy){
  const {type,posts,reason}=m.postStudy,tower=type==='tower';
  const project=p=>[p[0],p[2]],plan=fit(m.faces.flatMap(f=>f.p.map(project)),[18,58,118,110]);
  for(let start=0;start<Math.max(1,posts.length);start+=5){
   head(tower?'Стойки под кольцом башни':'Деревянные стойки','ЭСКИЗ РАСПОЛОЖЕНИЯ');
   text(tower?'От пола нижнего купола до нижней грани рейки. Несущая способность, сечение и крепления требуют отдельного расчёта.':
    'Места опирания вблизи четвертей плана. Необходимость, сечение и крепления требуют отдельного расчёта.',14,45,10,muted);
   if(!posts.length){text(tower?reason:'Четыре подходящих места опирания не найдены.',14,65,11);continue}
   for(const e of m.edges)line(plan(project(e.a)),plan(project(e.b)),rule,.24);
   for(let i=start;i<Math.min(start+5,posts.length);i++){
    const p=posts[i],row=66+(i-start)*21;
    const [x,y]=plan(project(p.base));doc.setFillColor(...green);doc.circle(x,y,1.8,'F');text(i+1,x+3,y,9,green);
    text('Стойка '+(i+1)+'   /   '+fmt(p.width)+' × '+fmt(p.depth)+' мм',151,row,11);
    text('Высота по оси '+fmt(p.height*1000,0)+' мм · рейка '+(p.railIndex+1)+
     (tower?' · контакт '+fmt(p.contactArea,0)+' мм²':''),151,row+7,9,muted)
   }
   text('Стойки показаны отдельно от ведомости реек оболочки.',14,180,9,muted);
  }
 }
 railSheets(m,edgeIndex,api);
 head('План и вид с торца','ГАБАРИТЫ');
 for(const [i,[dir,title,dim]] of [[[0,1,0],'План сверху',m.dim.l],[[0,0,1],'Вид с торца',m.dim.h]].entries()){
 const x=14+i*140;text(title,x,45,13);view(m,dir,[x+7,53,112,107]);text('Ширина по контуру '+fmt(m.dim.w*1000)+' мм',x,172,10);text((i?'Высота ':'Длина ')+fmt(dim*1000)+' мм',x,179,10,muted)}
 if(m.stockDimensions)text('Древесина · Ш × Д × В    '+dimensions(m.stockDimensions)+'    /    Только построенные тела реек и стоек.',14,185,9,muted);
 for(const part of m.parts){
 const labels=cat.items.filter(p=>p.owner===part.id),model={faces:m.faces.filter(f=>f.id===part.id),edges:m.edges.filter(e=>e.owners.includes(part.id))};if(!labels.length)continue;
 const seen=new Set(),caption=()=>text('Метка М указывает лист с контуром модуля. Показаны участки, оставшиеся после соединения куполов.',14,182,9,muted);
 const pair=(dirs,names,todo)=>{head('Купол '+part.id+' · расположение модулей','МАРКИРОВКА');
 dirs.forEach((dir,i)=>{const x=i?155:17;view(model,dir,[x,45,124,111],todo,seen);text(names[i],x,168,10)});caption()};
 pair([[.83,.65,1],[-.83,.65,-1]],['Вид спереди','С противоположной стороны'],labels);
 // Mark panels missed in the first two views on a supplementary pair of views.
 for(const [dirs,names] of [[[[1,.3,0],[-1,.3,0]],['Справа','Слева']],[[[0,.25,1],[0,.25,-1]],['Со стороны торца','С обратного торца']],[[[0,1,0],[0,-1,0]],['Сверху','Снизу']]]){
 const todo=labels.filter(p=>!seen.has(p));if(!todo.length)break;
 if(dirs.some(d=>todo.some(p=>dot(p.n,unit(d))>.16)))pair(dirs,names,todo)
 }
 }
 for(const g of cat.groups){const p=g.sample,project=basis(p.n),map=fit(p.fragments.flatMap(f=>f.map(project)),[24,55,142,107]);
 const owners=[...new Set(g.items.map(p=>p.owner))].join(', ');
 for(let start=0;start<Math.max(1,p.edges.length);start+=16){
 head(({hex:'Шестиугольник',pent:'Пятиугольник',half:'Половина модуля',cut:'Подрезанный модуль',transition:({hex:'Шестиугольная панель перехода',pent:'Пятиугольная панель перехода'}[p.family]??'Панель перехода')}[p.kind])+' '+g.label,'КОНТУР МОДУЛЯ');text('Повторов в композиции: '+g.items.length+'     /     Купола: '+owners,14,45,10,muted);
 for(const f of p.fragments)poly(f.map(q=>map(project(q))),paper);
 for(const [i,e] of p.edges.entries()){const a=map(project(e.a)),b=map(project(e.b));line(a,b,green,.55);
 const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;doc.setFillColor(255,255,255);doc.circle(x,y,2.4,'F');text(i+1,x,y+.9,7,green,'center')}
 text('Сторона',192,53,9,muted);text('Длина, мм',244,53,9,muted,'right');text('Угол, °',277,53,9,muted,'right');
 p.edges.slice(start,start+16).forEach((e,i)=>{const y=62+i*7.2;line([192,y+2],[277,y+2]);text(start+i+1,192,y,10);text(fmt(dist(e.a,e.b)*1000),244,y,10,ink,'right');text(e.angle==null?'—':fmt(e.angle),277,y,10,ink,'right')});
 text('Вид по нормали к модулю. Угол измерен внутри контура между указанной стороной и предыдущей.',14,181,9,muted)
 }}
 if(m.rails?.rails?.length)boardAlbum(m,material,api);
 }
 for(let i=1;i<=pages;i++){doc.setPage(i);line([14,189],[283,189]);text('Геометрическая схема · без припусков, крепежа и расчёта нагрузок',14,196,8,muted);text(date+'    /    '+i+' из '+pages,283,196,8,green,'right')}
 return doc.output('blob')
}
