import {railProblem} from './joint-focus.js';
// Dimensions in this sheet belong to the same instance the user can pick in 3D.
export function railSheets(m,edgeIndex,{doc,head,text,line,poly,fit,fmt,ink,muted,green,paper}){
 const study=m.rails;if(!study?.rails?.length||!study.summaries||!study.validation)return;
 const s=study.settings,v=study.validation,all=study.summaries.all;
 const num=(x,d=1)=>Number.isFinite(x)?fmt(x,d):'—';
 head('Сечение и стыки','ПРОВЕРКА РЕЕК');
 text('Исходная ширина '+num(s.width)+' мм     /     '+(s.compensate?'Заданный остаток ':'Исходная глубина ')+num(s.depth)+' мм',14,45,11);
 text('Масштаб по рёбрам '+(s.proportional?'включён':'выключен')+'     /     Компенсация скоса '+(s.compensate?'включена':'выключена'),14,53,10,muted);
 const xs=[14,48,105,159,221];
 ['Купол','Ширина × глубина, мм','Макс. скос, °','Мин. остаток, мм','Рёбер с замечаниями'].forEach((a,i)=>text(a,xs[i],66,9,muted));
 for(const [i,p] of m.parts.entries()){
  const a=study.summaries.byOwner[p.id]??{},y=76+8*i;
  const count=study.rails.filter(r=>r.owners.includes(p.id)&&(!r.solid?.valid||!r.clashes||railProblem(r))).length;
  [p.id,num(a.width)+' × '+num(a.depth),num(a.maxBevel),num(a.minRemaining),count].forEach((t,j)=>text(t,xs[j],y,10));line([14,y+2],[280,y+2])
 }
 text('Без готового тела: '+v.invalid+' из '+all.count+'    /    Пересечений готовых реек: '+v.clashes+' пар',14,147,11);
 text('С замечаниями на межкупольных рёбрах: '+v.affectedSeams+'    /    Граней торцов без контакта: '+v.noContact,14,156,10,muted);
 text('Ширина измеряется поперёк шва, глубина — по биссектрисе нормалей панелей.',14,168,10);
 text('На стыках брус можно ставить на ребро. Геометрия не определяет несущую способность.',14,178,9,muted);
 const chosen=Number.isInteger(edgeIndex)&&study.rails.find(r=>r.index===edgeIndex);
 const r=chosen||study.rails.reduce((best,next)=>(next.remaining??Infinity)<(best.remaining??Infinity)?next:best);
 head('Рейка '+(r.index+1)+(r.seam?' · стык куполов':''),'ПОПЕРЕЧНЫЙ ПРОФИЛЬ');
 text(chosen?'Выбрана в редакторе':Number.isFinite(r.remaining)?'Наименьший остаток в композиции':'Пример ребра без готового профиля',14,43,10,muted);
 if(!r.solid||!Array.isArray(r.section)||![r.width,r.depth,...r.section.flat()].every(Number.isFinite)){
  text('Профиль не определён. Доступные размеры указаны в ведомости рёбер.',14,58,11,muted);return
 }
 const w=r.width,D=r.depth,loss=Number.isFinite(r.loss)?r.loss:0,shoulder=r.fold<0?loss:-loss,hi=Math.max(0,shoulder),lo=hi-D;
 let ring=r.section.map(([x,y])=>[x*1000,y*1000]);
 const box=(r.fold===0&&ring.length===4)?ring:[[-w/2,lo],[w/2,lo],[w/2,hi],[-w/2,hi]];
 const roof=[[-w/2,shoulder],[0,0],[w/2,shoulder]],map=fit([...box,...roof,...ring],[20,59,107,65]);
 poly(box.map(map),paper);if(r.solid.valid)poly(ring.map(map),[194,214,199]);
 for(const [i,q] of box.entries())line(map(q),map(box[(i+1)%box.length]),muted,.25);
 if(r.solid.valid){for(const [i,q] of ring.entries())line(map(q),map(ring[(i+1)%ring.length]),green,.65)}
 else if(r.fold){for(let i=1;i<roof.length;i++)line(map(roof[i-1]),map(roof[i]),[170,65,41],.65)}
 if(r.bundle&&r.solid.valid){
  const seat=hi-r.bundle.width;
  line(map([0,0]),map([0,seat]),green,.4);
  line(map([-w/2,seat]),map([w/2,seat]),green,.4);
  for(const [i,p] of [[-w/4,seat/2],[w/4,seat/2],[0,(lo+seat)/2]].entries()){
   const [x,y]=map(p);
   text((r.index+1)+'.'+(i+1),x,y+1,8,ink,'center');
  }
 }
 const desc=[r.bundle?['Сечение сборки',num(w)+' × '+num(D)+' мм']:[r.edgewise?'Брус на ребро':'Сечение заготовки',num(r.edgewise?D:w)+' × '+num(r.edgewise?w:D)+' мм'],['Скос каждой стороны',num(r.bevel)+'°'],['Снято по глубине',num(r.loss)+' мм'],[r.remaining<0?'Дефицит глубины':'Остаток',num(r.remaining<0?-r.remaining:r.remaining)+' мм'],['Длина по оси',num(Math.hypot(...r.a.map((x,i)=>x-r.b[i]))*1000)+' мм'],['Габарит детали вдоль ребра',!r.solid.valid||!Number.isFinite(r.stockLength)?'—':num(r.stockLength)+' мм']];
 desc.forEach(([a,b],i)=>{const y=55+i*12;text(a,147,y,10,muted);text(b,280,y,11,ink,'right');line([147,y+3],[280,y+3])});
 text(r.bundle&&r.solid.valid?'3 заготовки '+num(r.bundle.width)+' × '+num(r.bundle.depth)+' мм. Нижняя деталь '+num(w)+' × '+num(r.bundle.depth)+' мм. Крепление и несущая способность не рассчитаны.':r.solid.limitedSection?'Запилы сошлись на верхней кромке. Потеря ширины '+num(r.solid.sectionWidthLoss)+' мм. Показано сечение до запилов.':r.solid.valid?'Поперечное сечение до обработки торцов':'Готовое тело отсутствует. Показана заготовка.',14,134,9,muted);
 for(const [i,key] of ['endAPlanes','endBPlanes'].entries()){
  const x=14+i*140; text('Торец '+(i?'B':'A')+' · поворот / наклон нормали',x,148,10);
  const planes=r.solid.valid?r.solid[key]??[]:[];
  const angles=planes.length?planes.map(q=>num(q.miter)+'° / '+num(q.tilt)+'°').join('     '):'—';
  doc.setFontSize(8.5);const lines=doc.splitTextToSize(angles,124);
  lines.slice(0,2).forEach((t,i)=>text(t+(i===1&&lines.length>2?' …':''),x,154+i*4,8.5,green))
  const end=i?r.solid.endBContact:r.solid.endAContact;
  if(Number.isFinite(end?.contactRatio))text('Контакт '+num(end.contactArea,0)+' мм² · '+num(end.contactRatio*100)+'% площади торца',x,164,9,muted)
 }
 text('Углы заданы в осях рейки относительно прямого торца. Нужны привязка станка и припуски.',14,170,9,muted);
 text('Сечение проверено только по форме. Крепёж, допустимый остаток под нагрузкой и опоры требуют расчёта.',14,179,9,muted);
}
