import {cutBox,spanAt} from './space-contours.js';
import {cabinetPoint,localCabinet} from './space-modules.js';
import {wardrobeShelves,wardrobeTray} from './space-wardrobe.js';
import {classicLayout} from './space-classic-layout.js';
import {BASE,TABLE,podiumLayout} from './space-podium-layout.js';

const ink='#1c3333',green='#1d635c',wood='#95572d',muted='#526661',rule='#b7bdb3';
const paper='#fcf9f1',foam='#d6e8df',ash='#f1e0c5';
const px=1600/297;
const n=x=>Number.isFinite(x)?+x.toFixed(2):0;
const mm=x=>Number.isFinite(x)?Math.round(1000*x):'–';
const dims=values=>values.map(mm).join(' × ');
const pair=values=>values.map(mm).join(' / ');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// Work in the same frame as the rectangular runner. Each wall measurement
// covers the whole thickness of that shelf, including the lining creases.
function cabinetSections(plan){
 const w=plan.best?.wardrobe;
 if(!w?.pose||!plan.bands?.profile?.clear)return null;
 const section=localCabinet(w),bays=wardrobeShelves(section),tray=wardrobeTray(section);
 const [l,r,,front]=section.box,{origin:[ox,oz],yaw}=w.pose;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const local=([x,z])=>[(x-ox)*c-(z-oz)*s,(x-ox)*s+(z-oz)*c];
 const heights=[...new Set(bays.flatMap(bay=>bay.ys))].sort((a,b)=>a-b);
 const levels=heights.map(y=>{
  const band=plan.bands.profile.clear(y-.011,y+.011).map(local);
  const contour=cutBox(band,[l,r,-50,front]);
  const depths=[l,0,r].map(u=>{
   const range=spanAt(band,0,u);
   return range?front-range[0]:null;
  });
  return {y,contour,depths};
 });
 if(levels.some(level=>level.contour.length<3))return null;
 return {l,r,front,bays,levels,tray};
}

// The drawing and calibration bar share the same physical A4 scale.
// No remote fonts, images, user-supplied markup or runtime are needed.
export function moduleSheet(plan,en=false){
 const t=(ru,eng)=>en?eng:ru;
 const sofa=plan.best?.sofa,w=plan.best?.wardrobe,cab=cabinetSections(plan);
 const podium=podiumLayout(plan),modules=podium?[]:sofa?.modules??[];
 const maxWidth=Math.max(sofa?.width||0,cab?cab.r-cab.l:0);
 const maxDepth=Math.max(1,...modules.flatMap(m=>m.back),
  ...(podium?.bays??[]).flatMap(m=>m.profile.map(([,d])=>d-podium.front)),
  ...(cab?.levels??[]).flatMap(level=>level.contour.map(p=>cab.front-p[1])));
 const scale=Math.max(25,5*Math.ceil(px*1000*Math.max(maxWidth/582,maxDepth/244)/5));
 const unit=px*1000/scale;
 const out=[],add=s=>out.push(s);
 const label=(x,y,text,size=18,color=ink,bold=false,anchor='start')=>
  add(`<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${color}" font-weight="${bold?700:400}" text-anchor="${anchor}">${escape(text)}</text>`);
 const line=(x,y,a,b,color=rule,width=1,dash='')=>
  add(`<line x1="${n(x)}" y1="${n(y)}" x2="${n(a)}" y2="${n(b)}" stroke="${color}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`);
 const shape=(points,fill,stroke,width=2,dash='',data='')=>{
  const coords=points.map(([x,y])=>n(x)+','+n(y)).join(' ');
  add(`<polygon ${data}points="${coords}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}/>`);
 };
 const rect=(l,r,a,b,fill,stroke,width,dash)=>shape([[l,a],[r,a],[r,b],[l,b]],fill,stroke,width,dash);
 const centered=(x,y,text,size=18,color=ink,bold=false)=>label(x,y,text,size,color,bold,'middle');
 const dim=(l,r,y,value)=>{
  for(const x of [l,r]){
   line(x,505,x,y+9,muted,1);
   line(x-5,y+5,x+5,y-5,ink,1.8);
  }
  line(l-10,y,r+10,y,muted,1.2);
  centered((l+r)/2,y+26,value,20,ink,true);
 };
 const depth=(x,a,b,d)=>{
  line(x,a,x,b,muted,1.2);
  for(const y of [a,b]){
   line(x-8,y,x+25,y,muted,1);
   line(x-5,y+5,x+5,y-5,ink,1.8);
  }
  add(`<g transform="translate(${n(x-11)} ${n((a+b)/2)}) rotate(-90)">`);
  centered(0,0,d,18,muted,true);add('</g>');
 };
 const row=(xs,y,values,header=false)=>{
  values.forEach((v,i)=>label(xs[i],y,v,header?16:18,header?muted:ink,header||i===0));
  line(xs[0],y+11,xs[0]+704,y+11,header?muted:rule);
 };
 const title=t('Мебель по контуру купола','Fitted furniture for the dome');
 add(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 1600 ${1600*210/297}" role="img" aria-labelledby="sheetTitle sheetDesc" font-family="Arial, Helvetica, sans-serif" stroke-linejoin="round">
<title id="sheetTitle">${title}</title>
<desc id="sheetDesc">${podium?t('План подиума, откидного стола и шкафа. Размеры в миллиметрах.','Podium, folding table and wardrobe plans. Dimensions in millimetres.'):t('План дивана и шкафа. Контрольные размеры в миллиметрах.','Sofa and wardrobe plans. Check dimensions in millimetres.')}</desc>
<rect width="100%" height="100%" fill="${paper}"/>`);
 const seed=Number.isSafeInteger(plan.seed)?plan.seed:'–';
 label(54,58,'GEOSATVA    /    '+t('ИНТЕРЬЕР','INTERIOR')+'    /    '+t('ВАРИАНТ ','SEED ')+seed,17,green,true);
 label(52,109,title,44,ink,true);
 label(1364,65,t('Вид сверху','Top view')+'   ·   1:'+scale,23,ink,true,'end');
 label(1364,101,t('А4   /   Все размеры в мм','A4   /   Dimensions in mm'),19,muted,false,'end');
 const floor=plan.shell?.floor;
 if(floor?.length){
  const k=52/Math.max(...floor.map(([x,z])=>Math.hypot(x,z)));
  const onPlan=([x,z])=>[1474+x*k,76+z*k];
  shape(floor.map(onPlan),'none',muted,1.8);
  for(const m of modules)shape(m.shape.map(onPlan),green,paper,.7);
  if(podium){
   shape(podium.outline(podium.q.box).map(podium.at).map(onPlan),green,paper,.7);
   for(const bay of podium.bays)shape(bay.shape.map(onPlan),wood,paper,.4);
  }
  if(w?.shape?.length)shape(w.shape.map(onPlan),wood,paper,.7);
  if(plan.threshold?.length){
   const [x,y]=onPlan(plan.threshold);
   add(`<circle cx="${n(x)}" cy="${n(y)}" r="4" fill="${ink}"/>`);
  }
 }
 line(54,145,1546,145,ink,2);line(800,169,800,974);
 label(54,192,podium?t('01    Подиум и откидной стол','01    Podium and folding table'):plan.best.classic?t('01    Диван с подлокотниками','01    Sofa with arms'):t('01    Модульный диван','01    Modular sofa'),29,green,true);
 label(842,192,t('02    Пристенный шкаф','02    Fitted wardrobe'),29,wood,true);
 const zero=500;
 if(podium){
  const {q,front,back,pitch,bases,seats,leaves,bays,chest,outline}=podium;
  const X=u=>406+unit*u,Y=d=>zero-unit*(d-front),draw=([u,d])=>[X(u),Y(d)];
  const boxes=chest?.boxes??[],left=-sofa.width/2,right=-left;
  label(54,225,t('Стол разложен. Пунктиром показана зона движения створок.','Table unfolded. Dashes mark the travel of the two leaves.'),18,muted);
  for(const bay of bays)shape(bay.outline.map(draw),ash,wood,1.5);
  for(const [i,m] of boxes.entries()){
   shape(outline(m.box).map(draw),paper,wood,1.6,'',`data-hatch="${i+1}" `);
   centered(X((m.l+m.r)/2),Y((m.front+m.rear)/2)+5,'H'+(i+1),14,wood,true);
  }
  for(const [i,m] of bases.entries()){
   shape(m.outline.map(draw),foam,green,1.7,'',`data-base="${i+1}" `);
   centered(X((i-1)*pitch),zero+27,'T'+(i+1),17,green,true);
  }
  for(const [i,m] of seats.entries()){
   shape(m.outline.map(draw),foam,green,2,'',`data-cell="${i+1}" `);
   centered(X(m.x),Y(m.d)+5,'+'+mm(m.top),14,green,true);
  }
  shape(outline(q.mount).map(draw),wood,wood,1);
  for(const [i,m] of leaves.entries()){
   shape(m.outline.map(draw),ash,wood,1.8,'',`data-leaf="${i+1}" `);
   centered(X(0),Y(-TABLE.axisZ-(i+.5)*TABLE.leaf)+6,'F'+(i+1),17,wood,true);
  }
  shape(outline(q.sweep).map(draw),'none',ink,1.6,'6 4');
  depth(X(left)-28,Y(back),zero,mm(BASE.depth));
  dim(X(left),X(right),579,mm(sofa.width));
  const cols=[54,196,354,568];
  row(cols,647,t(['Модуль','Деталь','Габариты','Отметка'],['Module','Part','Dimensions','Level']),true);
  row(cols,684,['T1 – T3',t('Кассета','Bay'),dims([pitch-BASE.gap,BASE.depth,BASE.top]),t('Верх +','Top +')+mm(q.top)]);
  row(cols,718,['F1 – F2',t('Створка','Leaf'),dims([TABLE.width,TABLE.leaf]),t('Ось +','Pivot +')+mm(TABLE.axisY)]);
  if(boxes.length){
   row(cols,752,['H1'+(boxes.length>1?' – H'+boxes.length:''),t('Короба','Chests'),
    chest.litres+t(' л внутри',' L clear'),t('Верх +','Top +')+mm(chest.cap)]);
   const widths=boxes.map(m=>dims([m.w,m.d]));
   label(54,796,t('Внутри Ш × Г','Clear W × D')+'     '+widths.join('    /    '),17,wood,true);
   label(54,824,t('Высота внутри ','Clear height ')+mm(boxes[0].h)+t('   ·   Доступ сверху','   ·   Top access'),17,muted);
  }
  label(54,865,t('Шаг кассет ','Bay pitch ')+mm(pitch)+t('   ·   Отступы по ','   ·   Side allowance ')+mm(BASE.inset)+
   t('   ·   Зазоры ','   ·   Joints ')+mm(BASE.gap),18,ink,true);
  label(54,901,t('Стол в плане ','Open table ')+dims(q.table.slice(0,2))+t('   ·   Верх +','   ·   Top +')+mm(q.table[2]));
  label(54,937,t('Соты × 3   ·   диаметр ','3 cells   ·   diameter ')+mm(podium.radius*2)+t('   ·   уровни сидений ', '   ·   seat levels ')+pair(seats.map(s=>s.top)),18,muted);
  label(54,966,t('Размер створки дан по осям. Зазор в стыке ','Leaf dimensions are nominal. Joint gap ')+mm(TABLE.gap),18,muted);
 }else if(plan.best?.classic){
  const {seats,arms}=classicLayout(sofa);
  const X=u=>406+unit*u,Y=d=>zero-unit*d;
  label(54,225,t('Съёмные подлокотники. Спинки откидываются для доступа к нише.','Lift-off arms. Fold the backs to reach the wall chest.'),18,muted);
  for(const [i,m] of [...seats,...arms].entries()){
   const arm=i>=seats.length,[a,b]=m.back;
   shape([[X(m.l),zero],[X(m.r),zero],[X(m.r),Y(b)],[X(m.l),Y(a)]],arm?ash:foam,green,2,'',`data-classic="${i+1}" `);
   if(!arm)line(X(m.l),Y(a-.16),X(m.r),Y(b-.16),green,2);
   centered(X((m.l+m.r)/2),Y(Math.min(a,b)*.41)+6,arm?'A':'S'+(i+1),17,green,true);
  }
  dim(X(-sofa.width/2),X(sofa.width/2),579,mm(sofa.width));
  const cols=[54,206,356,565];
  row(cols,647,t(['Деталь','Ширина','Глубины','Верх'],['Part','Width','Depths','Top']),true);
  seats.forEach((s,i)=>row(cols,689+i*35,['S'+(i+1),mm(s.width),pair(s.back),'432']));
  arms.forEach((s,i)=>row(cols,778+i*35,['A'+(i+1),mm(s.width),pair(s.back),'616']));
  label(54,882,t('Спинка   +846   ·   Сиденье   +432','Back +846   ·   Seat +432'),20,green,true);
  label(54,928,t('Глубины указаны в крайних точках опоры слева и справа.','Depths at the left and right ends of the support chord.'),17,muted);
  if(plan.best.chestLitres)label(54,959,t('Бельё за спинками   ·   ','Behind the backs   ·   ')+plan.best.chestLitres+t(' л',' L'),17,muted);
 }else if(modules.length){
  label(54,225,t('Контур подушек. Пунктиром показан просвет выдвинутого ящика.','Cushion outlines. Dashes mark the inside of each open drawer.'),18,muted);
  const X=u=>406+unit*u,Y=d=>zero-unit*d;
  const left=modules[0].l,right=modules.at(-1).r;
  const travel=.295; // setSofa, in space-sectional.js
  for(const [i,m] of modules.entries()){
   const mid=(m.l+m.r)/2,[width,d]=m.drawer;
   shape(m.outline.map(([u,v])=>[X(u),Y(v)]),foam,green,2,'',`data-seat="${i+1}" `);
   centered(X(mid),Y(Math.min(...m.back)*.58)+6,'S'+(i+1),19,green,true);
   const v=.267-travel;
   rect(X(mid-width/2),X(mid+width/2),Y(v+d/2),Y(v-d/2),'none',green,1.7,'7 5');
   if(i)line(X(m.l),zero+7,X(m.l),579,rule,1,'4 4');
  }
  line(X(left)-10,zero,X(right)+10,zero,muted,1,'4 4');
  depth(X(left)-28,Y(modules[0].back[0]),zero,mm(modules[0].back[0]));
  dim(X(left),X(right),579,mm(sofa.width));
  const cols=[54,145,270,500];
  row(cols,647,t(['Модуль','Шаг','Глубина слева / справа','Ящик внутри   Ш × Г × В'],
   ['Unit','Pitch','Depth left / right','Clear drawer   W × D × H']),true);
  const step=Math.min(34,136/Math.max(1,modules.length-1));
  modules.forEach((m,i)=>row(cols,684+i*step,['S'+(i+1),mm(m.width),pair(m.back),dims(m.drawer)]));
  const first=modules[0].outline,edge=mm(first[1][0]-first[0][0]);
  label(54,865,t('Фаски подушек ','Cushion corners ')+edge+' × '+edge+t('   ·   Отступ от передней оси ','   ·   Front datum offset ')+mm(first[1][1]),18,ink,true);
  label(54,901,t('Ход ящика ','Drawer travel ')+mm(travel)+t('   ·   Боковины 18   ·   Направляющие по 13','   ·   Side panels 18   ·   Runners 13 per side'));
  label(54,937,t('Замерьте глубину от передней оси до спинки на каждой границе.','Check back depths from the front datum at each module joint.'),18,muted);
  label(54,966,t('Разметьте общую длину, затем делите её на равные шаги.','Mark the total length first, then divide it into equal pitches.'),18,muted);
 }else label(54,245,t('В этом варианте нет дивана.','No sofa in this layout.'),20,muted);
 if(cab){
  const {l,r,front,bays,levels,tray}=cab,low=levels[0],high=levels.at(-1);
  const X=u=>1194+unit*u,Y=v=>zero+unit*(v-front);
  const profile=(level,fill,color,dash='')=>shape(level.contour.map(([u,v])=>[X(u),Y(v)]),
   fill,color,2,dash,`data-level="${mm(level.y)}" `);
  line(842,219,875,219,wood,3);
  label(886,225,t('Скат на +','Lining at +')+mm(low.y),18,wood);
  line(1066,219,1100,219,green,2,'6 4');
  label(1110,225,t('Скат на +','Lining at +')+mm(high.y),18,green);
  label(1546,225,t('Высота ','Height ')+mm(w.height),18,ink,true,'end');
  profile(low,ash,wood);
  for(const bay of bays){
   const a=bay.x-bay.w/2,b=bay.x+bay.w/2;
   for(const u of [a,b]){
    const end=spanAt(low.contour,0,u)?.[0];
    if(end!=null)line(X(u),Y(end),X(u),zero,wood,1.3);
   }
   centered(X(bay.x),Y(front*.43),mm(bay.w),18,wood,true);
  }
  profile(high,'none',green,'7 5');
  line(X(l),zero,X(r),zero,ink,3);
  if(tray){
   const z=tray.z+tray.travel;
   rect(X(tray.x-tray.w/2),X(tray.x+tray.w/2),Y(z-tray.d),Y(z),'none',wood,2,'6 4');
  }
  const station=['A',t('Ц','C'),'B'];
  for(const [i,u] of [l,0,r].entries()){
   const x=X(u);
   line(x,zero+4,x,zero-11,ink,1.5);
   centered(x+(i===0?-15:i===2?15:0),zero+27,station[i],17,ink,true);
  }
  depth(X(l)-28,Y(0),zero,mm(front));
  line(X(l)-3,Y(0),X(r),Y(0),wood,1,'4 4');
  dim(X(l),X(r),579,mm(r-l));
  const cols=[842,1032,1220,1408];
  row(cols,647,t(['Отметка полки','Глубина A','По центру','Глубина B'],
   ['Shelf level','Depth A','Centre','Depth B']),true);
  levels.forEach(({y,depths},i)=>row(cols,684+i*34,['+'+mm(y),...depths.map(mm)]));
  label(842,865,t('Глубина от фасада до обшивки. Внутри секций указана ширина.','Depth to lining from the front. Bay labels show clear widths.'),18,ink,true);
  if(tray){
   label(842,901,(tray.fold?t('Откидная полка ','Drop leaf '):t('Лоток ','Tray '))+dims([tray.w,tray.d,tray.h])+
    (tray.fold?t('   ·   Доска ','   ·   Leaf '):t('   ·   Ход ','   ·   Travel '))+mm(tray.travel)+
    t('   ·   Выступ за фасад ','   ·   Beyond front ')+mm(tray.clear[3]-front));
  }
  const end=u=>pair(cabinetPoint(w.pose,u,front));
  label(842,937,t('Фасад в плане   X / Z','Front in plan   X / Z')+'      A   '+end(l)+'       B   '+end(r),18,muted);
  const angle=Math.round(Math.asin(Math.abs(Math.cos(w.pose.yaw)))*180/Math.PI);
  label(842,966,t('От центра купола. X вправо, Z вниз. Угол AB к оси Z ','From dome centre. X right, Z down. AB angle to Z ')+angle+'°',18,muted);
 }else label(842,245,w?t('Профиль ската недоступен.','Lining profile unavailable.'):
  t('В этом варианте нет шкафа.','No wardrobe in this layout.'),20,muted);
 line(54,991,1546,991,ink,2);
 label(54,1034,t('Габаритная схема. Это не готовый раскрой.','Dimension study. This is not a cutting list.'),22,ink,true);
 label(54,1069,t('Проверьте фурнитуру, допуски и скат на месте. Снимите шаблон для каждой высоты.','Verify hardware, tolerances and roof slope on site. Take a template at each height.'),18,muted);
 const start=1546-50*px;
 line(start,1042,1546,1042,ink,2);
 for(let i=0;i<=5;i++)line(start+10*px*i,1042,start+10*px*i,1031,ink,1.5);
 centered((start+1546)/2,1070,t('50 мм при печати 100%','50 mm at 100% print size'),17,muted);
 add('</svg>');
 return out.join('\n');
}
