import {exampleProjects,purposes,poolModes} from './space-use.js';
import {icon} from './ui-icons.js';
import {spaceSettings,changeStyle} from './space-settings.js';

function suitsCover(sample,cover){
 if(sample.purpose==='empty'||sample.cover&&sample.cover!==cover)return false;
 return cover==='panels'||!!sample.purpose&&sample.purpose!=='pool';
}

// A room is a programme, never a new house. Only transfer interior choices,
// leaving the saved glazing, shell, climate, service points and aisle alone.
export function interiorSettings(current,sample){
 if(!suitsCover(sample,current.cover))return null;
 const template=spaceSettings(sample);
 const next={...changeStyle(current,template.style)};
 for(const key of ['purpose','mix','poolMode','poolDepth','places','screens','seed','variant',
                   'loungeMode','railMode','storageMode','sofaTone','second','bath','cinema']){
  next[key]=template[key];
 }
 if(template.purpose==='garden'||template.mix.includes('garden')){
  next.planting=template.planting;
  next.trellis=template.trellis;
 }
 if(template.purpose==='home'){
  next.people=template.people;
  next.guests=template.guests;
 }
 return spaceSettings(next);
}

// Some studies legitimately return a floor with zero wet zones, an
// incomplete activity programme or a guest bed short. Do not silently
// replace a working room with such a result.
export function placementProblem(plan,opt){
 if(plan?.error)return plan.error;
 const c=plan?.best;
 if(!c)return 'fit';
 if(opt.purpose==='pool'){
  if(!c.pool)return 'pool';
  if(opt.poolMode==='sauna'&&!c.sauna)return 'sauna';
 }
 if(opt.purpose==='home'){
  if(opt.loungeMode==='podium'&&!c.podium)return 'table';
  const beds=c.permanent+(plan.annex?.capacity??0);
  if(beds<opt.people||beds+Number(!!c.sofaBed)<opt.people+opt.guests)return 'beds';
 }
 for(const v of [c,plan.annex?.best]){
  if(v?.walk?.unusable)return 'door';
  if(v?.unplaced)return 'places';
  if(v?.absent?.length)return 'zones';
 }
 // The large swimming basin is the only furnished panel preset shown
 // as a room without a WC. A saved drainage choice still requires one.
 const poolOnly=opt.purpose==='pool'&&opt.poolMode==='basin'&&opt.sewage==='pending';
 if(c.wcStatus==='no-fit'&&!poolOnly)return 'wc';
 return null;
}


// Links keep their original one-based project numbers. Sorting the
// catalogue by fit must never silently renumber an existing share link.
export function nearestExamples(plan,opt,design){
 const span=plan?.shell?.floor?.length?2*Math.max(...plan.shell.floor.map(([x,z])=>Math.hypot(x,z))):6;
 const nominal=id=>id==='gallery11'?8:Number(/^[htz]d([5-8])$/.exec(id)?.[1]);
 const size=nominal(design)||span;
 const twin=design==='twins'||!!plan?.pair;
 const score=([id,,,s])=>{
  const match=(s.purpose??'home')===opt.purpose,other=id==='twins';
  const scale=other?0:Math.abs((nominal(id)||span)-size);
  return (match?0:9)+(twin===other?0:7)+(id===design?0:scale*3+1)+
   (opt.style===(s.style??'capsule')?0:1.75)+(s.people?Math.abs(s.people-opt.people):0)+
   ((s.cover??'panels')===opt.cover?0:1);
 };
 return exampleProjects.map((p,i)=>[i,score(p)]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]).map(([i])=>i);
}


export const projectFilters={
 all:['Все','All'],home:['Дома','Homes'],twins:['Два купола','Two domes'],studio:['Студии','Studios'],
 garden:['Сады','Gardens'],pool:['Бассейны','Pools'],tent:['Тенты','Tents']
};

function categories(design,s){
 const tags=[];
 if(design==='twins')tags.push('twins');
 if(s.cover&&s.cover!=='panels')tags.push('tent');
 if(!s.purpose)tags.push('home');
 else if(s.purpose==='pool'||s.purpose==='garden')tags.push(s.purpose);
 else if(s.purpose!=='empty')tags.push('studio');
 return tags;
}
const normalize=value=>value.toLowerCase().replaceAll('ё','е').replace(/([htz]d)\s+(\d)/g,'$1$2').replace(/[^a-zа-я0-9]+/g,' ').trim();
const catalogue=exampleProjects.map(([design,ru,en,settings,{system='hexa'}={}],i)=>{
 const number=i+1,tags=categories(design,settings);
 const search=normalize([design,system,ru,en,...tags.flatMap(k=>projectFilters[k]),
  ...purposes[settings.purpose??'home'],...(settings.mix??[]).flatMap(k=>purposes[k]),
  ...(poolModes[settings.poolMode]??[]),settings.poolMode==='sauna'?'сауна парная':'',
  settings.cover==='film'?'плёнка film':'',settings.cover==='canvas'?'ткань canvas':'',
  settings.people?'жилой дом '+settings.people+' чел':''].join(' '));
 return {number,design,system,ru,en,settings,tags,search};
});

export function projectResults({plan,opt,design,fit,parts,sketch},query='',filter='all'){
 const text=normalize(query),words=text.split(' '),numeric=/^\d+$/.test(text);
 return nearestExamples(plan,opt,design).map(i=>catalogue[i]).filter(item=>
  (!fit||((parts===1||parts===2)&&(item.design!=='twins'||parts===2)&&suitsCover(item.settings,opt.cover)))&&
  (!fit||!sketch||(!['pool','empty'].includes(item.settings.purpose)&&!(item.settings.mix?.length>1)))&&
  (filter==='all'||item.tags.includes(filter))&&
  (numeric?item.number===Number(text):words.every(w=>item.search.includes(w))));
}
const version=new URL(import.meta.url).search;
const preview=n=>'./assets/projects/'+String(n).padStart(2,'0')+'.jpg'+version;
export function projectPending(number,t){
 const item=catalogue[number-1],label=t('Подбираю планировку…','Preparing layout…');
 return '<section class="project-wait">'+(item?
  '<img width="112" height="70" alt="" src="'+preview(number)+'"><div><strong>'+t(item.ru,item.en)+'</strong>':'<div>')+
  '<p>'+label+'</p></div></section>';
}
export function projectCards(items,t,fit=false){
 return items.map(({number,design,system,ru,en,settings:s})=>{
  const size=fit?t(...purposes[s.purpose??'home']):design==='twins'?t('Два купола','Two domes'):
   design==='gallery11'?system.toUpperCase()+t(' · 11 м',' · 11 m'):design.toUpperCase();
  const use=s.people?t(s.people+' чел.',s.people+' people')+(s.guests?' + '+t('гость','guest'):''):
   fit?t(s.places+(s.places===1?' место':s.places<5?' места':' мест'),s.places+(s.places===1?' place':' places')):
   s.cover?t(...(s.cover==='film'?['Плёнка','Film']:['Ткань','Canvas'])):
   s.purpose==='pool'?t('Вода','Water'):t(...purposes[s.purpose]);
  const parts=t(ru,en).split(' · '),title=parts.at(-1),style=parts.length>1?parts[0]:'';
  const name=title[0].toUpperCase()+title.slice(1);
  return '<button type="button" class="project-card" data-template="'+(number-1)+'">'+
   '<img loading="lazy" decoding="async" width="480" height="300" src="'+preview(number)+'" alt="">'+
   '<span class="project-meta"><b>'+size+'</b><span>'+use+'</span></span>'+
   '<strong>'+name+'</strong>'+(style?'<small>'+style+'</small>':'')+'</button>';
 }).join('');
}

function problemMessage(code,t){
 const messages={
  busy:['Купол меняется. Дождитесь расчёта и повторите выбор.','The dome is changing. Wait for the calculation and retry.'],
  cover:['Для этой планировки нужны панели.','This layout requires a panel shell.'],
  door:['У входа мало места. Проверьте проход и высоту двери.','Check entry clearance and door height.'],
  shell:['Нужен цельный купол или пара с открытым переходом, без внутренних стоек.','Use one clear dome or two joined domes without interior posts.'],
  pair:['Не получается оставить свободный проход между куполами.','The passage between the domes would be blocked.'],
  size:['Размер купола вне диапазона расчёта.','The dome is outside the supported size range.'],
  table:['Подиум со столом не помещается. Попробуйте вариант с диваном.','The platform and folding table do not fit. Try a sofa layout.'],
  beds:['Не хватает спальных мест. Выберите вариант на меньшее число жильцов.','Not enough beds. Try a layout for fewer people.'],
  wc:['Нет места для санузла с проходом. Выберите другую планировку.','No space for a WC and a clear aisle. Choose another layout.'],
  places:['Все места не помещаются. Попробуйте другую планировку.','There is not enough room for every station. Try another layout.'],
  zones:['Не все зоны помещаются. Попробуйте более простую планировку.','Some activity zones do not fit. Try a simpler layout.'],
  pool:['Чаша с проходом не помещается. Попробуйте меньший бассейн.','The pool and its walkway do not fit. Try a smaller pool.'],
  sauna:['Для парной не осталось места. Попробуйте бассейн без бани.','The sauna does not fit. Try the pool on its own.'],
  load:['Не удалось проверить планировку. Повторите выбор.','Could not check the layout. Please try again.']
 };
 return t(...(messages[code]??['Для этой планировки мало места. Попробуйте другой вариант.','This layout does not fit. Try a different one.']));
}

// No 3D assembly starts while browsing. Closing the native dialog restores
// the previous editor focus and discards any unconfirmed room.
export function setupCatalogue({dialog,trigger,t,read,choose,prepare,apply}){
 const find=s=>dialog.querySelector(s),grid=find('.project-grid'),filters=find('.project-filters');
 const category=find('.project-category'),scope=find('.project-scope'),file=find('#openProjectFile');
 const search=find('input'),status=find('[role=status]'),empty=find('.project-empty'),note=find('#galleryNote');
 let filter='all',context,available,trial,labelKey;
 function message(problem){
  note.toggleAttribute('data-error',!!problem);
  note.textContent=problem?problemMessage(problem,t):context.sketch?
   (context.fit?'Перенесутся занятия и число мест. Расстановка подбирается для вашей формы.':'Откроется проект целиком. Вернуться к эскизу можно через историю браузера.'):context.fit?
   [context.dimensions,t('Форма, вход и покрытие сохранятся.','Shape, entrance and cover stay in place.')].filter(Boolean).join(' · '):
   t('Проект заменит форму и интерьер. Выбор можно отменить.','A project replaces the shape and layout. You can undo this.');
 }
 function cancel(){
  if(!trial)return;
  trial.controller.abort();
  trial.button.removeAttribute('aria-busy');
  trial=null;
 }
 function list(){
  cancel();
  const rows=projectResults(context,search.value,filter);
  grid.innerHTML=projectCards(rows,t,context.fit);
  grid.hidden=!rows.length;empty.hidden=!!rows.length;
  status.textContent=rows.length+' '+t('из','of')+' '+available.length;
  find('.project-results').scrollTop=0;
  category.value=filter;
  for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.dataset.filter===filter));
  message();
 }
 function reset(){
  search.value='';filter='all';list();
 }
 function label(){
  const {fit,dimensions}=read();
  const key=[document.documentElement.lang,fit,fit&&dimensions].join('|');
  if(labelKey===key)return;
  labelKey=key;
  trigger.lang=document.documentElement.lang;
  const title=fit?t('Подобрать интерьер','Choose interior'):t('Готовые проекты','Project gallery');
  trigger.innerHTML='<span class="catalogue-stack" aria-hidden="true">'+[7,22,16].map(n=>'<img alt="" width="42" height="34" src="'+preview(n)+'">').join('')+
   '</span><span class="catalogue-title"><strong>'+title+'</strong>'+(fit?'<small></small>':'')+'</span>'+
   (fit?'':'<span class="catalogue-count">'+catalogue.length+'</span>')+icon('next');
  if(fit)trigger.querySelector('small').textContent=dimensions;
 }
 function changeScope(fit){
  context={...read(),fit};
  const title=fit?t('Подобрать интерьер','Choose interior'):t('Готовые проекты','Project gallery');
  find('h2').textContent=title;
  for(const btn of scope.children)btn.setAttribute('aria-pressed',String((btn.dataset.scope==='interior')===fit));
  file.hidden=fit||context.sketch;
  find('footer>span').innerHTML=icon(fit?'dome':'undo');
  const narrow=matchMedia('(max-width:740px)').matches;
  search.placeholder=narrow?t('Поиск','Search'):fit?t('Например, диван','Try sofa'):t('Название или размер','Name or size');
  search.setAttribute('aria-label',fit?t('Найти интерьер','Find an interior'):t('Найти проект','Find a project'));
  available=projectResults(context);
  const groups=Object.entries(projectFilters).filter(([id])=>id==='all'||available.some(q=>q.tags.includes(id)));
  if(!groups.some(([id])=>id===filter))filter='all';
  category.innerHTML=groups.map(([id,labels])=>'<option value="'+id+'">'+(id==='all'?t('Все типы','All types'):t(...labels))+'</option>').join('');
  filters.innerHTML=groups.map(([id,labels])=>'<button type="button" data-filter="'+id+'">'+t(...labels)+'</button>').join('');
  empty.querySelector('strong').textContent=!available.length?problemMessage('shell',t):t('Ничего не найдено','No matches');
  empty.querySelector('button').hidden=!available.length;
  empty.querySelector('button').textContent=fit?t('Показать все интерьеры','Show all interiors'):t('Показать все проекты','Show all projects');
  list();
 }
 label();
 function present({fit=read().fit,number,confirm=false}={}){
  scope.setAttribute('aria-label',t('Что применить','What to apply'));
  find('[data-scope=interior]').textContent=t('В мой купол','My dome');
  find('[data-scope=project]').textContent=t('Проект целиком','Whole project');
  file.querySelector('span').textContent=t('Открыть файл','Open file');
  file.title=t('Загрузить проект JSON','Load a JSON project');
  find('[data-dismiss]').setAttribute('aria-label',t('Закрыть','Close'));
  filters.setAttribute('aria-label',t('Назначение проекта','Project category'));
  category.setAttribute('aria-label',filters.getAttribute('aria-label'));
  const source=catalogue[number-1];
  search.value=source?t(source.ru,source.en):'';
  filter='all';changeScope(fit);
  dialog.showModal();
  find('.project-browser').scrollTop=0;
  if(!source){
   if(matchMedia('(pointer:fine)').matches)search.focus({preventScroll:true});
   return;
  }
  const card=find('[data-template="'+(number-1)+'"]');
  if(!card){message(available.length?'cover':'shell');return}
  card.focus({preventScroll:true});
  if(confirm&&fit)card.click();
 }
 trigger.onclick=()=>present();
 scope.onclick=e=>{
  const btn=e.target.closest('[data-scope]');
  if(btn&&btn.getAttribute('aria-pressed')!=='true')changeScope(btn.dataset.scope==='interior');
 };
 category.onchange=()=>{filter=category.value;list()};
 search.oninput=list;
 search.onkeydown=e=>{
  if(e.key==='Escape'&&!e.isComposing){e.preventDefault();cancel();dialog.close();return}
  if(e.key==='Enter'&&!e.isComposing&&grid.children.length===1){e.preventDefault();grid.firstElementChild.click()}
 };
 filters.onclick=e=>{
  const btn=e.target.closest('[data-filter]');if(!btn)return;
  filter=btn.dataset.filter;list();
 };
 empty.querySelector('button').onclick=()=>{
  reset();
  (category.clientWidth?category:filters.firstElementChild).focus({preventScroll:true});
 };
 grid.onclick=async e=>{
  const button=e.target.closest('[data-template]');
  if(!button||trial?.button===button)return;
  const number=Number(button.dataset.template)+1;
  if(!context.fit){
   dialog.close();choose(number);return;
  }
  cancel();
  for(const card of grid.querySelectorAll('[data-mismatch]')){
   card.removeAttribute('data-mismatch');card.removeAttribute('aria-describedby');
  }
  const controller=new AbortController();
  trial={button,controller};
  button.setAttribute('aria-busy','true');
  note.removeAttribute('data-error');
  note.textContent=t('Проверяю размещение','Checking fit')+' · '+button.querySelector('strong').textContent+'…';
  let result;
  try{result=await prepare(number,controller.signal)}
  catch{result={problem:'load'}}
  if(controller.signal.aborted||!dialog.open)return;
  trial=null;
  button.removeAttribute('aria-busy');
  if(result.problem){
   if(!['busy','load'].includes(result.problem)){
    button.dataset.mismatch=t('Не помещается','Does not fit');
    button.setAttribute('aria-describedby','galleryNote');
   }
   message(result.problem);return;
  }
  if(!apply(number,result)){message('busy');return}
  dialog.close();
 };
 dialog.oncancel=cancel;
 find('[data-dismiss]').onclick=()=>dialog.close();
 // A drag that starts inside and ends over the backdrop isn't a dismissal.
 let outside=false;
 dialog.onpointerdown=e=>{outside=e.target===dialog};
 dialog.onclick=e=>{if(e.target===dialog&&outside)dialog.close()};
 dialog.onclose=()=>{if(!dialog.open){cancel();context=available=null;grid.replaceChildren()}};
 return {label,present};
}
