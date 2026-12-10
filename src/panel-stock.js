import {add,sub,mul,unit,cross,dist,dot} from './geometry.js';
import {basis} from './sheets.js';

// A geometric fold study, not a CNC pattern. At acute or re-entrant joints
// a free-standing flange can overlap its neighbour, so withhold that pattern.
export function foldStudy(panel){
 const edges=panel.edges;
 if(panel.glass||edges.length<3||edges.some(e=>!(e.angle>=60&&e.angle<180)||dist(e.a,e.b)<.08))return null;
 const tabs=edges.map(({a,b})=>{
  const u=unit(sub(b,a)),offset=mul(cross(u,panel.n),.02);
  return [a,add(add(a,mul(u,.03)),offset),add(add(b,mul(u,-.03)),offset),b];
 });
 if(tabs.some(([a,q,,b])=>edges.some(e=>dot(sub(e.a,a),cross(sub(b,a),panel.n))>1e-7)))return null;
 return tabs;
}
export function panelStockSheets(m,cat,api){
 const {head,text,poly,line,fit,fmt,ink,muted,green,paper}=api;
 const byPanel=new Map();
 for(const r of m.rails?.rails??[])for(const key of (r.signature??'').split(',')){
  if(!byPanel.has(key))byPanel.set(key,[]);
  byPanel.get(key).push(r.index+1);
 }
 const rows=cat.items.flatMap((p,i)=>{
  const numbers=byPanel.get(p.faceKey)??[],lines=[];
  for(let j=0;j<Math.max(1,numbers.length);j+=12)lines.push([i+1,p.group,p.owner,p.glass?'Стекло':p.kind==='skirt'?'Юбка':'Обшивка',numbers.slice(j,j+12).join(' · ')||'—']);
  return lines;
 });
 for(let i=0;i<rows.length;i+=17){
  head('Привязка кассет к каркасу','СБОРКА');
  const row=(v,y)=>v.forEach((s,j)=>text(s,[14,35,63,89,125][j],y,9));
  row(['№ SKP','Марка','Купол','Тип','Номера реек по ведомости'],45);
  rows.slice(i,i+17).forEach((v,j)=>row(v,54+j*7.2));
  text('Общая рейка указана у обеих кассет. Входные вставки и обрамление показаны отдельно.',14,182,9,muted);
 }
 const items=cat.groups.map(g=>[g,foldStudy(g.sample)]).filter(([,tabs])=>tabs);
 for(let i=0;i<items.length;i+=2){
  head('Фасадные листы · схема загиба','ОБШИВКА  /  ЭСКИЗ');
  for(const [j,[g,tabs]] of items.slice(i,i+2).entries()){
   const x=15+j*136,to=basis(g.sample.n),points=tabs.flat().map(to),map=fit(points,[x,53,124,94]);
   const span=k=>fmt(1000*(Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))));
   text(g.label+'   /   '+g.items.length+' шт.',x,45,11);
   poly(tabs.map(t=>map(to(t[0]))),paper);
   for(const tab of tabs){
    const q=tab.map(v=>map(to(v)));poly(q,[194,220,211]);
    for(let k=0;k<3;k++)line(q[k],q[k+1],ink,.29);
    line(q[0],q[3],green,.32);
   }
   text('Габарит '+span(0)+' × '+span(1)+' мм',x,158,10);
  }
  text('Зелёный контур — сгиб. Для оценки приняты поля 20 мм и отступы по 30 мм на концах.',15,172,9,muted);
  text('Поля по образцу А, лист 27 HD6. Уточнить углы, толщину, радиусы и развёртку до резки.',15,180,9,muted);
 }
}
