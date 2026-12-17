import {draftKey,saveIntent} from './project-intent.js';
import {houses,interiors,exampleLink,fitLink,canOfferFit,filtersFor,chaptersFor,otherView} from './showcase.js';

const one=selector=>document.querySelector(selector);
const dialog=one('#story'),photo=one('.shot'),language=one('#language');
const example=one('#example'),place=one('#place');
const version=new URL(import.meta.url).search;
const source=(item,suffix='')=>'./assets/stories/'+item.id+suffix+'.jpg'+version;
const retryURL=url=>url+(url.includes('?')?'&':'?')+'retry=1';
const swap=one('.other-view');
let english=false,hasProject=false,parts,cover,current,list,shown,model=false;
const tr=(a,b)=>english?b:a;
try{english=localStorage.getItem('gran-language')==='en'}catch{}

for(const node of document.querySelectorAll('[data-en]'))node.dataset.ru=node.textContent;
for(const node of document.querySelectorAll('[data-label]'))node.dataset.ruLabel=node.getAttribute('aria-label');
function ownProject(){
 try{
  const c=JSON.parse(localStorage.getItem(draftKey))?.c;
  parts=Array.isArray(c?.nodes)?c.nodes.length:0;
  hasProject=parts>0;
  cover=c?.space?.cover??'panels';
 }catch{hasProject=false}
 const browse=one('#interiors .section-head a');
 const unsupported=hasProject&&parts>2;
 browse.querySelector('span').textContent=unsupported?tr('Готовые проекты','Project gallery'):
  hasProject?tr('В мой купол','Fit to my dome'):tr('Подобрать интерьер','Browse interiors');
 browse.href=unsupported?'./editor.html?catalogue=project#group-form':'./editor.html?catalogue=interior#group-space';
 const label=one('#enter span');
 label.textContent=hasProject?tr('Продолжить проект','Continue project'):tr('Открыть редактор','Open editor');
}
function makeGallery(group,selector,parameter){
 const section=one(selector),target=section.querySelector('.spread');
 const bar=section.querySelector('.filters'),filters=filtersFor(group);
 const choices=new Map(),cards=new Map();
 let selected,items;
 const headings=new Map();
 for(const key of Object.keys(filters)){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.filter=key;
  button.setAttribute('aria-controls',target.id);
  button.onclick=()=>{
   if(selected===key)return;
   const url=new URL(location.href);
   if(key==='all')url.searchParams.delete(parameter);
   else url.searchParams.set(parameter,key);
   url.hash=selector;
   history.replaceState(history.state,'',url);
   render();
  };
  bar.append(button);
  choices.set(key,button);
 }
 const count=document.createElement('span');
 count.className='count';
 count.setAttribute('role','status');
 bar.append(count);

 function makeCard(item){
  const card=document.createElement('a');
  card.href='./projects/'+item.id+'/';
  card.dataset.story=item.id;
  card.innerHTML='<span class="frame"><img alt="" width="720" height="480"></span>'+
   '<span class="caption"><strong></strong><small></small></span>';
  const img=card.querySelector('img');
  img.loading='lazy';
  img.decoding='async';
  img.onerror=()=>{
   img.onerror=null;
   img.src=retryURL(source(item,'-s'));
  };
  img.src=source(item,'-s');
  cards.set(item,card);
  return card;
 }

 function render(){
  const requested=new URL(location.href).searchParams.get(parameter);
  const key=choices.has(requested)?requested:'all';
  for(const [id,button] of choices){
   button.textContent=tr(...filters[id]);
   button.setAttribute('aria-pressed',String(key===id));
  }
  if(key!==selected){
   selected=key;
   items=key==='all'?group:group.filter(item=>item.kind===key);
   const nodes=[];
   headings.clear();
   const chapters=key==='all'?chaptersFor(group):[{items}];
   for(const chapter of chapters){
    if(chapter.title){
     const h=document.createElement('h3');
     headings.set(h,chapter.title);
     nodes.push(h);
    }
    for(const item of chapter.items)nodes.push(cards.get(item)??makeCard(item));
   }
   target.replaceChildren(...nodes);
  }
  for(const [h,title] of headings)h.textContent=tr(...title);
  count.textContent=items.length+tr(' из ',' of ')+group.length;
  for(const item of items){
   const card=cards.get(item);
   card.querySelector('strong').textContent=tr(...item.title);
   card.querySelector('small').textContent=facts(item);
  }
 }
 return Object.assign(render,{selection:()=>items});
}
const modeButtons=one('.drawing-mode').querySelectorAll('button');
modeButtons.forEach((choice,index)=>{
 choice.onclick=()=>{
  one('.selection').classList.toggle('show-sections',index===1);
  modeButtons.forEach(button=>button.setAttribute('aria-pressed',String(choice===button)));
 };
});
// A still photograph has a single grazing reflection. Only update the
// photograph under the pointer. Touch, keyboard and reduced motion stay still.
const paperMotion=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
one('main').addEventListener('pointermove',event=>{
 if(!paperMotion.matches)return;
 const frame=event.target.closest('.frame');
 if(!frame)return;
 const box=frame.getBoundingClientRect();
 frame.style.setProperty('--glint',Math.round(100*(event.clientX-box.x)/box.width)+'%');
});

const drawForms=makeGallery(houses,'#houses','forms');
const drawRooms=makeGallery(interiors,'#interiors','rooms');
const facts=item=>item.code+(item.code.includes('×')?tr(' м',' m'):'')+' · '+tr(...item.detail);

function storyURL(item,view,share=false){
 const url=new URL(location.href);
 if(share)url.search='';
 if(item){
  url.searchParams.set('story',item.id);
  if(view)url.searchParams.set('view','model');
  else url.searchParams.delete('view');
  url.hash=interiors.includes(item)?'#interiors':'#houses';
 }else{
  url.searchParams.delete('story');
  url.searchParams.delete('view');
 }
 return url;
}
function restoreStory(){
 const params=new URL(location.href).searchParams;
 const item=[...houses,...interiors].find(it=>it.id===params.get('story'));
 if(!item){
  if(dialog.open)dialog.close();
  return;
 }
 const inside=interiors.includes(item);
 list=(inside?drawRooms:drawForms).selection();
 if(!list.includes(item))list=inside?interiors:houses;
 current=list.indexOf(item);
 model=params.get('view')==='model';
 present(item);
 if(!dialog.open)dialog.showModal();
}
window.addEventListener('popstate',()=>{drawForms();drawRooms();restoreStory()});

function translate(){
 document.documentElement.lang=english?'en':'ru';
 document.title=tr('GeoSatva — конструктор купольных домов','GeoSatva — 3D dome home designer');
 language.textContent=tr('EN','RU');
 language.lang=tr('en','ru');
 language.setAttribute('aria-label',tr('English','Русский'));
 for(const node of document.querySelectorAll('[data-en]'))node.textContent=tr(node.dataset.ru,node.dataset.en);
 for(const node of document.querySelectorAll('[data-label]'))node.setAttribute('aria-label',tr(node.dataset.ruLabel,node.dataset.label));
 ownProject();
 drawForms();
 drawRooms();
}
language.onclick=()=>{
 english=!english;
 try{localStorage.setItem('gran-language',english?'en':'ru')}catch{}
 translate();
};
swap.onclick=()=>present(otherView(shown));
function present(item=shown){
 shown=item;
 const inside=interiors.includes(item);
 swap.hidden=!otherView(item);
 swap.querySelector('span').textContent=inside?tr('Вид снаружи','See outside'):tr('Заглянуть внутрь','See inside');
 one('#story-title').textContent=tr(...item.title);
 one('.story-info p').textContent=tr(...item.caption);
 example.href=exampleLink(item,inside);
 const fitting=inside&&hasProject&&canOfferFit(item,parts,cover);
 example.textContent=hasProject?tr('Открыть пример','View example'):tr('Начать проект','Start a project');
 example.classList.toggle('primary',!fitting);
 place.hidden=!fitting;
 if(fitting)place.href=fitLink(item);
 else place.removeAttribute('href');
 showPlate();
}
let revision=0,loadingTimer;
const retryShot=one('.retry-shot'),loadingShot=one('.shot-loading');
retryShot.onclick=()=>{
 one('.scene-switch [aria-pressed=true]').focus({preventScroll:true});
 showPlate();
};
function resetShot(){
 clearTimeout(loadingTimer);
 retryShot.hidden=loadingShot.hidden=true;
}
async function showPlate(){
 const item=shown,id=++revision;
 shareResult.hidden=true;
 if(dialog.open)history.replaceState(history.state,'',storyURL(item,model));
 for(const btn of dialog.querySelectorAll('[data-plate]')){
  btn.setAttribute('aria-pressed',String((btn.dataset.plate==='model')===model));
 }
 const url=source(item,model?'-model':'');
 one('.project-facts').textContent=facts(item)+' · '+(model?tr('Кадр редактора','Editor view'):tr('Визуализация ИИ','AI visualisation'));
 photo.alt=tr(...item.title)+' · '+(model?tr('Кадр редактора','Editor view'):tr('Визуализация','Visualisation'));
 resetShot();
 photo.setAttribute('aria-busy','true');
 photo.hidden=model;
 if(model)photo.removeAttribute('src');
 else photo.src=source(item,'-s');
 loadingTimer=setTimeout(()=>loadingShot.hidden=false,450);
 // A project preview can show another camera. Retry the requested shot
 // once with a fresh URL, and never label a substitute as an editor view.
 for(const path of [url,retryURL(url)]){
  if(id!==revision)return;
  const full=new Image();
  full.src=path;
  try{
   await full.decode();
  }catch{
   if(id!==revision)return;
   if(path===url){
    await new Promise(resolve=>setTimeout(resolve,300));
    continue;
   }
   resetShot();
   retryShot.hidden=false;
   photo.setAttribute('aria-busy','false');
   return;
  }
  if(id!==revision)return;
  resetShot();
  photo.src=path;
  photo.hidden=false;
  photo.setAttribute('aria-busy','false');
  return;
 }
}
function handoff(event,action){
 if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 try{saveIntent(sessionStorage,event.currentTarget.href,action)}catch{}
}
example.onclick=e=>{if(!hasProject)handoff(e,'create')};
place.onclick=e=>handoff(e,'fit');
function step(n){
 current=(current+n+list.length)%list.length;
 present(list[current]);
}
dialog.querySelectorAll('[data-plate]').forEach(button=>{
 button.onclick=()=>{
  const requested=button.dataset.plate==='model';
  if(requested!==model){model=requested;showPlate()}
 };
});
one('.previous').onclick=()=>step(-1);
one('.next').onclick=()=>step(1);
one('.dismiss').onclick=()=>dialog.close();
dialog.onkeydown=e=>{
 if(e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();step(e.key==='ArrowRight'?1:-1);
};
let outside=false;
dialog.onpointerdown=e=>{outside=e.target===dialog};
dialog.onclick=e=>{if(e.target===dialog&&outside)dialog.close()};
dialog.onclose=()=>{
 if(dialog.open)return;
 ++revision;resetShot();photo.removeAttribute('src');photo.alt='';
 if(!new URL(location.href).searchParams.has('story'))return;
 if(history.state?.gallery)history.back();
 else{
  // A shared link has no underlying gallery history entry.
  history.replaceState(history.state,'',storyURL());
  const sourceCard=one('[data-story="'+shown.id+'"]');
  sourceCard?.focus({preventScroll:true});
  sourceCard?.scrollIntoView({block:'center',behavior:'instant'});
 }
};
const shareResult=one('.share-result');
let shareTimer;
one('.copy-link').onclick=async()=>{
 const url=storyURL(shown,model,true).href,id=revision;
 clearTimeout(shareTimer);
 try{
  await navigator.clipboard.writeText(url);
  if(id!==revision)return;
  shareResult.textContent=tr('Ссылка скопирована','Link copied');
  shareResult.hidden=false;
  shareTimer=setTimeout(()=>shareResult.hidden=true,2400);
 }catch{
  if(id!==revision)return;
  const input=document.createElement('input');
  input.readOnly=true;
  input.setAttribute('aria-label',tr('Ссылка на проект','Project link'));
  input.value=url;
  shareResult.replaceChildren(input);shareResult.hidden=false;
  input.select();
 }
};
window.addEventListener('pageshow',e=>{
 if(e.persisted){
  try{english=localStorage.getItem('gran-language')==='en'}catch{}
  translate();
  if(dialog.open)present();
 }
});
translate();
restoreStory();
