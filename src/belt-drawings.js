import {dot,sub} from './geometry.js';
import {serviceBays} from './lower-belt.js';

function wallElevations(m,cat,api){
 const {head,text,poly,line,fit,ink,muted,fmt}=api;
 const bays=new Map();
 const items=new Map(cat.items.map((item,i)=>[item.faceKey,{...item,mark:i+1}]));
 for(const panel of m.lowerBelt.panels){
  if(!bays.has(panel.bay))bays.set(panel.bay,[]);
  bays.get(panel.bay).push(panel);
 }
 const entries=[...bays.values()];
 for(let start=0;start<entries.length;start+=6){
  head('Развёртки стен первого этажа','ПРОЛЁТЫ  /  ММ');
  text('Отметка пола 0 мм. Номера панелей совпадают с моделью SKP. Стекло выделено синим.',14,42,9,muted);
  entries.slice(start,start+6).forEach((panels,i)=>{
   const {origin,axis}=panels[0],x=14+(i%3)*92,y=50+Math.floor(i/3)*68;
   const project=p=>[dot(sub(p,origin),axis),p[1]];
   const outline=panels.flatMap(p=>p.polygon.map(([u,v])=>[dot(sub(p.origin,origin),axis)+u,v]));
   const map=fit(outline,[x+2,y,81,48]),xs=outline.map(p=>p[0]);
   const keys=new Set(panels.map(p=>p.key));
   for(const p of panels){
    const item=items.get(p.key);if(!item)continue;
    let centre=null,largest=0;
    for(const f of item.fragments){
     const pts=f.map(project),area=Math.abs(pts.reduce((a,[x,y],j)=>{
      const [u,v]=pts[(j+1)%pts.length];return a+x*v-y*u;
     },0));
     poly(pts.map(map),item.glass?[176,212,221]:[235,231,216]);
     if(area>largest){largest=area;centre=pts.reduce(([u,v],[x,y])=>[u+x/pts.length,v+y/pts.length],[0,0])}
    }
    if(centre){const [u,v]=map(centre);text(item.mark,u,v,6,ink,'center')}
   }
   for(const edge of m.edges){
    if(edge.signature.split(',').some(key=>keys.has(key)))line(map(project(edge.a)),map(project(edge.b)),ink,.22);
   }
   const width=Math.max(...xs)-Math.min(...xs);
   text('Пролёт '+(start+i+1)+' · '+fmt(width*1000,1)+' × '+fmt(m.lowerBelt.actual*1000,1)+' мм',x,y+55,8);
  });
 }
}

export function beltDrawings(m,cat,api){
 const plan=m.lowerBelt;
 if(!plan?.panels.length&&!plan?.reserve)return;
 const {text,head,poly,line,fit,green,ink,muted,fmt}=api;
 const bays=serviceBays(m),mm=n=>fmt(1000*n,1);
 const marks=new Map(cat.items.map((p,i)=>[p.faceKey,(i+1)+' · '+p.group]));
 const sample=bays.slice().sort((a,b)=>a.free-b.free)[0];
 if(m.firstFloor)wallElevations(m,cat,api);
 head(m.firstFloor?'Стеновая панель первого этажа':'Узел нижнего пояса','КАССЕТЫ  /  ММ');
 text((m.firstFloor?'Высота стен ':'Высота юбки ')+mm(plan.actual)+' мм',15,48,13);
 text(plan.automatic&&plan.routes.length?'Минимум '+mm(plan.minimum)+' мм · подбор по просвету 2200 мм':'Высота задана в проекте',15,56,9,muted);
 if(sample){
  const {left,right,top,bottom}=sample.clear;
  const bounds=sample.firstFloor?sample.polygon:[[0,sample.bottom],[sample.width,sample.top]];
  const map=fit(bounds,[15,66,147,76]);
  const box=(x,y,w,h,color)=>{
   const p=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(map);
   poly(p,color);p.forEach((v,i)=>line(v,p[(i+1)%4],ink,.22));
  };
  if(sample.firstFloor){
   const outline=sample.polygon.map(map);
   poly(outline,[228,208,174]);outline.forEach((v,i)=>line(v,outline[(i+1)%outline.length],ink,.22));
  }else box(0,sample.bottom,sample.width,sample.height,[228,208,174]);
  box(left,bottom,right-left,top-bottom,[248,248,244]);
  if(sample.outline.length)box(left,bottom,right-left,plan.reserve,[167,215,226]);
  text((sample.firstFloor?'Панель ':'Кассета ')+marks.get(sample.key)+' · вид по нормали',15,151,10);
  text('Между рейками '+mm(sample.widthFree)+' × '+mm(sample.free)+' мм',15,159,10);
  text('Нижняя граница '+mm(bottom)+' мм от пола',15,167,9,muted);
  text('Примыкание к оболочке',175,70,12);
  text(sample.tilt==null?'Панель ниже свода':'Наклон от вертикали '+fmt(sample.tilt,2)+'°',175,80,10);
 }else text('Целых глухих кассет с проверяемым контуром нет.',15,82,10);
 text('Резерв по высоте '+mm(plan.reserve)+' мм',175,99,11);
 text(plan.reserve?'Подходит кассет '+bays.filter(q=>q.fit).length+' из '+bays.length:'Резерв не задан',175,109,10,green);
 text('Стартовый брус 65 × 129 мм',175,130,10);
 text('Отметка чистого пола 0 мм',175,140,10);
 text('Проверен просвет в плоскости кассеты. Глубина, прокладка через стойки, крепления и нагрузки требуют проекта.',15,182,9,muted);
 for(let start=0;start<bays.length;start+=16){
  head('Свободное место между рейками',m.firstFloor?'ПЕРВЫЙ ЭТАЖ  /  ММ':'НИЖНИЙ ПОЯС  /  ММ');
  const row=(v,y)=>v.forEach((s,j)=>text(s,[14,55,92,135,182,224][j],y,9));
  row(['№ SKP · марка','Купол','Ширина','Высота','От пола','Резерв'],46);
  bays.slice(start,start+16).forEach((q,i)=>row([marks.get(q.key),q.owner,mm(q.widthFree),mm(q.free),mm(q.clear.bottom),!plan.reserve?'—':q.fit?'Помещается':'Не хватает '+mm(plan.reserve-q.free)],55+i*7.5));
  text('Исключены проёмы, стекло и непроверенные кассеты. Размеры получены по крайним точкам тел реек.',14,182,9,muted);
 }
}
