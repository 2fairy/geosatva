import {amounts,bill} from './project-budget.js';

// Estimates per measured unit, in person-minutes. These are editable planning
// assumptions, not time sheets. See docs/material-prices-2026-12-17.md.
const hour=1500;
export function workRows(s){
 const rows=[];
 function work(key,count,unit,minutes,ru,en,section='workshop'){
  if(!Number.isFinite(count)||count<=0)return;
  const scale=unit==='m²'?100:unit==='m'?1000:1;
  const quantity=Math.round(count*scale*(1+Number.EPSILON))/scale;
  if(!quantity)return;
  rows.push({key,section,quantity,unit,ru,en,rate:minutes*hour/60,
   spec:minutes+' мин/'+({pcs:'шт.',set:'компл.',m:'м','m²':'м²'}[unit])+' при 1 500 ₽/ч',
   specEn:minutes+' min/'+(unit==='pcs'?'pc':unit)+' at 1,500 ₽/h'});
 }
 if(s.cover==='panels'){
  const cells=s.opaqueCount+s.glassCount;
  work('setup',s.parts,'set',720,'Шаблоны и настройка станков','Templates and machine setup');
  work('cut',s.ribCount+(s.postCount??0),'pcs',18,'Раскрой и сверление каркаса','Cut and drill frame members');
  work('portalFit',s.entryCount,'pcs',30,'Подгонка деталей входа','Shape entrance pieces');
  work('skin',s.opaqueArea+(s.entrySkinArea??0),'m²',30,'Раскрой и гибка металла','Cut and fold sheet metal');
  work('plywood',s.liningArea,'m²',15,'Раскрой обшивки','Cut the lining');
  work('cell',s.opaqueCount,'pcs',150,'Сборка глухих панелей','Assemble solid panels');
  work('glaze',s.glassCount,'pcs',90,'Установка окон в панели','Fit framed windows into panels');
  work('pack',cells,'pcs',30,'Проверка, маркировка и упаковка','Check, label and pack panels');
  work('mount',cells,'pcs',120,'Подъём и стыковка панелей','Lift and join panels','installation');
  work('seal',s.ribLength,'m',30,'Герметизация стыков','Seal joints','installation');
 }else{
  // Canopy bars already include the portal and the cover includes the flap.
  work('tube',s.ribCount,'pcs',8,'Подготовка рёбер и входа','Prepare ribs and entrance');
  work('sew',s.coverArea,'m²',s.cover==='film'?8:18,'Раскрой и соединение полотен','Cut and join cover sheets');
  work('zip',s.zipLength,'m',20,'Вшивание молнии','Fit flap zipper');
  work('bundle',s.parts,'set',180,'Проверка, маркировка и упаковка','Check, label and pack kit');
  work('mount',s.ribCount,'pcs',6,'Сборка каркаса','Assemble frame','installation');
  work('tension',s.coverArea,'m²',12,'Натяжение покрытия','Tension cover','installation');
 }
 return rows;
}

// Only the dome leaves the workshop. Separate raw base and deck supplies
// belong to the site budget. Freight is added once, outside this function.
const site=new Set(['pile','joists','floor','insulation','screed','deck']);
export function quote(rows,prices={},mount=false){
 const {lines}=amounts(rows,prices);
 const active=row=>mount||row.section!=='installation';
 function sum(include){
  let total=0;
  for(let i=0;i<rows.length;i++){
   if(!include(rows[i]))continue;
   if(lines[i]==null)return null;
   total+=lines[i];
  }
  return Number.isSafeInteger(total)?total:null;
 }
 const selected=rows.filter(active);
 return {lines,selected,missing:rows.filter((row,i)=>active(row)&&lines[i]==null).length,
  materials:sum(r=>!r.section),
  workshop:sum(r=>r.section==='workshop'),
  installation:sum(r=>r.section==='installation'),
  kit:sum(r=>!site.has(r.key)&&r.section!=='installation'),
  subtotal:sum(active)};
}

export function kitExample(stats){
 const {kit,installation}=quote([...bill(stats),...workRows(stats)]);
 if(kit==null||installation==null||stats.missingBodies)throw Error('Incomplete kit estimate');
 return {family:stats.system,kit,mounted:kit+installation,
  width:+stats.width.toFixed(2),depth:+stats.depth.toFixed(2),cover:stats.cover};
}
