import {bottomFridge} from './space-counter-run.js';
import {utilityStudy} from './space-utility-plan.js';
import {spaceResources} from './space-resources.js';

const options=values=>values.map(n=>[n,n]);
export function householdChoices({t,plan,select,opt}){
 const c=plan?.best;
 const residents=plan.presets?.residents??(c?Array.from({length:c.permanent+(plan.annex?.capacity??0)},(_,i)=>i+1):[]);
 const guests=plan.presets?.guests??(c?.sofaBed?[0,1]:[0]);
 const pair=plan.pair&&!plan.annex?.best?.activity?select(t('Второй купол','Second dome'),'second',[
  ['sleep',t('Спальня','Bedroom')],['kids',t('Детская','Kids’ room')],['work',t('Кабинет','Study')],['living',t('Гостиная','Living room')]]):'';
 return '<div class="household">'+select(t('Жильцы','Residents'),'people',options(residents))+
  select(t('Гости','Guests'),'guests',options(guests))+'</div>'+pair;
}

export function householdPanel({t,plan,opt,row,select,fmt,mode}){
 const c=plan.best,need=spaceResources(opt);
 const extra=plan.annex?.capacity??0;
 const full=c.permanent+extra,maximum=full+(c.sofaBed?1:0);
 const missing=Math.max(0,opt.people-full,need.peakPeople-maximum);
 const storage=c.storageLitres+(plan.annex?.storageLitres??0);
 const water=v=>v+t(' л',' L');
 const power=v=>fmt(v)+t(' кВт·ч',' kWh');
 const note=title=>'<p>'+title+'</p>';
 const head=title=>'<h3>'+title+'</h3>';
 const warning=title=>'<p class="space-limit" role="status">'+title+'</p>';
 let html=row(t('Спальных мест','Beds'),full+(c.sofaBed?(c.podium?t(' + 1 на подиуме',' + 1 guest bed'):t(' + 1 на диване',' + 1 sofa')):''));
 if(plan.annex?.mode==='kids'){
  const a=plan.annex,play=a.play,desks=a.regions.filter(q=>q.name==='desk').reduce((n,q)=>n+q.chairs,0);
  html+=row(t('Детская','Kids’ room'),a.beds.length+t(' кров. · ',' beds · ')+desks+t(' за столом',' desks'));
  if(play)html+=row(t('Для игр','Play area'),fmt((play[1]-play[0])*(play[3]-play[2]))+t(' м²',' m²'));
 }
 if(missing)html+=warning(t('Не хватает мест для сна','Sleeping places missing')+' · '+missing);
 if(!c.wardrobe&&!plan.annex?.wardrobe)html+=warning(t('Большой боковой шкаф не поместился.','No fit for a full wardrobe.'));
 else if(storage<need.storageLitres)html+=warning(t('Для вещей не хватает','Storage shortfall')+' '+water(need.storageLitres-storage));
 if(opt.bath==='tub'&&!c.tub)html+=warning(t('Ванна перекрывает проход или теснит гостиную. Оставлен душ.','A tub would restrict the aisle or lounge. Shower retained.'));
 if(mode!=='resources')return html;
 const source=select(t('Вода','Water'),'waterSource',[
  ['mains',t('Водопровод','Mains')],['reserve',t('Водопровод + 60 л','Mains + 60 L')],['tank',t('Только бак','Tank only')]]);
 const region=select(t('Участок','Site'),'climate',[
  ['coast',t('Чёрное море','Black Sea')],['plain',t('Равнина','Plain')],['foothills',t('Предгорья','Foothills')]]);
 const reserve=opt.waterSource==='tank'?need.peakLitres:opt.waterSource==='reserve'?60:0;
 const utility=utilityStudy(plan),fridge=bottomFridge(c);
 const tank=utility.bays.find(q=>q.kind==='tank'&&q.access!=='none')?.litres??0;
 html+=head(t('Бытовые запасы','Household supplies'))+region+source+
  select(t('Дней','Days'),'days',options(1,14))+
  '<label>'+t('Литров на чел. в день','Litres per person/day')+
  '<input type="number" min="30" max="150" step="1" name="water" value="'+opt.water+'"></label>'+
  row(t('Вода для жильцов','Residents’ water'),water(need.litres))+
  row(t('С гостями','With guests'),water(need.peakLitres));
 if(reserve){
  html+=row(t('Резерв в нише','Reserve in niche'),water(tank));
  if(tank<reserve)html+=warning(t('Вне дома потребуется','Reserve outside the house')+
    ' '+water(reserve-tank));
  html+=note(t('Объём бака предварительный. Нужна проверка опоры, доступа и подключения.','Conceptual tank. Support, access and connections need checking.'));
 }else html+=note(t('Вода поступает из сети. Место под бак свободно.','Mains supply. No tank reserved.'));
 html+=head(t('Хранение','Storage'))+
  row(t('Вещи с гостями','Belongings incl. guests'),water(need.storageLitres))+
  row(t('Оценка вместимости шкафа','Est. wardrobe capacity'),water(storage))+
  (c.classic||c.podium?'':row(t('Ящики дивана','Sofa drawers'),water(c.sofa.litres)))+
  (c.chestLitres?row(t('Ниша у стены','Wall chest'),water(c.chestLitres)):'')+
  row(t('Доступные ниши','Accessible niches'),water(utility.storageLitres))+
  row(t('Сухие продукты','Dry goods'),water(need.dryFoodLitres))+
  row(t('Охлаждаемые продукты','Cold goods'),water(need.coldFoodLitres))+
  row(t('Под столешницей','Under-counter fridge'),fridge?water(fridge.litres):'—')+
  (need.coldFoodLitres>(fridge?.litres??0)?warning(t('Нужен дополнительный холодный объём','Additional refrigeration required')+' · '+water(need.coldFoodLitres-(fridge?.litres??0))):'')+
  note(t('Шкаф считается по 55% внешнего объёма. Для холодильника принят прибор на 134 л.','Wardrobe uses 55% of its outer volume. Fridge assumes a 134 L unit.'))+
  services(plan.underfloor,t,fmt,row,head,note)+
  head(t('Электроприборы','Appliances'))+
  row(t('Только жильцы','Residents'),power(need.kwh))+
  row(t('С гостями','With guests'),power(need.peakKwh))+
  note(t('Холодильник, свет, связь, вентиляция, готовка и зарядка. Отопление, охлаждение, горячая вода и насосы считаются отдельно.',
   'Fridge, lights, router, ventilation, cooking and charging. Excludes heating, cooling, hot water and pumps.'))+
  head(t('Условия участка','Site conditions'))+
  note(t(need.climateNotes.join(' '),'Check solar shading, moisture control, drainage and local weather data.'))+
  note(t('Вариант с гостями предполагает, что они остаются на весь срок.','Peak scenario assumes guests stay for the full period.'));
 return html;
}

function services(study,t,fmt,row,head,note){
 if(!study)return '';
 let html=head(t('Под домом','Under the floor'));
 if(study.reason)return html+note(study.reason==='base'?
  t('Для трассировки нужен смоделированный настил на опорах.','A supported floor is required to trace a route.'):
  t('Свободная полоса к кухне и санузлу не найдена.','No clear link to the kitchen and bathroom was found.'));
 const mm=n=>Math.round(n*1000)+t(' мм',' mm');
 html+=row(t('Подводы с подъёмами','Route incl. rises'),fmt(study.length)+t(' м',' m'))+
  row(t('Просвет над рельефом','Clear height'),mm(study.clearHeight))+
  row(t('Короб','Service duct'),Math.round(study.width*1000)+' × '+mm(study.height))+
  row(t('Полоса с зазорами','Reserved width'),mm(study.reserveWidth))+
  note(t('Схема до низа настила. Проходки, уклоны, изоляция и ревизии требуют проверки.',
   'Schematic to underside of floor. Penetrations, gradients, insulation and servicing need checking.'));
 // Only report an exploratory estimate. No floor member is cut, and
 // these litres are never included in the accessible storage figures.
 if(study.locker){
  const q=study.locker;
  html+='<details><summary>'+t('Гипотеза о ящике в полу','Floor drawer study')+'</summary>'+
   row(t('Возможный объём','Possible volume'),q.litres+t(' л',' L'))+
   row(t('Затронуто досок','Floorboards affected'),q.cutBoards.length)+
   row(t('Затронуто слоёв','Floor layers affected'),q.cutLayers.length)+
   note(t('Пол оставлен целым. Эти литры в хранение не входят.','Floor remains intact. These litres are excluded from storage.'))+'</details>';
 }
 return html;
}
