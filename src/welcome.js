import {draftKey,saveIntent} from './project-intent.js';
import {houses,interiors,exampleLink,fitLink} from './showcase.js';

const one=selector=>document.querySelector(selector);
const dialog=one('#story'),photo=one('.shot'),language=one('#language');
const example=one('#example'),place=one('#place');
const version=new URL(import.meta.url).search;
const source=(item,suffix='')=>'./assets/stories/'+item.id+suffix+'.jpg'+version;
let english=false,hasProject=false,current,list,model=false;
const tr=(a,b)=>english?b:a;
try{english=localStorage.getItem('gran-language')==='en'}catch{}

for(const node of document.querySelectorAll('[data-en]'))node.dataset.ru=node.textContent;
for(const node of document.querySelectorAll('[data-label]'))node.dataset.ruLabel=node.getAttribute('aria-label');
function ownProject(){
 try{hasProject=!!JSON.parse(localStorage.getItem(draftKey))?.c?.nodes?.length}catch{hasProject=false}
 one('#interiors .section-head a span').textContent=hasProject?tr('В мой купол','Fit to my dome'):tr('Подобрать интерьер','Browse interiors');
 const label=one('#enter span');
 label.textContent=hasProject?tr('Продолжить проект','Continue project'):tr('Открыть редактор','Open editor');
}
function translate(){
 document.documentElement.lang=english?'en':'ru';
 document.title=tr('GeoSatva — конструктор купольных домов','GeoSatva — 3D dome home designer');
 language.textContent=tr('EN','RU');
 language.lang=tr('en','ru');
 language.setAttribute('aria-label',tr('English','Русский'));
 for(const node of document.querySelectorAll('[data-en]'))node.textContent=tr(node.dataset.ru,node.dataset.en);
 for(const node of document.querySelectorAll('[data-label]'))node.setAttribute('aria-label',tr(node.dataset.ruLabel,node.dataset.label));
 ownProject();
 for(const group of [houses,interiors]){
  const target=one(group===houses?'#houses .spread':'#interiors .spread');
  if(!target.children.length){
   // Static content only. No presets or saved text enter the markup.
   for(const [index,item] of group.entries()){
    const itemButton=document.createElement('button');
    itemButton.type='button';
    itemButton.setAttribute('aria-haspopup','dialog');
    itemButton.setAttribute('aria-controls','story');
    itemButton.dataset.story=item.id;
    itemButton.innerHTML='<span class="frame"><img alt="" width="720" height="480"></span>'+
     '<span class="caption"><strong></strong><small></small><svg aria-hidden="true"><use href="#arrow"/></svg></span>';
    const img=itemButton.querySelector('img');
    img.loading=group===houses&&index<2?'eager':'lazy';
    img.decoding='async';
    if(group===houses&&!index)img.fetchPriority='high';
    img.src=source(item,'-s');
    itemButton.querySelector('small').textContent=item.code;
    itemButton.onclick=()=>{
     list=group;current=index;model=false;
     present();
     dialog.showModal();
     dialog.scrollTop=0;
    };
    target.append(itemButton);
   }
  }
  group.forEach((item,i)=>{target.children[i].querySelector('strong').textContent=tr(...item.title)});
 }
}
language.onclick=()=>{
 english=!english;
 try{localStorage.setItem('gran-language',english?'en':'ru')}catch{}
 translate();
};
function present(){
 const item=list[current],inside=list===interiors;
 one('#story-title').textContent=tr(...item.title);
 one('.story-info p').textContent=tr(...item.caption);
 example.href=exampleLink(item,inside);
 const fitting=inside&&hasProject;
 example.textContent=hasProject?tr('Открыть пример','View example'):tr('Начать проект','Start a project');
 example.classList.toggle('primary',!fitting);
 place.hidden=!fitting;
 if(fitting)place.href=fitLink(item);
 else place.removeAttribute('href');
 showPlate();
}
let revision=0;
function showPlate(){
 const item=list[current],id=++revision;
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
 present();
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
