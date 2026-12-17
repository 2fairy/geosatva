import {reportGuide,reportMark} from './pdf-guide.js';
import {structuralSheet} from './structural-report.js';
import {drawingSpace,reportScope} from './report-scope.js';
import {standingVolume} from './volume-fit.js';
import {dist,sub,dot,cross,unit,mean,mag} from './geometry.js';
import {frameAudit} from './frame-audit.js';
import {frameMembers} from './frame-members.js';
import {boardViews,projectBoard} from './board-drawing.js';
import {edgeRows,edgeSheets,sceneCover} from './pdf-edges.js';
import {timberSheet,boardAlbum} from './timber-report.js';
import {railSheets} from './rail-report.js';
import {catalogue,projection,basis} from './sheets.js';
import {panelStockSheets} from './panel-stock.js';
import {findDesign} from './gallery.js';
import {beltDrawings} from './belt-drawings.js';
import {glazingSheet} from './glazing-sheet.js';
import {assemblyDrawings,entryPanelDrawings,moduleAxonometry} from './assembly-drawings.js';
const fmt=(x,d=1)=>Number.isFinite(x)?x.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:d}):'—';
const ink=[30,54,49],muted=[84,103,94],rule=[195,206,194],paper=[245,247,241],green=[11,98,78];
import {pdfTools} from './pdf-runtime.js';
function fit(points,[x,y,w,h]){
 const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];for(const p of points)for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k])}
 const s=Math.min(w/Math.max(hi[0]-lo[0],1e-8),h/Math.max(hi[1]-lo[1],1e-8));
 return p=>[x+w/2+(p[0]-(lo[0]+hi[0])/2)*s,y+h/2-(p[1]-(lo[1]+hi[1])/2)*s]
}
export async function makeReport(m,{edgeIndex=null,sceneImage=null,material,detailOnly=false,accessories,engineering=null,onPanelPage}={}){
 const [PDF,font]=await pdfTools(),doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 doc.addFileToVFS('Gran.ttf',font);doc.addFont('Gran.ttf','Gran','normal');doc.setFont('Gran');doc.setProperties({title:'Геосатва · Чертежи купола',subject:'Общие виды, маркировка и размеры модулей',author:'GeoSatva'});
 const cat=catalogue(m),rows=edgeRows(m),date=new Date().toLocaleDateString('ru-RU');let pages=0;
 const codes=new Map(m.faces.filter(f=>f.hd6Type).map(f=>[f.p,f.hd6Type]));
 for(const g of cat.groups){
  const marks=[...new Set(g.items.map(p=>codes.get(p.fragments[0])).filter(Boolean))];
  if(marks.length)g.hd6Type=marks.join(' / ');
 }
 const text=(s,x,y,sz=10,c=ink,align='left')=>{doc.setFontSize(sz);doc.setTextColor(...c);doc.text(String(s),x,y,{align})};
 const line=(a,b,c=rule,w=.22)=>{if(![...a,...b].every(Number.isFinite))return;doc.setLineWidth(w);doc.setDrawColor(...c);doc.line(...a,...b)};
 const poly=(ps,col)=>{if(ps.length<3||ps.some(q=>!q.every(Number.isFinite)))return;doc.setFillColor(...col);doc.lines(ps.slice(1).map((q,i)=>[q[0]-ps[i][0],q[1]-ps[i][1]]),...ps[0], [1,1],'F',true)};
 function head(title,kicker){
  if(pages++)doc.addPage();
  guide?.page(pages);
  reportMark(doc);
  text('ГЕОСАТВА   /   '+kicker,22,13,9,[101,98,31]);
  text(title,14,27,21);line([14,33],[283,33]);
 }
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
 used.push([x,y,w]);seen?.add(p);marked.add(p.group);doc.setFillColor(...paper);doc.roundedRect(x-w/2,y-2.2,w,4.4,1,1,'F');text(p.group,x,y+.9,7,green,'center');
 guide?.reference(p.group,x-w/2,y-2.2,w,4.4);
 }
 }
 const area=p=>p.slice(1,-1).reduce((a,v,i)=>a+mag(cross(sub(v,p[0]),sub(p[i+2],p[0])))/2,0);
 const api={doc,head,text,line,poly,fit,fmt,ink,muted,green,paper};
 const guide=detailOnly?null:reportGuide(api);
 api.guide=guide;
 function entrySheet(){
  const o=m.opening;if(!o)return;
  head('Входной проём и обвязка','КАРКАС  /  ММ');
  const local=p=>o.cut.local(p).slice(0,2);
  const map=fit(o.members.flatMap(q=>q.surfaces.flat().map(local)),[15,52,115,117]);
  for(const q of o.members)for(const face of q.surfaces)poly(face.map(p=>map(local(p))),green);
  text('Проём '+fmt((o.dimensions?.width??o.cut.width??2*(o.cut.half??.52))*1000,0)+' × '+fmt((o.dimensions?.height??o.cut.top)*1000,0)+' мм',14,44,12);
  if(o.dimensions?.sidelightWidth)text('Блок '+fmt(o.dimensions.assemblyWidth*1000,0)+' мм · боковое окно '+fmt(o.dimensions.sidelightWidth*1000,0)+' мм',14,174,9,green);
  if(o.panels?.canopy?.length&&o.dimensions)text('Козырёк · ширина '+fmt(o.dimensions.canopyWidth*1000)+' мм   /   вылет '+fmt(o.dimensions.projection*1000)+' мм',14,179,9,green);
  text('Подрезка реек · исходный номер / остатки, мм',140,44,11);
  let y=54;
  const put=s=>{if(y>179){head('Вход · продолжение','КАРКАС  /  ММ');y=46}text(s,140,y,9);y+=6};
  for(const q of o.changed)put('№ '+(q.index+1)+'   '+(q.parts.map(r=>'№ '+(r.index+1)+' · '+fmt(r.stockLength)).join(' / ')||'убрана'));
  if(o.takeoff){
   if(o.reference){
    if(y>115){head('Вход · стыки кассет','МОДУЛИ  /  ММ');y=46}
    const adjacent=m.faces.filter(f=>/^[ГЖ][12]$/.test(f.hd6Type))
      .map(f=>({name:f.hd6Type,p:f.p.map(local)}));
    const inserts=o.panels.grossReveals.filter(p=>/^[ДЕМ][12]$/.test(p.kind));
    const xy=p=>p.slice(0,2);
    const points=[...adjacent.flatMap(f=>f.p),...inserts.flatMap(p=>p.edges.map(e=>xy(e.a)))];
    if(points.length){
     const project=fit(points,[15,53,111,110]);
     const label=(p,name)=>text(name,...project(mean(p)),9,green,'center');
     text('Сопряжение кассет · вид снаружи',14,44,11);
     for(const {p,name} of adjacent){
      poly(p.map(project),paper);
      p.forEach((v,i)=>line(project(v),project(p[(i+1)%p.length]),muted));
      label(p,name);
     }
     for(const part of inserts){
      for(const tri of part.triangles)poly(tri.points.map(p=>project(xy(p))),[211,232,220]);
      for(const {a,b} of part.edges)line(project(xy(a)),project(xy(b)),green,.35);
      label(part.edges.map(e=>xy(e.a)),part.kind);
     }
     text('Г и Ж — соседние панели оболочки',14,174,9,muted);
     text('Д, Е и М — кассеты входа до подрезки',14,179,9,green);
    }
   }
   const t=o.takeoff;
   put('Каркас входа · '+t.frameCount+' дет. · '+fmt(t.frameVolume,4)+' м³');
   put('Наружные панели входа · '+fmt(t.skinArea,3)+' м²');
   if(o.reference){
    put('Отделка каркаса отдельно · '+fmt(t.finishArea,3)+' м²');
    put('Внутренние листы · '+fmt(t.sheetArea,3)+' м²');
    put('Торцы и примыкания · '+fmt(t.liningArea-t.sheetArea,3)+' м²');
   }
   put((o.reference?'Обшивка и торцы':'Торцы проёма')+' · '+fmt(t.liningArea,3)+' м²');
   for(const p of o.lining.parts)put((p.mark??'Изнутри')+' · '+p.kind+' · '+fmt(p.area,4)+' м²');
  }
  put('Элементы входа · длина × ширина × глубина, мм');
  for(const [i,q] of o.members.entries())put('В'+(i+1)+' · '+q.name+'   '+(q.length?[q.length,q.width,q.height].map(x=>fmt(x*1000)).join(' × '):fmt(q.volume,5)+' м³'));
  if(o.fillings?.length){
   put('Заполнение · габариты в плоскости двери, мм');
   for(const q of o.fillings){
    const pts=q.surfaces.flat().map(o.cut.local);
    const size=[0,1,2].map(k=>{const values=pts.map(p=>p[k]);return fmt(1000*(Math.max(...values)-Math.min(...values)))});
    put(q.name+' · '+({wood:'дерево',glass:'стекло',steel:'сталь'}[q.material]??q.material)+'   '+size.join(' × '));
   }
  }
  put('Объём по деталям. Крепления и жёсткость не проверены.');
 }

 const audit=frameAudit(m);
 const warn=[177,55,34];
 const byIndex=new Map(audit.rows.map(row=>[row.index,row]));
 const mark=i=>byIndex.get(i)?.mark??'—';
 function auditSheets(){
  const show=audit.rows.filter(r=>r.issues.length||r.index<0);
  let y=0;
  function header(){
   head('Проверка тел каркаса','СБОРКА  /  КОНТАКТЫ');
   text('Элементов '+audit.rows.length+'   /   с замечаниями '+audit.bad+'   /   без корректного тела '+audit.rows.filter(r=>!r.valid).length,14,43,11);
   text('Марка',14,54,9,muted);text('Элемент',39,54,9,muted);text('Замечания и контакты',121,54,9,muted);
   audit.limits.forEach((s,i)=>text(s,14,177+i*6,8,muted));
   y=62;
  }
  header();
  if(!show.length)text('В пределах геометрической проверки замечаний нет.',14,y,10,green);
  for(const row of show){
   doc.setFontSize(9);
   const detail=row.issues.length?row.issues.join(' · '):'Контакт по площади · '+[...(row.grounded?['пол']:[]),...row.contacts.map(mark)].join(', ');
   const msg=doc.splitTextToSize(detail,158),name=doc.splitTextToSize(row.name,77);
   const count=Math.max(msg.length,name.length);
   for(let i=0;i<count;i++){
    if(y>167)header();
    if(!i||y===62)text(row.mark,14,y,9,green);
    if(name[i])text(name[i],39,y,9);
    if(msg[i])text(msg[i],121,y,9,row.issues.length?warn:ink);
    y+=5;
   }
   line([14,y-2.6],[283,y-2.6]);y+=2;
  }
 }
 function memberDetail(rail){
  const row=byIndex.get(edgeIndex);
  if(!row||!rail)throw Error('Выбранная деталь отсутствует в текущей сборке');
  head(row.mark+' · '+row.name,'ДЕТАЛЬ КАРКАСА  /  ММ');
  if(row.valid){
   const [board]=boardViews(rail);
   const draw=(yaw,pitch,rect)=>{
    const view=projectBoard(board,yaw,pitch),map=fit(board.faces.flatMap(f=>f.p.map(view.to)),rect);
    for(const f of view.faces)poly(f.q.map(map),f.marked?[211,231,222]:paper);
    for(const [a,b] of view.lines)line(map(a),map(b),ink,.28);
    if(view.edge)line(...view.edge.map(map),green,.65);
   };
   draw(-.43,.57,[18,48,146,69]);draw(0,0,[18,129,146,35]);
   text('Габариты вдоль осей детали, мм',174,48,10,muted);
   text([board.length,...board.dimensions].map(x=>fmt(x)).join(' × '),174,58,13);
   if(rail.original!=null)text('Остаток рейки № '+(rail.original+1),174,68,10);
   text('Аксонометрия и ортогональный вид',18,171,9,muted);
  }
  doc.setFontSize(9);
  const caption=[...row.issues,...(row.contacts.length?['Контакты · '+row.contacts.map(mark).join(', ')]:[]),...(row.grounded?['Примыкает к полу']:[])];
  let y=80;
  for(const msg of caption)for(const part of doc.splitTextToSize(msg,105)){
   if(y>168){head(row.mark+' · проверка','ДЕТАЛЬ КАРКАСА');y=46}
   text(part,174,y,9,row.issues.includes(msg)?warn:ink);y+=5.5;
  }
  audit.limits.forEach((s,i)=>text(s,14,178+i*6,8,muted));
 }
 if(detailOnly){
  const selected=frameMembers(m).get(edgeIndex);
  if(edgeIndex<0||selected?.original!=null)memberDetail(selected);
  else{
   entrySheet();timberSheet(m,edgeIndex,material,api);
   if(!m.opening)railSheets(m,edgeIndex,api);
  }
 }else{
 const code=/^[htz]d[5-8]$/.test(m.design)?m.design.toUpperCase():m.design==='twins'&&m.parts.every(p=>p.local?.meshInfo?.template==='HD6')?'HD6 Duo':m.design==='gallery11'?'HD6 L':null;
 guide.section('Общий вид и размеры');
 head((m.hd6?'HD6 · ':code?code+' · ':m.hd6Scale?(findDesign(m.design)?.[1]??'Дом')+' · серия HD6 · ':'Купольная композиция · ')+(m.system??'hexa').toUpperCase(),'ОБЩИЙ ВИД');
 const captured=sceneCover(rows,sceneImage,api);
 text(captured?'Вид из редактора':rows.length?'Каркас · аксонометрия':'В текущей модели нет рёбер',15,166,9,muted);
 text('Элементов каркаса '+audit.rows.length+'   /   С замечаниями по телам '+audit.bad+'   /   Без тела '+audit.rows.filter(r=>!r.valid).length,15,173,10,audit.bad?[177,55,34]:ink);
 if(m.strictPanels){
  const q=m.strictPanels;
  if(!q.complete)text('Оболочка не замкнута. Открытых рёбер '+fmt(q.openEdges,0)+' · снято '+fmt(q.missingArea,2)+' м². Объём и сток не определены.',15,179,9,[177,55,34]);
  if(q.unified?.length)text('Общая раскладка меняет наружную форму соединённых куполов.',15,185,9,muted);
 }
 const dimensions=d=>[d?.w,d?.l,d?.h].every(Number.isFinite)?[d.w,d.l,d.h].map(x=>fmt(x,3)).join(' × ')+' м':'—';
 const space=drawingSpace(m);
 const glazed=cat.items.filter(p=>p.glass).length;
 const stats=[['Купола',m.parts.length],['Модули оболочки',cat.items.length+' шт.'+(glazed?' · со стеклом '+glazed:'')],['Типы контуров',cat.groups.length],['Габариты по контуру · Ш × Д × В',dimensions(m.dim)],['Габариты древесины · Ш × Д × В',dimensions(m.stockDimensions)],['Основание на земле',Number.isFinite(m.footprint)?fmt(m.footprint,2)+' м²':'Не замкнуто'],['Площадь оболочки',fmt(m.area,2)+' м²'],[space?.beforeOpening?'Полезный / общий объём до выреза':'Полезный / общий объём',space?fmt(space.volume,1)+' / '+fmt(space.total,1)+' м³':'Не определён'],['Сумма длин рёбер',fmt(m.length,2)+' м']];
 stats.forEach(([k,v],i)=>{const y=43+i*15.6;text(k,200,y,8,muted);doc.setFontSize(13);text(v,200,y+7,Math.min(13,13*81/doc.getTextWidth(String(v))));line([200,y+10],[282,y+10])});
 head('Содержание','АЛЬБОМ ЧЕРТЕЖЕЙ');
 guide.section('Исходные данные и ограничения');
 reportScope(m,material,api,engineering);
 guide.section('Предварительный расчёт оболочки');
 structuralSheet(engineering,api);
 guide.section('Сборка, фасады и сечения');
 assemblyDrawings(m,api,accessories,cat);
 guide.section('Проверка элементов каркаса');
 auditSheets();
 guide.section('Нижний пояс и стены');
 beltDrawings(m,cat,api);
 guide.section('Остекление оболочки');
 glazingSheet(m,cat,api);
 guide.section('Кассеты и фасадные листы');
 panelStockSheets(m,cat,api);
 guide.section('Входной проём и панели');
 entrySheet();
 if(m.opening)entryPanelDrawings(m.opening,api);
 guide.section('Объём и масса древесины');
 timberSheet(m,edgeIndex,material,api);
 guide.section('Ведомость рёбер');
 edgeSheets(rows,edgeIndex,api);
 guide.section('Купола, проходы и стыки');
 head('Состав куполов','БЛОКИ');const xs=[14,35,102,142,177,208,248];
 const merged=m.joints.find(j=>j.mergedShell)?.mergedShell;
 const kinds=m.system==='tria'?[['triangle','Треугольники'],['cut','Подрезки']]:
  m.system==='zome'?[['diamond','Ромбы'],['triangle','Треугольники'],['cut','Подрезки']]:
  [['hex','6 углов'],['pent','5 углов'],['half','Половины']];
 ['Купол',(merged||m.strictPanels?.unified?.length)?'Заданный габарит, м':'Габарит в сборке, м',...kinds.map(([,label])=>label),'Сближ., м','Сдвиг, м'].forEach((t,i)=>text(t,xs[i],50,10,muted));
 m.parts.forEach((p,j)=>{const y=61+j*11,d=p.assembledDimensions||p;
  [p.id,[d.w,d.l,d.h].map(v=>fmt(v,2)).join(' × '),...kinds.map(([kind])=>p.template[kind]??0),
   p.link?fmt(p.link.depth,2):p.joint==='joined'?fmt(p.jointDepth?.applied??0,2):'—',
   p.link?fmt(p.link.offset,2):p.joint==='joined'?fmt(p.jointOffset?.applied??0,2):'—'].forEach((v,i)=>text(v,xs[i],y,10));line([14,y+3],[280,y+3])});
 if(m.parts.length===1&&m.strictPanels?.complete){
  if(m.lappedSkin){
   text('ZOME · Стекло и облицовка уложены внахлёст. На вершине предусмотрены колпак и накладки на швы.',14,137,9,muted);
   text('Размеры ячеек даны по каркасу. Раскрой покрытия, герметизацию и отвод воды нужно проверить отдельно.',14,144,9,muted);
  }
  const space=standingVolume((m.source??m).faces);
  text('Зона с высотой от 2,20 м по оболочке · '+fmt(space.area,2)+' м² · '+fmt(space.volume,2)+' м³. Без вычета каркаса и отделки.',14,151,9,muted);
 }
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
  if(m.lowerBelt?.status==='raised')text((m.firstFloor?'Автоподъём стен первого этажа с ':'Автоподъём юбки с ')+fmt(m.lowerBelt.minimum*1000)+' до '+fmt(m.lowerBelt.actual*1000)+' мм. Просвет проверен после перестроения.',14,171,10,green);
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
 if(!m.opening)railSheets(m,edgeIndex,api);
 guide.section('План и маркировка модулей');
 head('План и вид с торца','ГАБАРИТЫ');
 for(const [i,[dir,title,dim]] of [[[0,1,0],'План сверху',m.dim.l],[[0,0,1],'Вид с торца',m.dim.h]].entries()){
 const x=14+i*140;text(title,x,45,13);view(m,dir,[x+7,53,112,107]);text('Ширина по контуру '+fmt(m.dim.w*1000)+' мм',x,172,10);text((i?'Высота ':'Длина ')+fmt(dim*1000)+' мм',x,179,10,muted)}
 if(m.stockDimensions)text('Древесина · Ш × Д × В    '+dimensions(m.stockDimensions)+'    /    Только построенные тела реек и стоек.',14,185,9,muted);
 for(const part of m.parts){
 const labels=cat.items.filter(p=>p.owner===part.id),model={faces:m.faces.filter(f=>f.id===part.id),edges:m.edges.filter(e=>e.owners.includes(part.id))};if(!labels.length)continue;
 const seen=new Set(),caption=()=>text('Нажмите на марку М, чтобы открыть контур модуля. Показаны участки, оставшиеся после соединения куполов.',14,182,9,muted);
 const pair=(dirs,names,todo)=>{head('Купол '+part.id+' · расположение модулей','МАРКИРОВКА');
 dirs.forEach((dir,i)=>{const x=i?155:17;view(model,dir,[x,45,124,111],todo,seen);text(names[i],x,168,10)});caption()};
 pair([[.83,.65,1],[-.83,.65,-1]],['Вид спереди','С противоположной стороны'],labels);
 // Mark panels missed in the first two views on a supplementary pair of views.
 for(const [dirs,names] of [[[[1,.3,0],[-1,.3,0]],['Справа','Слева']],[[[0,.25,1],[0,.25,-1]],['Со стороны торца','С обратного торца']],[[[0,1,0],[0,-1,0]],['Сверху','Снизу']]]){
 const todo=labels.filter(p=>!seen.has(p));if(!todo.length)break;
 if(dirs.some(d=>todo.some(p=>dot(p.n,unit(d))>.16)))pair(dirs,names,todo)
 }
 }
 guide.section('Контуры модулей');
 for(const g of cat.groups){const p=g.sample,project=basis(p.n),map=fit(p.fragments.flatMap(f=>f.map(project)),[24,55,142,107]);
 const owners=[...new Set(g.items.map(p=>p.owner))].join(', ');
 for(let start=0;start<Math.max(1,p.edges.length);start+=16){
 head(({wall:'Панель первого этажа',skirt:'Кассета юбки',triangle:'Треугольник',diamond:'Ромбовидная панель',hex:'Шестиугольник',pent:'Пятиугольник',half:'Половина модуля',cut:'Подрезанный модуль',transition:({hex:'Шестиугольная панель перехода',pent:'Пятиугольная панель перехода'}[p.family]??'Панель перехода')}[p.kind]??'Модуль')+' '+g.label+(g.hd6Type?' · '+g.hd6Type:''),p.glass?'КОНТУР МОДУЛЯ  /  ОСТЕКЛЕНИЕ':'КОНТУР МОДУЛЯ');text('Повторов в композиции: '+g.items.length+'     /     Купола: '+owners,14,45,10,muted);
 if(start===0){
  guide.panel(g.label);
  onPanelPage?.(g.label,doc.getCurrentPageInfo().pageNumber);
 }
 for(const f of p.fragments)poly(f.map(q=>map(project(q))),p.glass?[202,231,236]:paper);
 for(const [i,e] of p.edges.entries()){const a=map(project(e.a)),b=map(project(e.b));line(a,b,green,.55);
 const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;doc.setFillColor(255,255,255);doc.circle(x,y,2.4,'F');text(i+1,x,y+.9,7,green,'center')}
 const hasAxon=p.edges.length<=10;
 if(hasAxon)moduleAxonometry(p,api,[197,51,75,37]);
 const header=hasAxon?92:53;
 text('Сторона',192,header,9,muted);text('Длина, мм',244,header,9,muted,'right');text('Угол, °',277,header,9,muted,'right');
 p.edges.slice(start,start+16).forEach((e,i)=>{const y=header+9+i*7.2;line([192,y+2],[277,y+2]);text(start+i+1,192,y,10);text(fmt(dist(e.a,e.b)*1000),244,y,10,ink,'right');text(e.angle==null?'—':fmt(e.angle),277,y,10,ink,'right')});
 text('Слева вид по нормали. Угол измерен между указанной стороной и предыдущей.',14,181,9,muted)
 }}
 guide.section('Детали каркаса');
 if(m.rails?.rails?.length)boardAlbum(m,material,api);
 guide.complete(pages);
 }
 for(let i=1;i<=pages;i++){doc.setPage(i);line([14,189],[283,189]);text(engineering?'Геометрия и сценарий нагрузки · предварительно, не рабочий проект':'Геометрическая схема · без припусков, крепежа и расчёта нагрузок',14,196,8,muted);text(date+'    /    '+i+' из '+pages,283,196,8,green,'right')}
 return doc.output('blob')
}
