import {dist,sub,dot,cross,unit,mean,mag} from './geometry.js';
import {catalogue,projection,basis} from './sheets.js';
const fmt=(x,d=1)=>x.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:d});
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
export async function makeReport(m){
 const [PDF,font]=await load(),doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 doc.addFileToVFS('Gran.ttf',font);doc.addFont('Gran.ttf','Gran','normal');doc.setFont('Gran');doc.setProperties({title:'Грань. Геометрия купольной композиции',subject:'Общие виды, маркировка и размеры модулей',author:'Грань'});
 const cat=catalogue(m),date=new Date().toLocaleDateString('ru-RU');let pages=0;
 const text=(s,x,y,sz=10,c=ink,align='left')=>{doc.setFontSize(sz);doc.setTextColor(...c);doc.text(String(s),x,y,{align})};
 const line=(a,b,c=rule,w=.22)=>{doc.setLineWidth(w);doc.setDrawColor(...c);doc.line(...a,...b)};
 const poly=(ps,col)=>{if(ps.length<3)return;doc.setFillColor(...col);doc.lines(ps.slice(1).map((q,i)=>[q[0]-ps[i][0],q[1]-ps[i][1]]),...ps[0], [1,1],'F',true)};
 function head(title,kicker){if(pages++)doc.addPage();text('ГРАНЬ   /   '+kicker,14,13,9,green);text(title,14,27,21);line([14,33],[283,33])}
 function view(model,dir,rect,labels=[],seen){
 if(!model.faces.length)return;
 const v=projection(model,dir),map=fit(model.faces.flatMap(f=>f.p.map(v.to)),rect);
 for(const f of v.faces){const k=Math.max(0,dot(f.n,unit([-.4,1,.65])));poly(f.q.map(map),[202+Math.round(k*32),216+Math.round(k*22),202+Math.round(k*26)])}
 for(const [a,b] of v.lines)line(map(a),map(b),ink,.43);
 const marked=new Set(),dense=labels.length>350;
 for(const p of labels){if(dot(p.n,unit(dir))<.16)continue;
 const polys=[...p.fragments].sort((a,b)=>area(b)-area(a));
 const pt=polys.map(mean).find(v.visible);if(!pt)continue;seen?.add(p);if(dense&&marked.has(p.group))continue;marked.add(p.group);const [x,y]=map(v.to(pt));doc.setFillColor(...paper);doc.roundedRect(x-4.1,y-2.2,8.2,4.4,1,1,'F');text(p.group,x,y+.9,7,green,'center')}
 }
 const area=p=>p.slice(1,-1).reduce((a,v,i)=>a+mag(cross(sub(v,p[0]),sub(p[i+2],p[0])))/2,0);
 head('Купольная композиция','ОБЩИЙ ВИД');
 view(m,[.84,.68,1],[16,45,177,116]);text('Аксонометрия',16,176,9,muted);
 const stats=[['Купола',m.parts.length],['Модули оболочки',cat.items.length+' шт.'],['Типы контуров',cat.groups.length],['Ширина × длина × высота',[m.dim.w,m.dim.l,m.dim.h].map(x=>fmt(x,2)).join(' × ')+' м'],['Основание на земле',fmt(m.footprint,2)+' м²'],['Наружная поверхность',fmt(m.area,2)+' м²'],['Объём оболочки',fmt(m.volume,2)+' м³'],['Сумма длин рёбер',fmt(m.length,2)+' м']];
 stats.forEach(([k,v],i)=>{const y=45+i*16;text(k,200,y,8,muted);text(v,200,y+7,13);line([200,y+10],[282,y+10])});
 if(m.parts.some(p=>p.template)){
 head('Повторяемые секции','МОДУЛЬНЫЙ РАЗМЕР');text('В комплекте целых секций каждая секция ×1 повторяется четыре раза при ×2 и девять раз при ×3.',14,45,11);
 text('При соединении разных куполов их общая граница может потребовать подрезок.',14,54,10,muted);
 const xs=[14,51,78,152,199,242];['Купол','Размер','Комплект','Панели целые','Подрезки','Всего'].forEach((t,i)=>text(t,xs[i],72,10,muted));
 m.parts.filter(p=>p.template).forEach((p,j)=>{const t=p.template,y=84+j*11;[p.id,'×'+p.size,t.strict?t.carriers+' секций':'Один шестиугольник',t.whole,t.cut,t.whole+t.cut].forEach((v,i)=>text(v,xs[i],y,10));line([14,y+3],[280,y+3])});
 text('Количество секций относится к исходной оболочке до соединений. Размеры деталей приведены на листах модулей.',14,182,9,muted)}
 const kit=m.parts.find(p=>p.local.stock?.sample);
 if(kit){const pts=kit.local.stock.sample,n=unit(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]))),to=basis(n),point=fit(pts.map(to),[18,52,153,112]),q=pts.map(p=>point(to(p)));
 head('Одна повторяемая секция','СРАВНЕНИЕ РАЗМЕРОВ');let hex=[];
 for(let i=0;i<3;i++){const a=q[i],b=q[(i+1)%3];hex.push(a.map((x,j)=>x+(b[j]-x)/3),a.map((x,j)=>x+2*(b[j]-x)/3))}
 poly(hex,paper);for(let i=0;i<6;i++)line(hex[i],hex[(i+1)%6],green,.5);
 for(let i=0;i<3;i++){const a=q[i],b=q[(i+1)%3];line(a,b,ink,.55);text(i+1,(a[0]+b[0])/2,(a[1]+b[1])/2-2,10,green,'center')}
 text('Сторона',187,54,10,muted);text('×1, мм',231,54,10,muted,'right');text('×'+(kit.size||1)+', мм',277,54,10,muted,'right');
 for(let i=0;i<3;i++){const y=69+i*14,s=fmt(dist(pts[i],pts[(i+1)%3])*1000);text(i+1,187,y,12);text(s,231,y,12,ink,'right');text(s,277,y,12,ink,'right');line([187,y+3],[277,y+3])}
 text('Пример одной секции из комплекта. По три угловые детали и один шестиугольник на секцию.',14,180,9,muted);
 }
 head('План и вид с торца','ГАБАРИТЫ');
 for(const [i,[dir,title,dim]] of [[[0,1,0],'План сверху',m.dim.l],[[0,0,1],'Вид с торца',m.dim.h]].entries()){
 const x=14+i*140;text(title,x,45,13);view(m,dir,[x+7,53,112,107]);text('Ширина '+fmt(m.dim.w*1000)+' мм',x,172,10);text((i?'Высота ':'Длина ')+fmt(dim*1000)+' мм',x,179,10,muted)}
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
 head('Модуль '+g.label,'КОНТУР МОДУЛЯ');text('Повторов в композиции: '+g.items.length+'     /     Купола: '+owners,14,45,10,muted);
 for(const f of p.fragments)poly(f.map(q=>map(project(q))),paper);
 for(const [i,e] of p.edges.entries()){const a=map(project(e.a)),b=map(project(e.b));line(a,b,green,.55);
 const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;doc.setFillColor(255,255,255);doc.circle(x,y,2.4,'F');text(i+1,x,y+.9,7,green,'center')}
 text('Сторона',192,53,9,muted);text('Длина, мм',244,53,9,muted,'right');text('Угол, °',277,53,9,muted,'right');
 p.edges.slice(start,start+16).forEach((e,i)=>{const y=62+i*7.2;line([192,y+2],[277,y+2]);text(start+i+1,192,y,10);text(fmt(dist(e.a,e.b)*1000),244,y,10,ink,'right');text(e.angle==null?'—':fmt(e.angle),277,y,10,ink,'right')});
 text('Вид по нормали к модулю. Угол измерен внутри контура между указанной стороной и предыдущей.',14,181,9,muted)
 }}
 for(let i=1;i<=pages;i++){doc.setPage(i);line([14,189],[283,189]);text('Геометрическая схема · размеры по контуру · без запилов, крепежа и расчёта нагрузок',14,196,8,muted);text(date+'    /    '+i+' из '+pages,283,196,8,green,'right')}
 return doc.output('blob')
}
