import {draftKey,saveIntent} from './project-intent.js';
import {houses,interiors,exampleLink,fitLink,canOfferFit,filtersFor,spreadColumns,otherView} from './showcase.js';

const one=selector=>document.querySelector(selector);
const dialog=one('#story'),photo=one('.shot'),language=one('#language');
const example=one('#example'),place=one('#place');
const version=new URL(import.meta.url).search;
const source=(item,suffix='')=>'./assets/stories/'+item.id+suffix+'.jpg'+version;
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

 function makeCard(item,index){
  const button=document.createElement('button');
  button.type='button';
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls','story');
  button.dataset.story=item.id;
  button.innerHTML='<span class="frame"><img alt="" width="720" height="480"></span>'+
   '<span class="caption"><strong></strong><small></small><svg aria-hidden="true"><use href="#arrow"/></svg></span>';
  const img=button.querySelector('img');
  img.loading=group===houses&&index<2?'eager':'lazy';
  img.decoding='async';
  if(group===houses&&!index)img.fetchPriority='high';
  img.src=source(item,'-s');
  button.onclick=()=>{
   list=items;
   current=list.indexOf(item);
   model=false;
   present(item);
   dialog.showModal();
   dialog.scrollTop=0;
  };
  cards.set(item,button);
  return button;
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
   const widths=spreadColumns(items.length,group===interiors);
   target.replaceChildren(...items.map((item,i)=>{
    const card=cards.get(item)??makeCard(item,i);
    card.dataset.span=widths[i];
    return card;
   }));
  }
  count.textContent=tr('Показано ','Showing ')+items.length+tr(' из ',' of ')+group.length;
  for(const item of items){
   const card=cards.get(item);
   card.querySelector('strong').textContent=tr(...item.title);
   card.querySelector('small').textContent=item.code+(item.code.includes('×')?tr(' м',' m'):'');
  }
 }
 return render;
}
const drawForms=makeGallery(houses,'#houses','forms');
const drawRooms=makeGallery(interiors,'#interiors','rooms');
window.addEventListener('popstate',()=>{drawForms();drawRooms()});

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
let revision=0;
function showPlate(){
 const item=shown,id=++revision;
 for(const btn of dialog.querySelectorAll('[data-plate]')){
  btn.setAttribute('aria-pressed',String((btn.dataset.plate==='model')===model));
 }
 const url=source(item,model?'-model':'');
 photo.alt=tr(...item.title)+' · '+(model?tr('Кадр редактора','Editor view'):tr('Визуализация','Visualisation'));
 photo.setAttribute('aria-busy','true');
 photo.src=model?url:source(item,'-s');
 const full=new Image();
 full.src=url;
 full.decode().then(()=>{
  if(id===revision)photo.src=url;
 }).catch(()=>{
  if(id===revision&&model&&item.example)photo.src='./assets/projects/'+String(item.example).padStart(2,'0')+'.jpg'+version;
 }).finally(()=>{
  if(id===revision)photo.setAttribute('aria-busy','false');
 });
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
 if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();step(e.key==='ArrowRight'?1:-1);
};
let outside=false;
dialog.onpointerdown=e=>{outside=e.target===dialog};
dialog.onclick=e=>{if(e.target===dialog&&outside)dialog.close()};
dialog.onclose=()=>{++revision;photo.removeAttribute('src')};
window.addEventListener('pageshow',e=>{
 if(e.persisted){
  try{english=localStorage.getItem('gran-language')==='en'}catch{}
  translate();
  if(dialog.open)present();
 }
});
translate();
