import {roomPhotos} from './room-life.js';
import {mountSiteDialogs} from './site-dialogs.js';
import {draftKey} from './project-intent.js';
import {interiors} from './showcase.js';
import {roomHomes,additionalRooms,homeCatalogue as catalogue,rooms,storyHome,roomPath,homeLabel,layoutsFor} from './house-stories.js';
import {mountOffer} from './site-offer.js';

const one=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const language=one('#language'),version=new URL(import.meta.url).search;
const original=new Map(all('[data-en]').map(n=>[n,n.textContent]));
const labels=new Map(all('[data-label]').map(n=>[n,n.getAttribute('aria-label')]));
const url=()=>new URL(location.href);
if(location.hash==='#room-editions'){
 const target=url();target.hash='interiors';target.searchParams.set('more','rooms');
 history.replaceState(history.state,'',target);
}
const legacy=url().searchParams.get('story');
// Old shared URLs open the house and selected view. The photo viewer was retired.
if(storyHome(legacy))location.replace('./projects/'+roomPath(legacy));
function readLanguage(){
 try{
  if(localStorage.getItem('geosatva-landing-language')==='es')return 'es';
  if(localStorage.getItem('gran-language')==='en')return 'en';
 }catch{}
 return 'ru';
}
let lang=readLanguage();
const tr=(a,b,c)=>lang==='en'?b:lang==='es'?c:a;
const offer=mountOffer(lang);
mountSiteDialogs();
function ownProject(){
 let parts=0;
 try{
  const c=JSON.parse(localStorage.getItem(draftKey))?.c;
  if(Array.isArray(c?.nodes))parts=c.nodes.length;
 }catch{}
 const browse=one('#interiors .section-head a');
 browse.querySelector('span').textContent=parts>2?tr('Проекты в редакторе','Editor gallery','Proyectos en el editor'):
  tr('Свой интерьер в редакторе','Open interior editor','Diseñar un interior');
 browse.href=parts>2?'./editor.html?catalogue=project#group-form':'./editor.html?catalogue=interior#group-space';
 one('#enter span').textContent=parts?tr('Продолжить проект','Continue project','Continuar proyecto'):
  tr('Открыть редактор','Open editor','Abrir editor');
}

// Only unveil a decoded, registered cut. The exterior stays fully painted.
function registerCut(img){
 const ready=async()=>{
  try{await img.decode()}catch{if(!img.naturalWidth)return}
  img.parentElement?.classList.add('registered');
 };
 if(img.complete)ready();
 else img.addEventListener('load',ready,{once:true});
}
const homes=one('#house-cards'),expandHomes=one('#all-houses');
const moreHomes=new Map();
const library=[...interiors,...additionalRooms,...roomHomes.flatMap(home=>home.items)];
let livingPlans={};
for(const home of catalogue.slice(6)){
 const card=document.createElement('a');
 card.href='./projects/'+home.id+'/';
 card.className='specimen';card.dataset.home=home.id;
 card.innerHTML='<span class="engraving"></span><span class="caption"><strong></strong></span>';
 for(const suffix of ['','-cut']){
  const img=document.createElement('img');
  img.width=img.height=800;img.alt='';img.loading='lazy';img.decoding='async';
  img.src='./assets/plates/ink-'+home.id+suffix+'.svg'+version;
  card.firstElementChild.append(img);
 }
 moreHomes.set(home,card);card.hidden=true;homes.append(card);
}
// Set this once on the shared frame, before either view needs to decode.
for(const card of homes.querySelectorAll('[data-home]')){
 const plate=card.querySelector('.engraving');
 const example=document.createElement('span');
 example.className='section-label';
 plate.append(example);
 const caption=card.querySelector('.caption');
 caption.querySelector('small')?.remove();
 const meta=document.createElement('small');
 meta.className='home-meta';
 caption.append(meta);
 plate.style.setProperty('--plate-scale',String(catalogue.find(home=>home.id===card.dataset.home).plateScale));
 registerCut(plate.querySelector('img+img'));
}
function setParam(key,value){
 const target=url();
 if(value)target.searchParams.set(key,value);
 else target.searchParams.delete(key);
 history.replaceState(history.state,'',target);
}
const formBar=one('#form-filters'),cutMode=one('#cut-mode');
const formGroups={
 featured:['Основные','Core models','Principales'],
 single:['Одиночные','Single','Individuales'],joined:['Составные','Joined','Compuestas'],
 light:['Лёгкие','Lightweight','Ligeras'],hexa:['HEXA'],tria:['TRIA'],zome:['ZOME'],all:['Все','All','Todas']
};
const defaultForms='featured';
function matches(home,key){
 if(key==='featured')return !moreHomes.has(home);
 if(key==='all'||home.kind===key)return true;
 return {HEXA:'hexa',TRIA:'tria',ZOME:'zome',HD:'hexa',TD:'tria',ZD:'zome'}[home.code.match(/^[A-Z]+/)[0]]===key;
}
for(const key of Object.keys(formGroups)){
 const button=document.createElement('button');
 button.type='button';button.dataset.forms=key;
 button.setAttribute('aria-controls',homes.id);
 button.onclick=()=>{setParam('forms',key===defaultForms?'':key);showHomes()};
 formBar.append(button);
}
cutMode.onclick=()=>{setParam('cuts',url().searchParams.get('cuts')==='1'?'':'1');showHomes()};
function showHomes(){
 const filters=url().searchParams,requested=filters.get('forms');
 const key=Object.hasOwn(formGroups,requested)?requested:defaultForms;
 const cuts=filters.get('cuts')==='1';
 cutMode.setAttribute('aria-pressed',String(cuts));
 homes.classList.toggle('show-cuts',cuts);
 for(const button of formBar.children){
  const id=button.dataset.forms,words=formGroups[id];
  button.textContent=(words.length===1?words[0]:tr(...words))+' '+catalogue.filter(h=>matches(h,id)).length;
  button.setAttribute('aria-pressed',String(id===key));
 }
 for(const home of catalogue){
  const card=moreHomes.get(home)??one('[data-home="'+home.id+'"]');
  card.hidden=!matches(home,key);
  card.querySelector('strong').textContent=tr(...homeLabel(home));
  const items=[...home.items,...layoutsFor(home)];
  const sizes=[...new Set(items.map(item=>livingPlans[item.example]?.beds).filter(Boolean))].sort((a,b)=>a-b);
  const uses=new Set(items.map(roomGroup).filter(Boolean));
  const spaces=items.map(v=>v.detail?.[0]?.match(/^(\d+) (?:мест[ао]?|музыканта|кресла|рабочих места)$/)?.[1]).filter(Boolean);
  const type=home.type==='saucer'?tr('Павильон','Pavilion','Pabellón'):
   sizes.length?tr('Жилые планировки','Residential layouts','Planos residenciales'):
   ['film','room-garden'].includes(home.id)?tr('Сад и отдых','Garden & leisure','Jardín y descanso'):
   uses.size===1&&uses.has('work')?tr('Работа','Work','Trabajo'):
   uses.size===1&&uses.has('library')?tr('Библиотека','Library','Biblioteca'):
   uses.size===1&&uses.has('practice')?tr('Зал для занятий','Practice hall','Sala de práctica'):'';
  const capacity=sizes.length>1?sizes[0]+'–'+sizes.at(-1):sizes[0];
  const seats=home.type==='saucer'?8:uses.size===1&&new Set(spaces).size===1?spaces[0]:null;
  const meta=card.querySelector('.home-meta');
  meta.textContent=type;
  if(capacity||seats){
   const badge=document.createElement('span');
   badge.className='capacity';
   badge.setAttribute('aria-label',(capacity||seats)+' '+(capacity?
    tr('постоянных спальных мест','permanent beds','plazas para dormir'):tr('мест по планировке','places shown in the layout','plazas en el plano')));
   badge.innerHTML='<svg aria-hidden="true"><use href="#person"/></svg><span aria-hidden="true">'+(capacity||seats)+'</span>';
   meta.append(badge);
  }
  meta.hidden=!meta.textContent;
  card.querySelector('.section-label').textContent=home.shape&&home.id!=='hd5'||['td6','zd7','wings','duet','tent'].includes(home.id)?
   tr('Разрез','Section','Sección'):tr('Пример интерьера','Interior example','Ejemplo de interior');
 }
 expandHomes.setAttribute('aria-expanded',String(key==='all'));
 expandHomes.textContent=key==='all'?tr('Свернуть','Show fewer','Ver menos'):tr('Все дома','All designs','Todas las casas')+' · '+catalogue.length;
 expandHomes.onclick=()=>{
  setParam('forms',key==='all'?'':'all');
  showHomes();
  if(key!=='featured')one('#houses').scrollIntoView();
  else moreHomes.values().next().value.focus({preventScroll:true});
 };
}

const container=one('#room-cards'),roomBar=one('#interiors .filters'),moreRooms=one('#all-rooms');
const kinds={all:['Все','All','Todo'],living:['Для жизни','Living','Vivir'],work:['Работа','Work','Trabajo'],
 library:['Библиотеки','Libraries','Bibliotecas'],water:['Бассейны и спа','Pools & spa','Piscinas y spa'],
 public:['Общественные пространства','Public spaces','Espacios públicos'],practice:['Йога','Yoga','Yoga'],garden:['Сады','Gardens','Jardines']};
function roomGroup(item){
 if(item.type||item.home)return item.kind;
 if(item.id==='library')return 'library';
 if(['practice','yoga'].includes(item.id))return 'practice';
 return {home:'living',studio:'work',wellness:'water',garden:'garden'}[item.kind];
}
const filters=new Map();
for(const key of Object.keys(kinds)){
 const control=document.createElement('button');
 control.type='button';
 control.dataset.filter=key;
 control.setAttribute('aria-controls',container.id);
 control.onclick=()=>{
  setParam('rooms',key==='all'?'':key);
  setParam('more','');
  showRooms();
 };
 roomBar.append(control);filters.set(key,control);
}
const openingRooms=['kids','blue','water','music','library','plants'];
const cards=new Map();
function makeCard(item){
 const card=document.createElement('a');
 card.href='./projects/'+(item.path??roomPath(item.id));
 card.dataset.story=item.id;
 card.innerHTML='<span class="frame"><img alt="" width="720" height="480" loading="lazy" decoding="async"></span>'+
  '<span class="caption"><strong></strong></span>';
 const img=card.querySelector('img');
 img.onerror=()=>{img.onerror=null;img.src+=(version?'&':'?')+'retry=1'};
 img.src=item.home?'./assets/living/'+item.example+'-photo.jpg'+version:item.type?'./assets/rooms/'+(roomPhotos[item.id]?.inside??item.id)+'.jpg'+version:'./assets/stories/'+item.id+'-photo.jpg'+version;
 card.lastElementChild.append(document.createElement('small'));
 cards.set(item,card);
 return card;
}
function showRooms(){
 const params=url().searchParams;
 const requested=params.get('rooms');
 const legacyKey=new Map([['home','living'],['studio','work'],['wellness','water']]);
 const key=filters.has(requested)?requested:legacyKey.get(requested)??'all';
 const expanded=params.get('more')==='rooms';
 for(const [id,button] of filters){
  button.textContent=tr(...kinds[id]);
  button.setAttribute('aria-pressed',String(key===id));
 }
 const active=filters.get(key);
 const dx=active.getBoundingClientRect().left-roomBar.getBoundingClientRect().left;
 if(dx<0||dx+active.offsetWidth>roomBar.clientWidth)roomBar.scrollLeft+=dx+(active.offsetWidth-roomBar.clientWidth)/2;
 const choices=key==='all'?[...openingRooms.map(id=>interiors.find(item=>item.id===id)),...library.filter(item=>!openingRooms.includes(item.id))]:
  library.filter(item=>roomGroup(item)===key);
 const shown=expanded?choices:choices.slice(0,6);
 container.replaceChildren(...shown.map(item=>{
  const card=cards.get(item)??makeCard(item);
  card.querySelector('strong').textContent=tr(...(item.name??rooms[item.id]));
  const home=item.home?catalogue.find(h=>h.id===item.home):item.type?catalogue.find(h=>h.type===item.type):storyHome(item.id);
  card.querySelector('small').textContent=tr(...homeLabel(home));
  card.title=card.querySelector('strong').textContent+' · '+card.querySelector('small').textContent;
  return card;
 }));
 moreRooms.hidden=choices.length<=6;
 moreRooms.setAttribute('aria-expanded',String(expanded));
 moreRooms.textContent=expanded?tr('Свернуть','Show fewer','Ver menos'):tr('Все варианты','All options','Ver todo')+' · '+choices.length;
 moreRooms.onclick=()=>{
  setParam('more',expanded?'':'rooms');
  showRooms();
  if(expanded)one('#interiors').scrollIntoView();
  else container.children[6]?.focus({preventScroll:true});
 };
}
const motion=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
container.addEventListener('pointermove',event=>{
 if(!motion.matches)return;
 const frame=event.target.closest('.frame');
 if(!frame)return;
 const box=frame.getBoundingClientRect();
 frame.style.setProperty('--glint',Math.round(100*(event.clientX-box.x)/box.width)+'%');
});

function translate(){
 document.documentElement.lang=lang;
 for(const img of all('img[data-alt]')){
  img.dataset.ruAlt??=img.alt;
  img.alt=tr(img.dataset.ruAlt,img.dataset.alt,img.dataset.altEs);
 }
 document.title=tr('Геосатва — купольные дома и домокомплекты','GeoSatva — Dome homes and kits','GeoSatva — Casas geodésicas y kits');
 language.value=lang;
 for(const [node,ru] of original)node.textContent=tr(ru,node.dataset.en,node.dataset.es);
 for(const [node,ru] of labels)node.setAttribute('aria-label',tr(ru,node.dataset.label,node.dataset.labelEs??node.dataset.label));
 ownProject();showHomes();showRooms();offer.setLanguage(lang);
}
language.onchange=()=>{
 lang=language.value;
 try{
  if(lang==='es')localStorage.setItem('geosatva-landing-language','es');
  else localStorage.removeItem('geosatva-landing-language');
  // Project sheets and the editor support Russian and English.
  localStorage.setItem('gran-language',lang==='ru'?'ru':'en');
 }catch{}
 translate();
};
window.addEventListener('pageshow',e=>{
 if(e.persisted){lang=readLanguage();translate()}
});
window.addEventListener('popstate',()=>{showHomes();showRooms()});
translate();
fetch('./assets/living/plans.json'+version)
 .then(response=>response.ok?response.json():{})
 .then(data=>{livingPlans=data;showHomes()})
 .catch(()=>{});

// A browser Back retains its own scroll history. The explicit return link
// also works after visiting several room pages in the same catalogue.
document.addEventListener('click',event=>{
 const card=event.target.closest('a[data-home],a[data-story]');
 if(!card)return;
 const key=card.dataset.home?'houses':'interiors';
 try{sessionStorage.setItem('gs-origin',JSON.stringify({key,query:location.search,card:card.dataset.home||card.dataset.story,
  offset:card.getBoundingClientRect().top,strip:(key==='houses'?formBar:roomBar).scrollLeft}))}catch{}
});
if(location.hash==='#return'){
 try{
  const {key,card,offset,strip}=JSON.parse(sessionStorage.getItem('gs-origin'));
  const anchor=key==='houses'?homes:container;
  const target=[...anchor.children].find(a=>(a.dataset.home||a.dataset.story)===card&&!a.hidden);
  history.replaceState(history.state,'',location.pathname+location.search+'#'+key);
  if(target)document.fonts.ready.then(()=>{
   (key==='houses'?formBar:roomBar).scrollLeft=strip;
   target.focus({preventScroll:true});
   window.scrollBy({top:target.getBoundingClientRect().top-Math.min(innerHeight-100,offset),behavior:'instant'});
  });
  else one('#'+key)?.scrollIntoView();
 }catch{one('#houses').scrollIntoView()}
}

const sectionLinks=[...document.querySelectorAll('#sections a[href^="#"]')].map(link=>({link,target:one(link.hash)}));
let activeSection;
function markSection(){
 const current=sectionLinks.findLast(({target})=>target&&target.getBoundingClientRect().top<=innerHeight*.32)?.link;
 if(current===activeSection)return;
 activeSection?.removeAttribute('aria-current');
 current?.setAttribute('aria-current','location');
 activeSection=current;
}
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',markSection);
window.addEventListener('pageshow',markSection);
markSection();
