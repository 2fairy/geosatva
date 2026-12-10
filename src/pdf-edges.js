import {dist} from './geometry.js';
import {basis} from './sheets.js';
import {railProblem} from './joint-focus.js';

const red=[177,55,34],cyan=[7,112,112],soft=[169,184,173];
const labels={opening:"подрезка у входа",depth:'не хватает глубины',ends:'конфликт торцов','trimmed-section':'потеря ширины',
 fold:'крайний угол',faces:'нет пары граней',parallel:'параллельные рейки',ground:'срезана полом',
 'zero-length':'нулевая длина',section:'невозможное сечение'};
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const problem=r=>!r.solid?.valid||!r.clashes||railProblem(r)||!Number.isFinite(r.stockLength);
const finite=x=>Number.isFinite(x)?x:null;

// Keep the picking index even when the body does not exist. Never substitute
// the contour length for the extent of the finished solid.
export function edgeRows(m){
 return (m.rails?.rails??m.edges??[]).map((r,i)=>{
  const notes=[],s=r.solid,issues=new Set(r.issues??[]);
  if(!s?.valid)notes.push('Нет тела');
  if(!issues.size)for(const code of s?.issues??[])issues.add(code);
  for(const code of issues)notes.push(labels[code]??'проверить геометрию');
  if(s?.valid&&!Number.isFinite(r.stockLength))notes.push('нет размера детали');
  const ends=['A','B'].filter(k=>s?.['end'+k+'Contact']?.contactArea===0);
  if(ends.length)notes.push('нет контакта '+ends.join('/'));
  if(r.noContact)notes.push('граней без контакта '+r.noContact);
  if(r.clashes?.length)notes.push('пересечение с № '+r.clashes.slice(0,4).map(v=>v+1).join(', ')+(r.clashes.length>4?' и ещё '+(r.clashes.length-4):''));
  const bad=r.original!=null||problem(r);
  if(r.bundle){
   notes.push('Арка из 3 заготовок '+[r.bundle.width,r.bundle.depth].map(n=>+n.toFixed(1)).join(' × '));
   if(r.pieceLengths)notes.push('Длины, мм '+r.pieceLengths.map(n=>n.toFixed(1)).join(' / '));
  }else if(r.edgewise)notes.push('На ребро');
  return {r,number:(r.index??i)+1,owners:(r.owners??[]).join(' · ')||'—',bad,
   axis:point(r.a)&&point(r.b)?finite(dist(r.a,r.b)*1000):null,stock:s?.valid?finite(r.stockLength):null,
   width:finite(r.width),depth:finite(r.depth),status:notes.join(' · ')||(bad?'Требует проверки':'Без замечаний')}
 })
}

// Orthographic 3D wireframe, with warning axes drawn last so the rear of a
// closed shell or an invalid solid cannot hide a problem.
function wire(rows,dir,rect,{fit,line,doc},callouts=false){
 const to=basis(dir),paths=rows.filter(({r})=>point(r.a)&&point(r.b)).map(row=>({...row,a:to(row.r.a),b:to(row.r.b)}));
 if(!paths.length)return;
 const map=fit(paths.flatMap(q=>[q.a,q.b]),rect);
 for(const q of paths)if(!q.bad)line(map(q.a),map(q.b),callouts?soft:[54,94,81],callouts ? .28 : .43);
 const marked=paths.filter(q=>q.bad);
 for(const q of marked){
  if(!q.r.solid?.valid)doc.setLineDashPattern([1.5,.65],0);
  line(map(q.a),map(q.b),red,.78);
  if(!q.r.solid?.valid)doc.setLineDashPattern([],0)
 }
 if(!callouts)return;
 // Separate numbered leaders in the margins, never stack labels on a node.
 const [x,y,w,h]=rect;
 const pts=marked.map(q=>{const a=map(q.a),b=map(q.b);return {u:(a[0]+b[0])/2,v:(a[1]+b[1])/2,id:q.number}});
 const split=x+w/2,nearest=[pts.filter(p=>p.u<split).sort((a,b)=>a.u-b.u),pts.filter(p=>p.u>=split).sort((a,b)=>b.u-a.u)];
 let count=0;
 for(const [i,side] of nearest.entries()){
  const group=side.slice(0,10);count+=group.length;
  group.sort((a,b)=>a.v-b.v);
  group.forEach(({u,v,id},j)=>{
   const xx=i?x+w+5:x-5,yy=y+6+(h-12)*(j+.5)/group.length;
   line([u,v],[xx,yy],[178,100,78],.16);doc.setFillColor(...red);doc.circle(u,v,.65,'F');
   doc.setFontSize(8);doc.setTextColor(...red);doc.text(String(id),xx+(i?1.5:-1.5),yy+.9,{align:i?'left':'right'})
  })
 }
 return count
}
export function sceneCover(rows,image,api){
 const rect=[15,40,177,119],{doc}=api;
 if(image?.data&&Number.isFinite(image.width)&&Number.isFinite(image.height)&&image.width>0&&image.height>0){
  const [x,y,w,h]=rect,s=Math.min(w/image.width,h/image.height),a=image.width*s,b=image.height*s;
  try{doc.addImage(image.data,undefined,x+(w-a)/2,y+(h-b)/2,a,b,undefined,'FAST');return true}
  catch{/* A failed canvas capture must not prevent exporting the dimensions. */}
 }
 wire(rows,[.84,.68,1],rect,api);return false
}
export function edgeSheets(rows,edgeIndex,api){
 const {doc,head,text,line,fmt,ink,muted,green,paper}=api;
 const warnings=rows.filter(q=>q.bad);
 if(warnings.length){
  head('Рёбра с замечаниями · '+warnings.length,'КАРТА КАРКАСА');
  text('Красным отмечены все проблемные рёбра, пунктиром — оси без построенного тела. Видны обе стороны каркаса.',14,43,10,muted);
  const count=wire(rows,[.84,.68,1],[35,53,225,113],api,true)??0;
  text((warnings.length>count?'Подписана часть рёбер. ':'')+'Номера совпадают с редактором. Причины указаны в ведомости рёбер.',14,180,9,muted)
 }
 const number=x=>Number.isFinite(x)?fmt(x,1):'—';
 const fields=[14,34,80,112,126,175],align=['left','left','right','right','left','left'];
 function page(){
  head('Ведомость рёбер','КАРКАС  /  ММ');
  text('Ось — расстояние между узлами. Деталь — габарит готового тела вдоль оси, без припусков. Прочерк означает, что размера нет.',14,42,9,muted);
  ['№','Купола','Ось, мм','Деталь, мм','Сечение, мм','Состояние и замечания'].forEach((s,i)=>text(s,fields[i],51,9,green,align[i]));
  line([14,54],[283,54]);return 59
 }
 let y;
 for(const row of rows){
  doc.setFontSize(8.5);
  const cols=[String(row.number),row.owners,number(row.axis),number(row.stock),number(row.width)+' × '+number(row.depth),row.status];
  const lines=cols.map((s,i)=>doc.splitTextToSize(s,[17,20,24,28,46,107][i]));
  const height=6.4+(Math.max(...lines.map(a=>a.length))-1)*3.8;
  if(!y||y+height>187)y=page();
  const selected=row.number===edgeIndex+1&&Number.isInteger(edgeIndex);
  if(selected){doc.setFillColor(...paper);doc.rect(14,y-4.2,269,height,'F');line([13,y-4.2],[13,y-4.2+height],cyan,1)}
  for(const [i,values] of lines.entries())values.forEach((s,k)=>text(s,fields[i],y+k*3.8,8.5,row.bad&&(i===0||i===5)?red:i===5?muted:ink,align[i]));
  y+=height;line([14,y-4.2],[283,y-4.2])
 }
}
