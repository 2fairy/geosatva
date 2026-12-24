import {purposes,activities,plantings,poolModes} from './space-use.js';
import {saunaLocal} from './space-sauna-plan.js';
import {canopyBudget} from './space-canopy.js';
import {icon} from './ui-icons.js';

export function spaceSection(key,glyph,title,hint='',open=false){
 return '<details class="space-section" data-section="'+key+'"'+(open?' open':'')+'><summary>'+
  icon(glyph)+'<strong>'+title+'</strong><span>'+hint+'</span></summary>';
}

// Keep the select as the visible control. In particular, changing a value
// while the next room is being fitted must update the caption immediately.
export function spaceSelect(t,opt){
 return (title,key,values,value=opt[key])=>{
  const valid=values.some(([id])=>id===value);
  const fixed=valid&&values.length===1&&['people','guests','places'].includes(key);
  const fallback=valid?'':'<option disabled selected value="">'+
   (values.length?t('Выбрать','Choose'):t('Нет мест','No room'))+'</option>';
  return '<label class="space-choice"><span>'+title+'</span><select name="'+key+'"'+
   (values.length&&!fixed?'':' disabled')+'>'+fallback+
   values.map(([id,text])=>'<option value="'+id+'"'+(value===id?' selected':'')+'>'+text+'</option>').join('')+'</select></label>';
 };
}

export function purposePanel({t,plan,opt,select,mixing}){
 const day=opt.purpose!=='home',empty=opt.purpose==='empty',pair=!!plan.pair||plan.error==='pair';
 const labels=k=>t(...purposes[k]);
 let primary=select(t('Назначение','Use'),'purpose',Object.keys(purposes).map(k=>[k,labels(k)]));
 let cover='',garden='',mix='';
 if(!pair||opt.cover!=='panels')cover=select(t('Оболочка','Cover'),'cover',[
  ['panels',t('Панели','Panels')],['canvas',t('Тент · ткань','Tent · canvas')],['film',t('Тент · плёнка','Tent · film')]]);
 if(opt.purpose==='pool'){
  primary+=select(t('Чаша','Basin'),'poolMode',Object.entries(poolModes).map(([id,label])=>[id,t(...label)]));
  if(opt.poolMode!=='plunge')primary+=select(t('Глубина воды','Water depth'),'poolDepth',[[.91,t('91 см','91 cm')],[1.26,t('126 см','126 cm')]]);
  cover='<p>'+t('Только панели. Для влажного зала нужны расчёт ограждений, осушение и вентиляция.',
    'Panels only. Moisture control, ventilation and envelope design are required.')+'</p>';
 }
 if(empty||opt.purpose==='pool')return {primary,cover,mix,garden,screens:''};
 mix=zoneChoices(t,opt,pair,mixing);
 if(day||pair&&opt.mix.length>0){
  const botanical=(day?opt.purpose:opt.mix[0])==='garden';
  const unit=botanical?t('Острова','Islands'):t('Места','Places');
  const choices=plan.presets?.places??[plan.totals?.places??plan.best?.places].filter(n=>n>0&&n<=6);
  primary+=select(unit,'places',choices.map(n=>[n,n]));
 }
 if(opt.purpose==='garden'||opt.mix.includes('garden')){
  garden+=select(t('Растения','Plants'),'planting',Object.entries(plantings).map(([id,name])=>[id,t(...name)]));
 }
 if(opt.purpose==='garden'||pair&&opt.mix[0]==='garden'){
  garden+=select(t('Ярусы','Tiers'),'trellis',[
   ['auto',t('По своду','Follow the dome')],['single',t('Один ярус','Single tier')],
   ['off',t('Только на полу','Floor only')]]);
 }
 const screens=select(t('Перегородки','Dividers'),'screens',[['auto',t('По площади','By size')],['private',t('Если поместятся','Where possible')],['open',t('Нет','None')]]);
 return {primary,cover,mix,garden,screens};
}

export function useSummary({t,plan,opt,row,sq,fmt,section=spaceSection}){
 const c=plan.best,annex=plan.annex?.best,day=c.activity;
 const text=k=>t(...purposes[k]);
 const label=(title)=>'<h3>'+title+'</h3>';
 const info=message=>'<p class="space-limit" role="status">'+message+'</p>';
 const report=(room,caption,key)=>{
  const {best:v,settings}=room;
  let html='';
  const k=room.programme?.purpose??settings.purpose,count=room.programme?.requested??settings.places;
  if(v.activity&&k!=='empty'&&(plan.pair||k==='pool'||v.unplaced||v.places!==count)){
   html+=row((k==='pool'?t(...poolModes[opt.poolMode]):text(k))+(k==='garden'?t(' · острова',' · islands'):t(' · места',' · places')),v.places+t(' из ',' of ')+count);
   if(v.unplaced)html+=info(t('Не поместилось','Shortfall')+' · '+v.unplaced);
  }
  if(k==='pool'&&!v.pool)html+=info(t('Нет места с проходами. Выберите меньшую чашу или увеличьте купол.','No fit with clear paths. Select a smaller pool or enlarge the dome.'));
  const lid=v.sauna&&saunaLocal(v.sauna).ceiling;
  if(v.pool)html+=section('basin-'+key,'drop',v.sauna?t('Чаша и парная','Basin and sauna'):t('Размеры чаши','Basin dimensions'),sq(v.pool.waterArea))+
   row(t('По вершинам','Across corners'),fmt(v.pool.diameter)+t(' м',' m'))+
   row(t('По граням','Across flats'),fmt(v.pool.across)+t(' м',' m'))+
   row(t('Зеркало воды','Water surface'),sq(v.pool.waterArea))+
   row(t('Глубина воды','Water depth'),Math.round(100*v.pool.waterDepth)+t(' см',' cm'))+
   row(t('Вода без людей','Unoccupied volume'),v.pool.litres+t(' л',' L'))+
   (v.sauna?row(t('Парная','Sauna'),sq(v.sauna.area??v.sauna.w*v.sauna.d))+
    (lid?row(t('Под потолком','Below ceiling'),fmt(lid.volume)+t(' м³',' m³'))+
     row(t('Над потолком','Above ceiling'),fmt(lid.above)+t(' м³',' m³')):'')+
    (v.sauna.glassArea?row(t('Стекло перегородки','Partition glass'),sq(v.sauna.glassArea)):''):'')+
   (v.lounger?row(t('Длина лежака','Lounger length'),fmt(v.lounger.length)+t(' м',' m')):'')+'</details>'+
   info(t('Эскиз. Основание, нагрузки, гидроизоляция и инженерные системы не рассчитаны.','Concept only. Foundation, loads, waterproofing and services have not been verified.'));
  const uses=[...new Set(v.items?.filter(q=>q.kind==='station'&&q.purpose!==k).map(q=>q.purpose))];
  for(const id of uses)html+=row(text(id)+(id==='garden'?t(' · острова',' · islands'):t(' · места',' · places')),v.items.filter(q=>q.kind==='station'&&q.purpose===id).reduce((s,q)=>s+(q.seats||1),0));
  if(v.absent?.length)html+=info(t('Без отдельного места','No full station')+' · '+v.absent.map(text).join(', '));
  if(v.gantry){
   const g=v.gantry;
   html+=section('gantry-'+key,'hexa',t('Сад под сводом','Overhead garden'),sq(g.plantArea))+
    row(t('Ярусы · лотки','Tiers · trays'),g.rings.length+' · '+g.trays.length)+
    row(t('Площадь лотков','Tray footprint'),sq(g.plantArea))+
    row(t('Под растениями','Clear below plants'),fmt(g.clearance)+t(' м',' m'))+
    row(t('Опоры на полу','Masts on floor'),g.feet.length+' · '+sq(g.footArea));
   if(g.daylight)html+=row(t('Лотки под стеклом','Trays below glass'),Math.round(g.daylight.fraction*100)+' %')+
    '<p>'+t('По вертикальной проекции, без учёта затенения.','Vertical projection, before shading.')+'</p>';
   html+='</details>';
  }else if(v.activity&&k==='garden'&&opt.trellis!=='off'){
   html+=info(t('Мосты не помещаются с проходами. Оставлены напольные посадки.',
    'No bridge fits with the aisles clear. Floor planting retained.'));
  }
  if(v.dividers)html+=row(t('Ширмы','Screens'),v.dividers);
  else if(opt.screens==='private'&&!room.pair&&k!=='empty'&&k!=='pool')html+=info(t('Для ширмы нет места с проходом.','No clearance for a screen.'));
  return html&&caption?label(caption)+html:html;
 };
 let html='';
 if(day&&opt.purpose!=='empty'||c.items?.length||c.absent?.length||(!plan.pair&&opt.screens==='private'))html+=report(plan,plan.pair?t('Первый купол','First dome'):'','main');
 if(annex?.activity)html+=report(plan.annex,t('Второй купол','Second dome'),'annex');
 if(day){
  const total=plan.totals;
  html+=section('space','model',t('Площадь и проходы','Area & access'),sq(total?.floor??plan.shell.area))+
   row(t('Весь пол','Floor'),sq(total?.floor??plan.shell.area))+
   row(t('Пол от 2 м','Floor ≥ 2 m'),sq(total?.standing??plan.standingArea))+
   row(t('Доступно по проходу','Reachable'),sq(total?.reachable??c.walk.reachable))+
   row(t('Замкнутые участки','Enclosed pockets'),sq(c.walk.enclosed+(annex?.walk.enclosed??0)));
  if(plan.pair)html+=row(t('Переход','Connection'),fmt(plan.pair.seam.routeWidth)+' × '+fmt(plan.pair.seam.height)+t(' м',' m'));
  if(!plan.canopy)html+=row(t('Остекление','Glazing'),sq(plan.windows.area));
  html+='</details>';
  if(plan.canopy)html+=section('canopy','dome',t('Материалы тента','Tent materials'),sq(plan.canopy.area))+
   canopyPanel({plan,opt,t,row,fmt,sq})+'</details>';
 }
 return html;
}

export function tentPrice(a,opt,t){
 const b=canopyBudget(a,opt);
 return b.complete?b.total.toLocaleString(t('ru-RU','en-US'),{maximumFractionDigits:2})+' ₽':'—';
}
function canopyPanel({plan,opt,t,row,fmt,sq}){
 const a=plan.canopy;
 const field=(title,k)=>'<label>'+title+'<input type="number" step="0.01" min="0" max="10000000" placeholder="—" name="'+k+'" value="'+(opt[k]||'')+'"></label>';
 return row(t('Рёбра и проём','Ribs and portal'),a.bars.length+' · '+fmt(a.length)+t(' м',' m'))+
  row(t('Покрытие с дверью','Skin incl. door'),sq(a.area))+
  row(t('В том числе полотно','Door flap included'),sq(a.flap))+
  row(t('Молния','Zip length'),fmt(a.seal)+t(' м',' m'))+
  '<h3>'+t('Стоимость','Cost')+'</h3>'+
  field(t('Ребро, ₽/м','Rib, ₽/m'),'ribRate')+
  field(t('Покрытие, ₽/м²','Cover, ₽/m²'),'skinRate')+
  field(t('Фурнитура двери, ₽','Door hardware, ₽'),'doorRate')+
  row(t('По трём позициям','Three items'),'<output data-tent-total>'+tentPrice(a,opt,t)+'</output>')+
  '<button type="button" class="space-action" data-canopy>'+t('Ведомость тента · CSV','Tent quantities · CSV')+'</button>'+
  '<p>'+t('Без припусков, узлов, креплений, подготовки грунта и работ. PDF и SKP включают тент без мебели.',
   'Excludes seam allowances, joints, anchors, levelling and labour. PDF and SKP show the tent without furnishings.')+'</p>';
}

export function canopyCSV(a,opt,t){
 const b=canopyBudget(a,opt),num=v=>v.toFixed(3).replace('.',t(',','.'));
 const money=v=>v.toFixed(2).replace('.',t(',','.'));
 const row=(name,unit,quantity,rate,cost)=>[name,unit,num(quantity),rate?money(rate):'',rate?money(cost):''];
 const lines=[
  [t('Тент · только указанные материалы','Tent · listed materials only'),t('Ед.','Unit'),t('Количество','Quantity'),t('Ставка, ₽','Rate, ₽'),t('Стоимость, ₽','Cost, ₽')],
  row(t('Рёбра с проёмом','Ribs with portal'),t('м','m'),a.length,opt.ribRate,b.frame),
  row(a.cover==='film'?t('Плёнка с дверью','Film incl. door'):t('Ткань с дверью','Canvas incl. door'),t('м²','m²'),a.area,opt.skinRate,b.skin),
  row(t('Фурнитура двери','Door hardware'),t('компл.','set'),1,opt.doorRate,b.door),
  [t('По трём позициям','Three items'),'','','',b.complete?money(b.total):''],
  [t('Без припусков, узлов, креплений, подготовки площадки и монтажа','Excludes allowances, joints, anchors, levelling and installation')],[],
  [t('Отрезок','Member'),t('Тип','Type'),t('Длина по оси, мм','Axis length, mm')],
  ...a.bars.map(({length,edge},i)=>[i+1,edge?t('Проём','Portal'):t('Ребро','Rib'),Math.round(length*1000)])
 ];
 return '\ufeff'+lines.map(r=>r.join(';')).join('\r\n')+'\r\n';
}

export function zoneChoices(t,opt,pair,mixing){
 const labels=k=>t(...purposes[k]);
 let mix='';
 const extra=pair?t('Во втором куполе','In the second dome'):t('Доп. зоны','Extra zones');
 mix='<details class="space-mix"'+(mixing?' open':'')+'><summary>'+
  (opt.mix.length?extra:t('Добавить зону','Add a zone'))+'<span>'+opt.mix.map(labels).join(' + ')+'</span></summary>'+
  '<p>'+ (pair?t('До двух зон во втором куполе','Up to two zones in the second dome'):t('Выберите до двух зон','Choose up to two zones'))+'</p><div>';
 for(const id of activities.filter(id=>id!==opt.purpose)){
  const on=opt.mix.includes(id);
  mix+='<button type="button" data-mix="'+id+'" aria-pressed="'+on+'"'+(!on&&opt.mix.length===2?' disabled':'')+'>'+labels(id)+'</button>';
 }
 mix+='</div></details>';
 return mix;
}
