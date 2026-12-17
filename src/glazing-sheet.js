import {projection} from './sheets.js';
import {cross,sub,mag} from './geometry.js';

// The selected view can be wireframe. Use the actual pane selection independently.
export function glazingSheet(m,cat,api){
 if(!m.glassCells||!m.faces.length)return;
 const {head,fit,text,poly,line,paper,ink,muted,fmt}=api;
 const glass=[169,215,225],groups=cat.groups.filter(g=>g.sample.glass);
 const panes=groups.flatMap(g=>g.items);
 const area=p=>p.slice(1,-1).reduce((a,v,i)=>a+mag(cross(sub(v,p[0]),sub(p[i+2],p[0])))/2,0);
 const total=items=>items.reduce((sum,p)=>sum+p.fragments.reduce((a,f)=>a+area(f),0),0);
 head('Остекление оболочки','ФАСАДЫ');
 for(const [i,dir] of [[.72,.38,1],[-.72,.38,-1]].entries()){
  const view=projection(m,dir),map=fit(m.faces.flatMap(f=>f.p.map(view.to)),[15+i*136,47,128,100]);
  for(const f of view.faces)poly(f.q.map(map),m.glassCells.has(f.faceKey)?glass:paper);
  for(const [a,b] of view.lines)line(map(a),map(b),ink,.25);
 }
 text('Стеклянных кассет '+panes.length+'   /   Площадь по контуру '+fmt(total(panes),2)+' м²',15,161,12);
 text('Голубым показаны выбранные ячейки. Заполнение двери считается отдельно.',15,172,10,muted);
 text('Площадь включает рамки. Для заказа стекла нужны размеры посадочного места и зазоры.',15,181,9,muted);
 for(let start=0;start<groups.length;start+=18){
  head('Ведомость остекления','ОБОЛОЧКА');
  const row=(v,y)=>v.forEach((s,i)=>text(s,[16,74,134,206][i],y,10));
  row(['Марка','Количество','Одна кассета, м²','Всего, м²'],47);
  groups.slice(start,start+18).forEach(({label,items},i)=>{
   const y=56+i*7.4;
   row([label,String(items.length),fmt(total(items)/items.length,3),fmt(total(items),3)],y);
   api.guide?.reference(label,16,y-4.8,42,7.2);
  });
  if(api.guide)text('Нажмите на марку, чтобы открыть контур кассеты.',16,187,8,muted);
 }
}
