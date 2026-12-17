import {podiumStock} from './space-podium-layout.js';
import {deckPieces} from './space-flue.js';
import {area,cutBox} from './space-contours.js';

const labels={
 cutLid:['Крышка со скосом','Clipped lid'],cutBottom:['Дно со скосом','Clipped bottom'],
 shortSide:['Короткая боковина','Short side'],shortEnd:['Короткий торец','Short end'],corner:['Скос','Angled return'],
 lid:['Крышка кассеты','Bay lid'],bottom:['Дно кассеты','Bay bottom'],
 side:['Боковина кассеты','Bay side'],end:['Торец кассеты','Bay end'],
 cell:['Боковина соты','Cell side'],hex:['Шестиугольник','Hexagon'],
 leaf:['Створка стола','Table leaf']
};
const size=metric=>Math.round(metric*1000);
const amount=n=>Math.round(n*1000)/1000;
const metres=(n,en)=>amount(n).toFixed(3).replace('.',en?'.':',');
export function deckMeasure(c){
 if(!c.upper)return 0;
 if(c.hammock)return c.hammock.hardArea;
 return deckPieces(c).reduce((total,box)=>total+area(cutBox(c.deckShape,box)),0);
}
export function assemblyCSV(plan,en=false){
 const t=(ru,eng)=>en?eng:ru;
 const stock=podiumStock(plan),c=plan.best;
 const lines=[t(['Узел','Деталь','Шт.','Ширина мм','Глубина мм','Толщина мм','Расход','Ед.','Примечание'],
   ['Unit','Part','Count','Width mm','Depth mm','Thickness mm','Measure','Unit','Note'])];
 const room=t('Подиум и стол','Platform and table'),loft=t('Ярус','Loft');
 const m2=t('м²','m²');
 if(stock){
  for(const q of stock.rows){
   const {count,width,depth,thickness}=q;
   lines.push([room,t(...labels[q.key]),count,size(width),size(depth),size(thickness),metres(q.area,en),m2,
    q.key==='hex'?t('По вершинам и граням','Across vertices and flats'):
    q.key.startsWith('cut')?t('Скос по схеме, без отходов','Trimmed according to plan'):t('Чистая площадь','Net face area')]);
  }
  lines.push([room,t('Сиденье','Seat cushion'),2,'','',36,metres(stock.covers,en),m2,t('Площадь верха','Top face only')]);
 }
 if(c.upper)lines.push([loft,t('Жёсткий настил','Rigid deck'),'','','',plan.settings.railMode==='net'&&c.loft?.beams?.length?24:'',
  metres(deckMeasure(c),en),m2,t('За вычетом проёмов','Excluding openings')]);
 if(c.hammock){
  lines.push([loft,t('Сетка','Hammock'),c.hammock.nets.length,'','','',metres(c.hammock.area,en),m2,t('Проекция, вне площади настила','Projection, excluded from deck')]);
  lines.push([loft,t('Шнур сетки','Hammock cord'),'','','','',metres(c.hammock.cordMetres,en),t('м','m'),
   t('С обвязкой, без запаса на узлы','Includes edging, excludes knot allowance')]);
 }
 lines.push([t('Эскиз','Study'),'','','','','','','',t('Только указанные детали. Без отходов, крепежа и расчёта прочности.','Listed parts only. No waste, hardware or load verification.')]);
 return '\ufeff'+lines.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n';
}
export function assemblyPanel(plan,t,sq,fmt,row){
 const c=plan.best,stock=podiumStock(plan);
 if(!stock&&!c.hammock)return '';
 let body='';
 if(stock){
  body+=row(t('Листовые детали','Sheet parts'),stock.rows.reduce((n,r)=>n+r.count,0)+t(' шт.',' pcs'));
  body+=row(t('Подиум и стол','Platform and table'),sq(stock.area));
  body+=row(t('Верх двух подушек','Two cushion tops'),sq(stock.covers));
 }
 if(c.upper)body+=row(t('Жёсткий настил','Rigid deck'),sq(deckMeasure(c)));
 if(c.hammock)body+=row(t('Сетка в плане','Net footprint'),sq(c.hammock.area))+
  row(t('Шнур с обвязкой','Cord incl. edging'),fmt(c.hammock.cordMetres)+t(' м',' m'));
 return '<details class="space-modules"><summary>'+t('Материалы','Materials')+'</summary>'+body+
  '<p>'+t('Чистые размеры без отходов и крепежа. Нагрузка на сетку и опоры не проверена.',
   'Net dimensions exclude waste and fasteners. Net and support loads are unverified.')+
  '</p><button type="button" class="space-action" data-kit>'+t('Ведомость деталей · CSV','Parts list · CSV')+'</button></details>';
}
