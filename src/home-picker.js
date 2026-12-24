import {thumbnail,liveThumbnail} from './dome-picker.js';
import {collection} from './house-catalog.js';
import {timberForms} from './timber-design.js';

const standard=['hexa','tria','zome'].flatMap(system=>collection(system).map(([id,name])=>({id,name,system})));
export const catalogueShape=id=>standard.find(item=>item.id===id);
const groups=[
 ['Дома с общей зоной',['twins','gallery11','bridge','wings','court']],
 ['Купол с пристройкой',['bay','wing','garden']],
 ['Особые формы',['lookout','saucer','alpine']],
 ...['hexa','tria','zome'].map(system=>[system.toUpperCase(),standard.filter(row=>row.system===system).slice(0,4).map(row=>row.id)]),
 ['Составные оболочки',['tria-wings','zome-duet']]
];
const titles={twins:'HD6 Duo · Два купола',gallery11:'HD6 L · Вытянутый','tria-wings':'TRIA · Крылья','zome-duet':'ZOME · Дуэт'};
export function homePicker(root,choose){
 root.innerHTML=`<details id="gallery" class="shape-picker">
  <summary aria-label="Выбрать дом"><span id="designName">Выбрать дом</span></summary>
  <div class="presets" id="presets" role="group" aria-label="Каталог домов"></div>
 </details>`;
 const menu=root.firstElementChild,summary=menu.querySelector('summary'),grid=menu.querySelector('.presets');
 const entries=new Map(),jobs=[];
 let started=false,current,previous;
 for(const [,ids] of groups)for(const id of ids){
  const standard=catalogueShape(id),sketch=Object.hasOwn(timberForms,id);
  const title=titles[id]??timberForms[id]?.name??standard.name;
  const button=document.createElement('button');
  button.type='button';button.dataset.design=id;
  const caption=document.createElement('span');caption.textContent=title;
  button.append(thumbnail(),caption);
  button.onclick=()=>{
   menu.open=false;summary.focus({preventScroll:true});
   if(!summary.hasAttribute('aria-disabled'))choose(id,sketch);
  };
  grid.append(button);
  entries.set(id,{button,title});
  jobs.push({id,system:standard?.system,sketch});
 }
 function load(){
  if(started)return;
  started=true;
  const worker=new Worker(new URL('./home-preview-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data:{id,shape}})=>entries.get(id).button.firstElementChild.replaceWith(thumbnail(shape));
  worker.onerror=()=>{started=false;worker.terminate()};
  worker.postMessage(jobs);
 }
 menu.addEventListener('toggle',()=>{if(menu.open)load()});
 summary.onclick=e=>{if(summary.hasAttribute('aria-disabled'))e.preventDefault()};
 return {
  update(id,model,suffix='',fallback='Своя форма'){
   const label=(entries.get(id)?.title??fallback)+suffix;
   summary.querySelector('span').textContent=label;
   summary.setAttribute('aria-label','Выбрать дом · '+label);
   if(current!==id){
    current=id;
    for(const [key,{button}] of entries)button.setAttribute('aria-pressed',String(key===id));
   }
   this.preview(model);
  },
  preview(model){
   if(previous!==model&&model){
    summary.querySelector('canvas')?.remove();
    summary.prepend(liveThumbnail(model.faces?model:{faces:model.panels}));
    previous=model;
   }
   if(!started&&model){
    if(window.requestIdleCallback)window.requestIdleCallback(load);else window.setTimeout(load);
   }
  },
  set disabled(value){
   if(value){menu.open=false;summary.setAttribute('aria-disabled','true')}
   else summary.removeAttribute('aria-disabled');
   for(const {button} of entries.values())button.disabled=value;
  }
 };
}
const adjustments=[
 'Пройдите ночной маршрут. Попробуйте развернуть кровать или убрать мебель на пути.',
 'Сверьте порог и ступени с потребностями жильцов. Если нужен вход без ступеней, уточните уклон участка.',
 'Сравните два положения стола. Проверьте путь от плиты к столу с отодвинутыми стульями.',
 'Посмотрите от входа на изголовье. Сравните разворот кровати и закрытую перегородку.',
 'Проверьте, кто проходит за спиной во время видеозвонка. Для тишины отдельно обсудите дверь и звукоизоляцию.',
 'Разметьте на полу полное спальное место гостя. Оставьте свободным выход и путь в санузел.',
 'Выберите полку у рабочего места. Останется ли общий стол свободным после занятия?',
 'Разделите список на обязательное к заселению и то, что можно докупить. Уточните стоимость обоих этапов.'
];
const checks=[
 ['Отдых','Можно пройти от кровати до санузла, пока другой человек спит?'],
 ['Здоровье','Можно попасть домой и пользоваться нужными комнатами без лестницы?'],
 ['Семья','Все сядут за стол и смогут выйти, пока остальные сидят?'],
 ['Любовь','Можно закрыть спальню от гостей и побыть вдвоём?'],
 ['Работа','Можно провести звонок, пока в гостиной разговаривают?'],
 ['Общение','Гость может остаться на ночь, не перекрыв проход?'],
 ['Развитие','Есть где оставить материалы и продолжить занятие завтра?'],
 ['Финансы','Какие помещения и работы входят в бюджет? Что можно отложить?']
];
// Keep the selected value visible when a disclosure closes.
export function disclosureKeys(root){
 root.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented)return;
  const panel=event.target.closest('details[open]');
  if(!panel||!root.contains(panel)||!panel.matches('.inspector-group,.life-scene,.lab-info'))return;
  event.preventDefault();event.stopPropagation();
  panel.open=false;
  panel.querySelector('summary').focus();
 });
 root.addEventListener('toggle',event=>{
  const panel=event.target;
  if(!panel.open||!panel.matches('.inspector-group,.life-scene,.timber-lab .stage'))return;
  const summary=panel.querySelector('summary'),scroller=root.closest('#scrollPanel');
  const top=summary.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
  if(top<0||top>scroller.clientHeight-150)scroller.scrollTop+=top;
 },true);
}
export function livingChecks(root,group=''){
 const details=document.createElement('details'),head=document.createElement('summary');
 details.className='home-checks inspector-group';
 if(group)details.name=group;
 const countLabel=document.createElement('span');
 head.append('Примерка жизни',countLabel);details.append(head);
 const note=document.createElement('small');
 note.textContent='При смене параметров и перезагрузке оценки сбросятся.';
 const list=checks.map(([name,question],i)=>{
  const row=document.createElement('details'),title=document.createElement('summary'),answer=document.createElement('span');
  row.className='life-scene';row.name='life-scene';
  title.append(name,answer);
  const label=document.createElement('label'),input=document.createElement('select');
  label.className='home-field';label.append(question);
  for(const text of ['Проверить','Подходит','Нужно изменить','Не важно'])input.add(new Option(text));
  const fact=document.createElement('small');
  label.append(fact,input);row.append(title,label);details.append(row);
  const tip=document.createElement('small');tip.textContent=adjustments[i];row.append(tip);
  return {input,answer,fact,tip};
 });
 details.append(note);
 function count(){
  let done=0,edit=0;
  for(const {input,answer,tip} of list){
   tip.hidden=input.selectedIndex!==2;
   const i=input.selectedIndex;
   if(i)done++;
   if(i===2)edit++;
   answer.textContent=i?input.value:'';
   answer.dataset.answer=i;
  }
  countLabel.textContent=done+' из 8'+(edit?' · изменить '+edit:'');
 }
 details.onchange=count;root.append(details);count();
 let previous;
 return (key,facts=[])=>{
  list.forEach(({fact,input},i)=>{
   fact.textContent=facts[i]??'';
   if(previous!==key)input.selectedIndex=0;
  });
  if(key!==previous){previous=key;count()}
 };
}

// These are observations a resident can verify, never a wellness score.
export function planFacts(plan,settings){
 const bed=plan?.best;
 if(!bed||settings?.purpose&&settings.purpose!=='home')return [];
 const sleep=plan.totals?.permanent??bed.permanent;
 const storage=(bed.storageLitres??0)+(plan.annex?.storageLitres??0);
 const desk=plan.annex?.regions?.find(r=>r.name==='desk');
 return [
  Number.isFinite(sleep)?'Постоянных мест для сна — '+sleep+'.':'',
  bed.upper?'Спальное место на ярусе.':'В основной части сон на уровне пола. Проверьте вход с участка.',
  settings?.people?'Жильцов — '+settings.people+', гостей — '+settings.guests+'.':'',
  plan.annex?'Два объёма соединены открытым переходом.':'',
  desk?'За столом во второй части мест — '+desk.chairs+'.':'',
  bed.sofaBed?'Предусмотрено раскладное место.':'',
  storage?'Платяные шкафы — около '+storage+' л.':'Большой шкаф не поместился.',
  settings?.bath==='tub'&&!bed.tub?'Вместо запрошенной ванны остался душ. Обсудите стоимость переделки.':''
 ];
}
export function sketchFacts({levels:l,config:c}){
 const r=l.room,placed=r&&!r.missing;
 return [
  l.sleepingPlaces?'Спальных мест на жилом этаже — '+l.sleepingPlaces+'.':l.fixedBed?'Встроенная кровать в отдельной зоне.':r?.added?.includes('кровать')?'В примерке кровать шириной '+c.bedCm+' см.':'Спальное место требует отдельной проверки.',
  l.stairCount?'Подъёмов по ступеням — '+l.stairCount+'.':'Перепад от земли до пола — '+Math.round(l.floor*100)+' см.',
  l.tableSeats?'За обеденным столом — '+l.tableSeats+' места.':placed&&(r.mode==='family'||r.added.includes('Общий стол'))?'За столом — '+c.places+' места.':'',
  c.type==='lookout'?'Остекление жилого этажа — '+Math.round(l.glazingFraction*100)+'%. Проверьте вид с улицы.':'',
  c.study||placed&&(r.mode==='work'||r.added.includes('Кабинет'))?'Показано одно рабочее место. Акустика не проверена.':'',
  l.closedRoof?'Выход из гостиной на террасу. Наверху закрытая студия.':l.courtWidth?'Между объёмами есть открытый участок пути.':'',
  r?.wardrobe?'Шкаф вдоль стены · '+Math.round(r.wardrobe.width*100)+' см. Перед створками оставлено 80 см.':'',
  'Смета для эскиза не рассчитана.'
 ];
}
