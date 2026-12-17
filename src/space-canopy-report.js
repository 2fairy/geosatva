import {projection} from './sheets.js';
import {canopyBudget} from './space-canopy.js';

const ink=[30,54,49],green=[11,98,78],muted=[84,103,94],rule=[195,206,194];
const paper=[245,247,241],copper=[149,74,34],flap=[238,175,110];
let resources;
async function load(){
 const url=new URL('../assets/DejaVuSans.ttf',import.meta.url);
 if(typeof window==='undefined'){
  const {readFile}=await import('node:fs/promises');
  const {jsPDF}=await import('jspdf');
  return [jsPDF,(await readFile(url)).toString('base64')];
 }
 if(!window.jspdf)await new Promise((ok,no)=>{
  const script=document.createElement('script');
  script.src=new URL('../node_modules/jspdf/dist/jspdf.umd.min.js',import.meta.url);
  script.onload=ok;script.onerror=no;document.head.append(script);
 });
 const r=await fetch(url);
 if(!r.ok)throw Error('DejaVuSans.ttf');
 const bytes=new Uint8Array(await r.arrayBuffer());
 let font='';
 for(let i=0;i<bytes.length;i+=16000)font+=String.fromCharCode(...bytes.subarray(i,i+16000));
 return [window.jspdf.jsPDF,btoa(font)];
}

function groups(bars){
 const result=new Map();
 for(const {edge,length} of bars){
  const mm=Math.round(length*1000),portal=!!edge,key=Number(portal)+'/'+mm;
  if(!result.has(key))result.set(key,{portal,mm,count:0});
  result.get(key).count++;
 }
 return [...result.values()].sort((a,b)=>a.portal-b.portal||a.mm-b.mm);
}
function limits(points,index){
 let lo=Infinity,hi=-Infinity;
 for(const p of points){lo=Math.min(lo,p[index]);hi=Math.max(hi,p[index])}
 return [lo,hi];
}
function span(points,index){
 const [lo,hi]=limits(points,index);
 return hi-lo;
}

// Use the report's hidden-line solver on the *trimmed* skin and actual
// bar axes. The clipping edges of adjacent fabric patches aren't ribs.
function view(doc,a,points){
 const faces=[...a.panels.map(f=>({...f,n:f.normal})),...a.door.map(f=>({...f,n:f.normal,door:true}))];
 const drawing=projection({faces,edges:a.bars},[.48,.38,1]);
 const q=points.map(drawing.to),[l,r]=limits(q,0),[b,t]=limits(q,1);
 const scale=Math.min(113/Math.max(.001,r-l),64/Math.max(.001,t-b));
 const map=([x,y])=>[75.5+(x-(l+r)/2)*scale,74-(y-(b+t)/2)*scale];
 doc.setFillColor(...paper).rect(14,37,123,80,'F');
 for(const f of drawing.faces){
  const p=f.q.map(map),[nx,ny,nz]=f.n;
  const k=Math.round(Math.max(0,-nx*.54+ny*.76+nz*.33)*46);
  const color=f.door?flap:a.cover==='film'?[164+k,199+k,207+k]:[169+k,197+k,180+k];
  doc.setFillColor(...color).setDrawColor(...color).setLineWidth(.07);
  doc.lines(p.slice(1).map(([x,y],i)=>[x-p[i][0],y-p[i][1]]),...p[0],[1,1],'FD',true);
 }
 doc.setDrawColor(...ink).setLineWidth(.29);
 for(const [a,b] of drawing.lines)doc.line(...map(a),...map(b));
 doc.setFillColor(...flap).rect(18,110.5,4,2.7,'F');
}

export async function canopyReport(plan,{en=false}={}){
 const t=(ru,eng)=>en?eng:ru;
 const a=plan?.canopy;
 if(!a?.bars?.length||!a.panels?.length)throw Error(t('Нет геометрии тента','Missing tent geometry'));
 resources??=load().catch(error=>{resources=null;throw error});
 const [PDF,font]=await resources;
 const doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 const title=a.cover==='film'?t('Плёночный тент','Film tent'):t('Тканевый тент','Canvas tent');
 const warning=t('Эскиз для оценки материалов. Не для строительства.','Material study only. Not for construction.');
 doc.addFileToVFS('Gran.ttf',font);doc.addFont('Gran.ttf','Gran','normal');doc.setFont('Gran');
 doc.setProperties({title,subject:warning,author:'GeoSatva'});
 const text=(s,x,y,sz=9,color=ink,align='left',max=Infinity)=>{
  const value=String(s);
  doc.setFontSize(sz);
  const w=doc.getTextWidth(value);
  if(w>max)doc.setFontSize(sz*max/w);
  doc.setTextColor(...color);doc.text(value,x,y,{align});
 };
 const line=(x,y,r)=>doc.setDrawColor(...rule).setLineWidth(.22).line(x,y,r,y);
 const num=n=>n.toFixed(3).replace('.',t(',','.'));
 const currency=new Intl.NumberFormat(t('ru-RU','en-US'),{minimumFractionDigits:2,maximumFractionDigits:2});
 const m=t(' м',' m'),m2=m+'²';
 const rates=plan.settings??{},cost=canopyBudget(a,rates);
 const list=groups(a.bars),first=28,extra=84,pages=1+Math.ceil(Math.max(0,list.length-first)/extra);

 function page(index){
  if(index>1)doc.addPage();
  text('GeoSatva   /   '+t('Тент на грунте','Ground tent'),14,13,9,green);
  text(index+' / '+pages,283,13,9,green,'right');
  text(title,14,26,21);
  text(warning,283,25,9.3,copper,'right');
  line(14,31,283);
  line(14,185,283);
  text(t('Длины и стоимость рассчитаны до округления. Площадь включает полог без припусков на швы.',
   'Lengths and cost use unrounded quantities. Cover area includes the flap without seam allowances.'),14,192,8.5,muted);
  text(t('Не учтены узлы, крепления, подготовка грунта и монтаж. Несущая способность не проверялась.',
   'Excludes joints, anchors, ground preparation and installation. Structural capacity has not been checked.'),14,198,8.5,muted);
 }
 function summary(){
  const door=a.door.flatMap(f=>f.p);
  const points=[...a.bars.flatMap(q=>[q.a,q.b]),...a.panels.flatMap(f=>f.p),...door];
  view(doc,a,points);
  text(t('Полог','Flap'),24,113,8,copper);
  const info=(key,value,y)=>{text(key,148,y,9,muted);text(value,283,y,10,ink,'right',78)};
  info(t('Ширина × глубина × высота','Width × depth × height'),[0,2,1].map(i=>num(span(points,i))).join(' × ')+m,41);
  info(t('Полог в составе покрытия','Flap included in cover'),door.length?
   num(span(door,0))+' × '+num(span(door,1))+m+'   /   '+num(a.flap)+m2:'-',49);
  info(t('Молния по контуру проёма','Zip along opening'),num(a.seal)+m,57);
  line(148,63,283);
  const headings=[t('Материал','Item'),t('Количество','Quantity'),t('Ставка, ₽','Rate, ₽'),t('Сумма, ₽','Amount, ₽')];
  const columns=[148,211,245,283];
  headings.forEach((v,i)=>text(v,columns[i],70,8.4,green,i?'right':'left'));
  const materials=[
   [t('Рёбра и проём','Ribs and portal'),num(a.length)+m,rates.ribRate,cost.frame],
   [a.cover==='film'?t('Плёнка','Film'):t('Ткань','Canvas'),num(a.area)+m2,rates.skinRate,cost.skin],
   [t('Фурнитура двери','Door hardware'),t('1 компл.','1 set'),rates.doorRate,cost.door]
  ];
  materials.forEach(([name,quantity,rate,sum],i)=>{
   const y=79+i*8;
   text(name,148,y,8.9,ink,'left',35);
   text(quantity,211,y,8.9,ink,'right',26);
   text(rate?currency.format(rate):'-',245,y,8.9,ink,'right',31);
   text(rate?currency.format(sum):'-',283,y,8.9,ink,'right',35);
  });
  doc.setFillColor(...paper).rect(146,101,139,14,'F');
  text(t('По трём позициям','Three items'),148,109.5,9.5,green);
  text(cost.complete?currency.format(cost.total)+' ₽':t('Не все ставки указаны','Rates incomplete'),
   283,109.5,10,green,'right',79);
 }
 function schedule(start,count,y){
  const rows=list.slice(start,start+count);
  text(t('Отрезки по осям','Member centreline lengths'),14,y,13);
  text(t('Всего ','Total ')+a.bars.length+t(' шт.',' pcs')+'   /   '+num(a.length)+m,283,y,9,green,'right');
  const n=Math.min(4,Math.ceil(rows.length/7)),height=Math.ceil(rows.length/n);
  const pitch=277/Math.max(3,n),step=6.1;
  for(let col=0;col<n;col++){
   const left=14+pitch*col,right=left+pitch-8;
   const row=(v,length,qty,b,color)=>{
    text(v,left,b,8.5,color);text(length,right-18,b,8.5,ink,'right');text(qty,right,b,8.5,ink,'right');
   };
   line(left,y+4,right);
   row(t('Тип','Type'),t('мм','mm'),t('шт.','pcs'),y+10,muted);
   rows.slice(col*height,(col+1)*height).forEach(({mm,portal,count},i)=>{
    row(portal?t('Проём','Portal'):t('Ребро','Rib'),mm,count,y+10+(i+1)*step,portal?copper:green);
   });
  }
 }
 page(1);summary();schedule(0,first,127);
 for(let p=2;p<=pages;p++){page(p);schedule(first+(p-2)*extra,extra,42)}
 return doc.output('blob');
}
