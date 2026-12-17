import {exampleProjects,purposes,poolModes} from './space-use.js';
import {icon} from './ui-icons.js';

// Links keep their original one-based project numbers. Sorting the
// catalogue by fit must never silently renumber an existing share link.
export function nearestExamples(plan,opt,design){
 const span=plan?.shell?.floor?.length?2*Math.max(...plan.shell.floor.map(([x,z])=>Math.hypot(x,z))):6;
 const size=Number(/^hd([5-8])$/.exec(design)?.[1])||span;
 const twin=design==='twins'||!!plan?.pair;
 const score=([id,,,s])=>{
  const match=(s.purpose??'home')===opt.purpose,other=id==='twins';
  const scale=other?0:Math.abs(Number(id.slice(-1))-size);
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
const normalize=value=>value.toLowerCase().replaceAll('ё','е').replace(/hd\s+(\d)/g,'hd$1').replace(/[^a-zа-я0-9]+/g,' ').trim();
const catalogue=exampleProjects.map(([design,ru,en,settings],i)=>{
 const number=i+1,tags=categories(design,settings);
 const search=normalize([design,ru,en,...tags.flatMap(k=>projectFilters[k]),
  ...purposes[settings.purpose??'home'],...(settings.mix??[]).flatMap(k=>purposes[k]),
  ...(poolModes[settings.poolMode]??[]),settings.poolMode==='sauna'?'сауна парная':'',
  settings.cover==='film'?'плёнка film':'',settings.cover==='canvas'?'ткань canvas':'',
  settings.people?'жилой дом '+settings.people+' чел':''].join(' '));
 return {number,design,ru,en,settings,tags,search};
});

export function projectResults({plan,opt,design},query='',filter='all'){
 const text=normalize(query),words=text.split(' '),numeric=/^\d+$/.test(text);
 return nearestExamples(plan,opt,design).map(i=>catalogue[i]).filter(item=>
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
export function projectCards(items,t){
 return items.map(({number,design,ru,en,settings:s})=>{
  const size=design==='twins'?t('Два купола','Two domes'):design.toUpperCase();
  const use=s.people?t(s.people+' чел.',s.people+' people')+(s.guests?' + '+t('гость','guest'):''):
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

// The chooser is outside both tab panels. No 3D assembly starts while
// browsing. Closing the native dialog restores the original editor focus.
export function setupCatalogue({dialog,trigger,t,read,choose}){
 const find=s=>dialog.querySelector(s),grid=find('.project-grid'),filters=find('.project-filters');
 const category=find('.project-category');
 const search=find('input'),status=find('[role=status]'),empty=find('.project-empty');
 let filter='all',context;
 function list(){
  const rows=projectResults(context,search.value,filter);
  grid.innerHTML=projectCards(rows,t);
  grid.hidden=!rows.length;empty.hidden=!!rows.length;
  status.textContent=rows.length+' '+t('из','of')+' '+catalogue.length;
  find('.project-results').scrollTop=0;
  category.value=filter;
  for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn.dataset.filter===filter));
 }
 function reset(){
  search.value='';filter='all';list();
 }
 function label(){
  if(trigger.lang===document.documentElement.lang&&trigger.childElementCount)return;
  trigger.lang=document.documentElement.lang;
  trigger.innerHTML='<span class="catalogue-stack" aria-hidden="true">'+[7,22,16].map(n=>'<img alt="" width="42" height="34" src="'+preview(n)+'">').join('')+
   '</span><strong>'+t('Готовые проекты','Project gallery')+'</strong><span class="catalogue-count">'+catalogue.length+'</span>'+icon('next');
 }
 label();
 trigger.onclick=()=>{
  context=read();
  find('h2').textContent=t('Готовые проекты','Project gallery');
  find('p').textContent=t('Проект заменит форму и интерьер. Выбор можно отменить.','A project replaces the shape and layout. You can undo this.');
  find('#openProjectFile span').textContent=t('Открыть файл','Open file');
  find('#openProjectFile').title=t('Загрузить проект JSON','Load a JSON project');
  find('[data-dismiss]').setAttribute('aria-label',t('Закрыть','Close'));
  search.placeholder=matchMedia('(max-width:740px)').matches?t('Поиск','Search'):t('Название или размер','Name or size');
  search.setAttribute('aria-label',t('Найти проект','Find a project'));
  filters.setAttribute('aria-label',t('Назначение проекта','Project category'));
  category.setAttribute('aria-label',filters.getAttribute('aria-label'));
  category.innerHTML=Object.entries(projectFilters).map(([id,labels])=>'<option value="'+id+'">'+(id==='all'?t('Все типы','All types'):t(...labels))+'</option>').join('');
  filters.innerHTML=Object.entries(projectFilters).map(([id,labels])=>'<button type="button" data-filter="'+id+'">'+t(...labels)+'</button>').join('');
  empty.querySelector('strong').textContent=t('Ничего не найдено','No matching projects');
  empty.querySelector('button').textContent=t('Показать все проекты','Show all projects');
  reset();
  dialog.showModal();
  if(matchMedia('(pointer:fine)').matches)search.focus({preventScroll:true});
  find('.project-browser').scrollTop=0;
 };
 category.onchange=()=>{filter=category.value;list()};
 search.oninput=list;
 search.onkeydown=e=>{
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
 grid.onclick=e=>{
  const btn=e.target.closest('[data-template]');if(!btn)return;
  dialog.close();
  choose(Number(btn.dataset.template)+1);
 };
 find('[data-dismiss]').onclick=()=>dialog.close();
 // A drag that starts inside and ends over the backdrop isn't a dismissal.
 let outside=false;
 dialog.onpointerdown=e=>{outside=e.target===dialog};
 dialog.onclick=e=>{if(e.target===dialog&&outside)dialog.close()};
 dialog.onclose=()=>{if(!dialog.open){context=null;grid.replaceChildren()}};
 return {label};
}
