import {area} from './space-contours.js';
import {spaceResources} from './space-resources.js';

// These are scenarios for comparing disposal arrangements, not a vessel
// specification. No sewer is inferred from the source of drinking water.
// Places/seats in a visitor space are not daily occupancy.
export function wastewater(opt){
 if(opt.sewage!=='wc'&&opt.sewage!=='combined')return null;
 const daily=opt.sewage==='wc'?opt.flushes*opt.flushSize:
  opt.purpose==='home'?spaceResources(opt).peakDailyLitres:opt.wasteDaily;
 return daily>0?{daily,period:daily*opt.pumpingDays}:{daily:null,period:null};
}

export function drainagePanel({t,plan,opt,row,section,select}){
 const c=plan.best,room=c?.publicWC;
 if(!room&&!c?.bath&&!c?.familyBath){
  if(c?.wcStatus!=='no-fit')return '';
  if(c.pool&&opt.poolMode==='basin')return '<p class="space-limit" role="status">'+
    t('Санузел не поместился без перекрытия прохода. Попробуйте меньшую чашу с парной.','A WC would block the aisle. Try the smaller pool with a sauna.')+'</p>';
  return '<p class="space-limit" role="status">'+t('Санузел не поместился. Измените планировку или увеличьте купол.','No space for a WC. Change the layout or enlarge the dome.')+'</p>';
 }
 const options=[
  ['pending',t('По участку','Site dependent')],['network',t('Общая сеть','Public sewer')],
  ['wc',t('Бак для WC','WC holding tank')],['combined',t('Общий бак','Shared holding tank')]
 ];
 const wc=opt.sewage==='wc',house=opt.purpose==='home';
 const litres=n=>n+t(' л',' L');
 const size=n=>Math.round(n*100);
 const note=s=>'<p>'+s+'</p>';
 const input=(key,title,max,allowBlank=false)=>'<label>'+title+
  '<input type="number" step="1" inputmode="numeric" name="'+key+'" min="1" max="'+max+
  '" value="'+(allowBlank&&!opt[key]?'':opt[key])+'" placeholder="—"></label>';
 const hint=options.find(([id])=>id===opt.sewage)?.[1]??'';
 let html=section('drainage','drop',room?t('Санузел и стоки','WC and drainage'):t('Стоки','Drainage'),hint);
 if(room)html+=row(t('WC с раковиной','WC with hand basin'),size(room.w)+' × '+size(room.d)+t(' см',' cm'))+
  row(t('Проём двери','Door opening'),size(room.door.width)+t(' см',' cm'));
 if(room?.serviceShape?.length){
  const n=area(room.serviceShape).toFixed(2);
  html+=row(t('Ниша вдоль стены','Fitted wall recess'),t(n.replace('.',',')+' м²',n+' m²'));
 }
 html+=select(t('Отвод','Destination'),'sewage',options);
 const estimate=wastewater(opt);
 if(!estimate){
  html+=note(opt.sewage==='network'?
   t('Выпуск под полом. Место и отметку подключения нужно уточнить у владельца сети.','Underfloor outlet. Confirm the connection point and level with the utility.') :
   t('Выпуск под полом. При отсутствии сети можно рассмотреть герметичный накопитель на участке.','Underfloor outlet. A sealed outdoor holding tank is an option if a sewer is unavailable.'));
 }else{
  html+=input('pumpingDays',t('Дней между откачками','Days between collections'),180);
  if(wc){
   html+=input('flushes',t('Смывов за сутки, всего','Total flushes per day'),10000,true)+
    input('flushSize',t('Литров за смыв','Litres per flush'),12);
  }else if(house){
   html+=row(t('Вода в сутки с гостями','Daily water with guests'),litres(estimate.daily))+
    note(t('Расход взят из «Запасов». Для оценки считаем, что вся бытовая вода уходит в сток.','Based on Supplies. This estimate assumes all domestic water drains to the tank.'));
  }else html+=input('wasteDaily',t('Бытовые стоки, л в сутки','Domestic wastewater, L/day'),100000,true);
  if(estimate.period!==null)html+=row(wc?t('Вода на смыв за период','Flush water per interval'):
    t('Стоки за период','Wastewater per interval'),litres(estimate.period));
  if(wc)html+=note(t('Здесь учтена только вода на смыв. Воду из раковины и душа отводят отдельно.','Only flush water is counted. Basin and shower water need a separate drain.'));
  if(c.pool)html+=note(t('Слив бассейна в оценку не входит.','Pool drainage needs a separate design.'));
  html+=note(t('Объём бака подбирают отдельно. На участке нужны доступ для откачки и вентиляция.','Size the tank separately. Allow outdoor access for collection and ventilation.'));
 }
 return html+'<div data-drainage-plan></div></details>';
}

// Mount only when the disclosure is opened. The same floor polygon, pile
// projections and fixture positions feed the downloadable engineering sheet.
export function drainageSketch(q,t,plan){
 if(!q||!q.floor.length)return '';
 if(q.issues.length)return '<p role="status">'+(
  q.issues.includes('supports')?t('Для трассы нужен план опор.','A support plan is needed to trace the line.'):
  q.issues.some(k=>k.endsWith('-drop'))?t('Нужна другая точка спуска через перекрытие.','Review the point where the pipe crosses the floor.'):
  q.issues.some(k=>k.endsWith('-support'))?t('Под прибором опора. Нужно уточнить выпуск.','A support is below a fixture. Review the outlet.'):
  t('Свободный путь под полом пока не найден.','No clear underfloor path has been found.'))+'</p>';
 const xs=q.floor.map(p=>p[0]),zs=q.floor.map(p=>p[1]);
 const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,d=Math.max(...zs)-z;
 const k=148/Math.max(w,d);
 const at=([u,v])=>[(90+(u-x-w/2)*k).toFixed(2),(90+(v-z-d/2)*k).toFixed(2)];
 const points=ring=>ring.map(at).join(' ');
 const dot=(p,r,fill='currentColor')=>{
  const [u,v]=at(p);
  return `<circle cx="${u}" cy="${v}" r="${r}" fill="${fill}"/>`;
 };
 const run=(path,key)=>`<polyline data-drain="${key}" points="${points(path)}"/>`;
 const title=q.basin?t('Унитаз и раковина','WC and basin'):t('Только унитаз','WC only');
 const label=t('Эскиз выпуска до края пола','Proposed outlet to the floor edge');
 const c=plan?.best,f=c?.familyBath;
 const rooms=f?[f.hallShape,...f.wings.map(wing=>wing.shape)]:[c?.publicWC?.builtInShape??c?.publicWC?.shape??c?.bathShape];
 const zone=ring=>`<polygon points="${points(ring.map(p=>plan.shell.world(...p)))}" fill="currentColor" opacity=".14"/>`;
 return `<figure class="drainage-figure">
  <svg viewBox="0 0 180 180" role="img" aria-label="${label} · ${title}">
   <polygon points="${points(q.floor)}" stroke="currentColor" stroke-opacity=".68" stroke-width="1.3" fill="none"/>
   ${rooms.filter(Boolean).map(zone).join('')}${c?.pool?.sunken?zone(c.pool.outer):''}
   <g opacity=".43">${q.supports.map(o=>dot([o.x,o.z],Math.max(1.7,o.radius*k))).join('')}</g>
   <g stroke="var(--accent)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none">
    ${run(q.route,'wc')}${q.basin?run(q.branch,'branch'):''}
   </g>
   <polyline points="${points([q.wc,q.drop])}" fill="none" stroke="currentColor" stroke-width="1.3"/>
   ${dot(q.wc,2)}${dot(q.drop,2.4)}${q.basin?dot(q.basin,2.4):''}${dot(q.exit,3.9,'var(--accent)')}
  </svg>
  <figcaption>${title}<span>${label}</span></figcaption>
 </figure>`;
}
