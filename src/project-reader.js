import {draftKey,saveIntent} from './project-intent.js';
import {amounts,readRate,checked} from './project-budget.js';

const one=(selector,root=document)=>root.querySelector(selector);
const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
const lang=one('#language'),info=document.body.dataset;
const original=new Map(all('[data-en]').map(node=>[node,node.textContent]));
const labels=new Map(all('[data-label]').map(node=>[node,node.getAttribute('aria-label')]));
let english=false;
const tr=(a,b)=>english?b:a;
const decimal=value=>value==null?'':String(value).replace('.',tr(',','.'));
const money=n=>n==null?'—':n.toLocaleString(tr('ru-RU','en-US'))+' ₽';

function readLanguage(){
 try{english=localStorage.getItem('gran-language')==='en'}catch{}
}
function translate(){
 document.documentElement.lang=tr('ru','en');
 for(const [node,ru] of original)node.textContent=tr(ru,node.dataset.en);
 for(const [node,ru] of labels)node.setAttribute('aria-label',tr(ru,node.dataset.label));
 lang.textContent=tr('EN','RU');
 lang.lang=tr('en','ru');
 lang.setAttribute('aria-label',tr('English','Русский'));
 for(const img of all('[data-alt]')){
  img.dataset.ruAlt??=img.alt;
  img.alt=tr(img.dataset.ruAlt,img.dataset.alt);
 }
 const choice=one('.room-links [aria-current]');
 document.title='GeoSatva · '+one('#project-title').textContent+(choice?' · '+choice.textContent:'');
 for(const {input} of rows){
  const n=readRate(input.value);
  if(!Number.isNaN(n))input.value=decimal(n);
 }
 updateBill();
}
lang.onclick=()=>{
 english=!english;
 try{localStorage.setItem('gran-language',english?'en':'ru')}catch{}
 translate();
};

// Connect the uncaptioned photographs to the same choices in the room list.
// Native links retain back/forward history and work without scripts.
for(const photo of all('a.opening-image')){
 const room=all('.room-links a').find(link=>link.href===photo.href);
 if(!room)continue;
 for(const [from,to] of [[photo,room],[room,photo]]){
  const sync=()=>to.classList.toggle('related',from.matches(':hover,:focus-visible'));
  for(const name of ['pointerenter','pointerleave','focus','blur'])from.addEventListener(name,sync);
 }
}

// A direct visit is a preview. Forward an editable draft only on an
// intentional click, using the editor's one-use handoff.
const opening=one('#open-design'),fit=one('#fit-design');
function setActions(){
 let draft;
 try{draft=JSON.parse(localStorage.getItem(draftKey))?.c}catch{}
 const count=draft?.nodes?.length??0;
 if(fit)fit.hidden=!((count===1&&info.pair!=='1'||count===2)&&
  (!info.cover||info.cover===(draft?.space?.cover??'panels')));
 function onClick(action){
  return e=>{
   if(e.button||e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return;
   try{saveIntent(sessionStorage,e.currentTarget.href,action)}catch{}
  };
 }
 opening.onclick=count?null:onClick('create');
 if(fit)fit.onclick=onClick('fit');
}
window.addEventListener('pageshow',e=>{
 if(e.persisted){readLanguage();translate();setActions()}
});
window.addEventListener('storage',e=>{
 if(e.key===draftKey)setActions();
 if(e.key==='gran-language'){readLanguage();translate()}
});

const drawing=one('[data-switcher]');
const view=one('.spec-view');
const layers=all('[data-layer-view]',view),choices=all('[data-choice]',drawing);
function showLayer(key){
 for(const figure of layers)figure.hidden=figure.dataset.layerView!==key;
 one('[data-air-note]').hidden=key!=='air';
 for(const button of choices)button.setAttribute('aria-pressed',String(key===button.dataset.choice));
}
for(const btn of choices)btn.onclick=()=>showLayer(btn.dataset.choice);

const systems=all('[data-system]'),drawings=all('[data-system-plate]'),notes=all('[data-system-note]');
function showSheet(key){
 const chosen=systems.find(button=>button.dataset.system===key)??systems[0];
 for(const control of systems)control.setAttribute('aria-pressed',String(control===chosen));
 for(const note of notes)note.setAttribute('aria-hidden',String(note.dataset.systemNote!==chosen.dataset.system));
 for(const sheet of drawings)sheet.hidden=sheet.dataset.systemPlate!==chosen.dataset.system;
}
function readSheet(){
 const key=new URLSearchParams(location.search).get('sheet');
 if(systems.length)showSheet(key);
}
for(const button of systems)button.onclick=()=>{
 const key=button.dataset.system;
 showSheet(key);
 const url=new URL(location.href);
 url.searchParams.set('sheet',key);
 url.hash='systems';
 history.replaceState(history.state,'',url);
};
readSheet();
window.addEventListener('popstate',readSheet);

const share=one('#copy-project'),shareStatus=one('.share-status');
const shareInput=one('.share-project input');
let shareTimer;
share.onclick=async()=>{
 const url=new URL(info.path,location.href);
 clearTimeout(shareTimer);
 shareInput.hidden=true;
 shareStatus.textContent='';
 try{
  await navigator.clipboard.writeText(url.href);
  shareStatus.textContent=tr('Ссылка скопирована','Link copied');
  shareTimer=setTimeout(()=>shareStatus.textContent='',2600);
 }catch{
  shareInput.value=url.href;
  shareInput.hidden=false;
  shareInput.focus();
  shareInput.select();
 }
};

// On a failed request retry only the same view at its published URL.
function enableRetry(img){
 let attempts=0;
 function recover(){
  if(!img.isConnected)return;
  if(!attempts++){
   img.removeAttribute('srcset');
   const url=new URL(img.src);url.searchParams.set('retry','1');
   img.src=url.href;
  }else if(img.dataset.small){
   img.src=img.dataset.small;
   delete img.dataset.small;
  }else{
   img.alt=tr('Кадр недоступен','Image unavailable');
   img.classList.add('unavailable');
  }
 }
 img.addEventListener('error',recover);
 if(img.complete&&!img.naturalWidth&&img.hasAttribute('src'))recover();
}
for(const img of all('main img'))enableRetry(img);

const popup=one('#enlarge'),contents=one('.detail-body'),zoom=one('#bigger');
const picker=one('#module-picker'),code=one('#panel-code'),panelPage=one('#panel-page');
function selectPanel(value){
 code.value=value;
 const page=code.selectedOptions[0]?.dataset.page;
 for(const shape of all('[data-module]',contents))shape.classList.toggle('picked',shape.dataset.module===value);
 panelPage.hidden=!page;
 if(page){
  panelPage.textContent=tr('PDF · стр. ','PDF · p. ')+page;
  panelPage.href=panelPage.dataset.file+'#page='+page;
 }else panelPage.removeAttribute('href');
}
if(picker){
 code.onchange=()=>selectPanel(code.value);
 contents.addEventListener('click',e=>{
  const part=e.target.closest('[data-module]')?.dataset.module;
  if(part)selectPanel(code.value===part?'':part);
 });
}
let trigger;
function scaleDetail(on){
 zoom.setAttribute('aria-pressed',String(on));
 zoom.querySelector('span').textContent=on?tr('Уместить','Fit'):tr('Увеличить','Zoom');
 contents.classList.toggle('magnified',on);
 contents.scrollTo({left:Math.max(0,contents.scrollWidth-contents.clientWidth)/2,top:Math.max(0,contents.scrollHeight-contents.clientHeight)/2,behavior:'instant'});
}
for(const btn of all('[data-zoom]'))btn.onclick=()=>{
 trigger=btn;
 const svg=btn.dataset.zoom==='systems'?one('[data-system-plate]:not([hidden]) svg',btn):
  one(english?'.en-plan svg':'.ru-plan svg',btn);
 contents.replaceChildren(svg.cloneNode(true));
 if(picker){
  picker.hidden=!one('[data-module]',contents);
  if(!picker.hidden)selectPanel('');
 }
 popup.showModal();
 scaleDetail(false);
};
zoom.onclick=()=>scaleDetail(zoom.getAttribute('aria-pressed')!=='true');
one('#close').onclick=()=>popup.close();
popup.addEventListener('click',e=>{if(e.target===popup)popup.close()});
popup.addEventListener('close',()=>{
 contents.replaceChildren();
 if(picker)picker.hidden=true;
 trigger?.focus({preventScroll:true});
});

const rows=all('[data-material]').map(el=>({
 key:el.dataset.material,quantity:Number(el.dataset.quantity),rate:readRate(el.dataset.rate),
 input:one('input',el),value:one('output',el),name:one('label',el),source:one('a',el)?.href,
 unit:el.dataset.unit
}));
const sheet=one('#sheet'),total=one('#subtotal');
function updateBill(){
 const prices={};
 let bad=false;
 for(const row of rows){
  const n=readRate(row.input.value);
  const invalid=Number.isNaN(n);
  row.input.setAttribute('aria-invalid',String(invalid));
  if(invalid)bad=true;
  prices[row.key]=n;
 }
 const result=amounts(rows,prices);
 for(const [i,row] of rows.entries())row.value.textContent=money(result.lines[i]);
 one('#included b').textContent=(rows.length-result.missing)+' / '+rows.length;
 one('#bad-price').hidden=!bad;
 total.textContent=money(result.subtotal);
 sheet.hidden=bad||result.subtotal==null;
 if(sheet.hidden){sheet.removeAttribute('href');return}
 // Locale-aware CSV with sources and the same rounding as the displayed bill.
 const csv=[
  ['GeoSatva',one('#project-title').textContent,checked],
  [tr('Позиция','Material'),tr('Количество','Quantity'),tr('Единица','Unit'),tr('Цена, ₽','Rate, ₽'),tr('Сумма, ₽','Cost, ₽'),tr('Источник примера','Example source')],
  ...rows.map((row,i)=>[row.name.textContent,decimal(row.quantity),tr(row.unit==='set'?'компл.':row.unit.replace('m','м'),row.unit),
   decimal(prices[row.key]),decimal(result.lines[i]),row.source??'']),
  [tr('Итого по указанным ставкам','Priced items only'),'','','',decimal(result.subtotal)],
  [one('.worksheet .note').textContent.trim().replace(/\s+/g,' ')]
 ];
 const content=csv.map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(tr(';',','))).join('\r\n');
 sheet.download='GeoSatva-'+info.key+'-materials.csv';
 sheet.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeff'+content);
}
for(const {input} of rows)input.oninput=updateBill;
one('#reset-rates').onclick=()=>{
 for(const row of rows)row.input.value=decimal(row.rate);
 updateBill();
};
readLanguage();
translate();
setActions();
