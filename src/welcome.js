import {mountSiteDialogs} from './site-dialogs.js';
import {draftKey} from './project-intent.js';
import {interiors} from './showcase.js';
import {houseStories,rooms,storyHome,storyPath,roomPath} from './house-stories.js';
import {mountOffer} from './site-offer.js';

const one=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const language=one('#language'),version=new URL(import.meta.url).search;
const original=new Map(all('[data-en]').map(n=>[n,n.textContent]));
const labels=new Map(all('[data-label]').map(n=>[n,n.getAttribute('aria-label')]));
const url=()=>new URL(location.href);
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

const menu=one('#sections-toggle'),sections=one('#sections');
function showMenu(open){
 menu.setAttribute('aria-expanded',String(open));
 sections.classList.toggle('open',open);
}
menu.onclick=()=>showMenu(!sections.classList.contains('open'));
sections.onclick=()=>showMenu(false);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&sections.classList.contains('open')){showMenu(false);menu.focus()}
});
function closeOutside(e){
 if(!sections.contains(e.target)&&!menu.contains(e.target))showMenu(false);
}
document.addEventListener('pointerdown',closeOutside);
document.addEventListener('focusin',closeOutside);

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
for(const home of houseStories.slice(6)){
 const card=document.createElement('a');
 card.href='./projects/'+storyPath(home.id);
 card.className='specimen';card.dataset.home=home.id;
 card.innerHTML='<span class="engraving"></span><span class="caption"><strong></strong><small></small></span>';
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
 plate.style.setProperty('--plate-scale',String(storyHome(card.dataset.home).plateScale));
 registerCut(plate.querySelector('img+img'));
}
function setParam(key,value){
 const target=url();
 if(value)target.searchParams.set(key,value);
 else target.searchParams.delete(key);
 history.replaceState(history.state,'',target);
}
function showHomes(){
 const filters=url().searchParams,key=filters.get('forms');
 const filtered=['joined','light','single'].includes(key);
 const allHomes=key==='all'||filtered;
 for(const home of houseStories){
  const card=moreHomes.get(home)??one('[data-home="'+home.id+'"]');
  card.hidden=filtered?key!==home.kind:!allHomes&&moreHomes.has(home);
  if(moreHomes.has(home)){
   card.querySelector('strong').textContent=tr(...home.title);
   card.querySelector('small').textContent=home.code+(home.detail?' · '+tr(...home.detail):'');
  }
 }
 expandHomes.setAttribute('aria-expanded',String(allHomes));
 expandHomes.textContent=allHomes&&!filtered?tr('Свернуть','Show fewer','Ver menos'):tr('Все дома','All designs','Todas las casas');
 expandHomes.onclick=()=>{
  const collapse=allHomes&&!filtered;
  setParam('forms',collapse?'':'all');
  showHomes();
  if(collapse||filtered)one('#houses').scrollIntoView();
  else moreHomes.values().next().value.focus({preventScroll:true});
 };
}

const container=one('#room-cards'),roomBar=one('#interiors .filters'),moreRooms=one('#all-rooms');
const kinds={all:['Все','All','Todo'],home:['Дом','Home','Casa'],studio:['Работа','Work','Trabajo'],
 wellness:['Йога и спа','Yoga & spa','Yoga y spa'],garden:['Сады','Gardens','Jardines']};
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
const openingRooms=['blue','water','yoga','music','library','plants'];
const cards=new Map();
function makeCard(item){
 const card=document.createElement('a');
 card.href='./projects/'+roomPath(item.id);
 card.dataset.story=item.id;
 card.innerHTML='<span class="frame"><img alt="" width="720" height="480" loading="lazy" decoding="async"></span>'+
  '<span class="caption"><strong></strong></span>';
 const img=card.querySelector('img');
 img.onerror=()=>{img.onerror=null;img.src+=(version?'&':'?')+'retry=1'};
 img.src='./assets/stories/'+item.id+'-s.jpg'+version;
 cards.set(item,card);
 return card;
}
function showRooms(){
 const params=url().searchParams;
 const key=filters.has(params.get('rooms'))?params.get('rooms'):'all';
 const expanded=params.get('more')==='rooms';
 for(const [id,button] of filters){
  button.textContent=tr(...kinds[id]);
  button.setAttribute('aria-pressed',String(key===id));
 }
 const choices=key==='all'?[...openingRooms.map(id=>interiors.find(item=>item.id===id)),...interiors.filter(item=>!openingRooms.includes(item.id))]:
  interiors.filter(item=>item.kind===key);
 const shown=expanded?choices:choices.slice(0,6);
 container.replaceChildren(...shown.map(item=>{
  const card=cards.get(item)??makeCard(item);
  card.querySelector('strong').textContent=tr(...rooms[item.id]);
  return card;
 }));
 moreRooms.hidden=choices.length<=6;
 moreRooms.setAttribute('aria-expanded',String(expanded));
 moreRooms.textContent=expanded?tr('Свернуть','Show fewer','Ver menos'):tr('Все варианты','All options','Ver todo');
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
