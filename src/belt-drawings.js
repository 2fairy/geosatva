import {serviceBays} from './lower-belt.js';

export function beltDrawings(m,cat,api){
 const plan=m.lowerBelt;
 if(!plan?.panels.length&&!plan?.reserve)return;
 const {text,head,poly,line,fit,green,ink,muted,fmt}=api;
 const bays=serviceBays(m),mm=n=>fmt(1000*n,1);
 const marks=new Map(cat.items.map((p,i)=>[p.faceKey,(i+1)+' · '+p.group]));
 const sample=bays.slice().sort((a,b)=>a.free-b.free)[0];
 head('Узел нижнего пояса','КАССЕТЫ  /  ММ');
 text('Высота юбки '+mm(plan.actual)+' мм',15,48,13);
 text(plan.automatic&&plan.routes.length?'Минимум '+mm(plan.minimum)+' мм · подбор по просвету 2200 мм':'Высота задана в проекте',15,56,9,muted);
 if(sample){
  const {left,right,top,bottom}=sample.clear;
  const map=fit([[0,0],[sample.width,plan.actual]],[15,66,147,76]);
  const box=(x,y,w,h,color)=>{
   const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(map);
   poly(p,color);p.forEach((v,i)=>line(v,p[(i+1)%4],ink,.22));
  };
  box(0,0,sample.width,plan.actual,[228,208,174]);
  box(left,bottom,right-left,top-bottom,[248,248,244]);
  if(sample.outline.length)box(left,bottom,right-left,plan.reserve,[167,215,226]);
  text('Кассета '+marks.get(sample.key)+' · вид по нормали',15,151,10);
  text('Между рейками '+mm(sample.widthFree)+' × '+mm(sample.free)+' мм',15,159,10);
  text('Нижняя граница '+mm(bottom)+' мм от пола',15,167,9,muted);
  text('Примыкание к оболочке',175,70,12);
  text('Наклон от вертикали '+fmt(sample.tilt,2)+'°',175,80,10);
 }else text('Целых глухих кассет с проверяемым контуром нет.',15,82,10);
 text('Резерв по высоте '+mm(plan.reserve)+' мм',175,99,11);
 text(plan.reserve?'Подходит кассет '+bays.filter(q=>q.fit).length+' из '+bays.length:'Резерв не задан',175,109,10,green);
 text('Стартовый брус 65 × 129 мм',175,130,10);
 text('Отметка чистого пола 0 мм',175,140,10);
 text('Проверен просвет в плоскости кассеты. Глубина, прокладка через стойки, крепления и нагрузки требуют проекта.',15,182,9,muted);
 for(let start=0;start<bays.length;start+=16){
  head('Свободное место между рейками','НИЖНИЙ ПОЯС  /  ММ');
  const row=(v,y)=>v.forEach((s,j)=>text(s,[14,55,92,135,182,224][j],y,9));
  row(['№ SKP · марка','Купол','Ширина','Высота','От пола','Резерв'],46);
  bays.slice(start,start+16).forEach((q,i)=>row([marks.get(q.key),q.owner,mm(q.widthFree),mm(q.free),mm(q.clear.bottom),!plan.reserve?'—':q.fit?'Помещается':'Не хватает '+mm(plan.reserve-q.free)],55+i*7.5));
  text('Исключены проёмы, стекло и непроверенные кассеты. Размеры получены по крайним точкам тел реек.',14,182,9,muted);
 }
}
