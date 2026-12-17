import {mountSiteDialogs,connectDialog} from './site-dialogs.js';
import {draftKey} from './project-intent.js';
import {amounts,readRate,checked,ruUnit} from './project-budget.js';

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
 const lead=one('.opening-image img');
 document.title='GeoSatva · '+one('#project-title').textContent+' · '+lead.alt;
 if(picker)selectPanel(code.value);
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

// A direct visit is a preview. Forward an editable draft only on an
// intentional click, using the editor's one-use handoff.
const opening=one('#open-design'),fit=one('#fit-design');
function setActions(){
 let draft;
 try{draft=JSON.parse(localStorage.getItem(draftKey))?.c}catch{}
 const count=draft?.nodes?.length??0;
 if(fit)fit.hidden=!((count===1&&info.pair!=='1'||count===2)&&
  (!info.cover||info.cover===(draft?.space?.cover??'panels')));
 if(count)delete opening.dataset.intent;
 else opening.dataset.intent='create';
 if(fit)fit.dataset.intent='fit';
}
window.addEventListener('pageshow',e=>{
 if(e.persisted){readLanguage();translate();setActions()}
});
window.addEventListener('storage',e=>{
 if(e.key===draftKey)setActions();
 if(e.key==='gran-language'){readLanguage();translate()}
});

// Hover is transient. A tap can hold a highlight while the user scrolls
// between the drawing and its dimensions on a small screen.
const view=one('.spec-view');
const figures=all('[data-layer-view]',view);
const dimensions=all('.dimension[data-metric]');
const cards=all('[data-highlight]',view);
const targets=[...dimensions,...(view.matches('button')?[view]:[])];
const idle=figures.some(img=>img.dataset.layerView==='empty')?'empty':'cut';
let held=null,pointed=null,keyboard=null,revision=0;
function preview(){
 const target=pointed??keyboard??held;
 const key=target?.dataset.metric;
 const layer=target===view?'cut':key==='windows'||key==='roof'?'shell':idle;
 const version=++revision;
 for(const el of targets)el.setAttribute('aria-pressed',String(el===target));
 const paint=()=>{
  if(version!==revision)return;
  for(const image of figures)image.setAttribute('aria-hidden',String(image.dataset.layerView!==layer));
  for(const outline of cards)outline.classList.toggle('highlighted',outline.dataset.highlight===key);
 };
 const img=figures.find(el=>el.dataset.layerView===layer);
 if(img.complete&&img.naturalWidth)paint();
 else{
  img.loading='eager';
  img.decode().then(paint,()=>{if(version===revision)img.addEventListener('load',paint,{once:true})});
 }
}
for(const target of targets){
 target.addEventListener('pointerenter',event=>{
  if(event.pointerType==='touch')return;
  keyboard=held=null;
  pointed=target;preview();
 });
 target.addEventListener('pointerleave',()=>{
  if(pointed===target){pointed=null;preview()}
 });
 target.addEventListener('focus',()=>{
  if(target.matches(':focus-visible')){keyboard=target;pointed=held=null;preview()}
 });
 target.addEventListener('blur',()=>{
  if(keyboard===target){keyboard=null;preview()}
 });
 target.addEventListener('click',event=>{
  if(event.pointerType==='mouse'&&pointed===target)return;
  held=held===target?null:target;
  keyboard=pointed=null;
  preview();
 });
}
function clearPreview(){
 if(!held&&!keyboard&&!pointed)return;
 held=keyboard=pointed=null;
 preview();
}
document.addEventListener('pointerdown',event=>{
 if(!targets.some(t=>t.contains(event.target)))clearPreview();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')clearPreview()});
for(const button of all('button[aria-haspopup="dialog"][aria-controls]')){
 const dialog=document.getElementById(button.getAttribute('aria-controls'));
 connectDialog(button,dialog);
 button.hidden=false;
}

const systems=all('[data-system]'),drawings=all('[data-system-plate]'),notes=all('[data-system-note]');
const contents=one('#systems .floor-print');
const sheetIndex=one('#sheet-index');
// Keep all drawings reachable when the translated labels do not fit in
// one line. The inactive group stays measurable, never focusable.
if(sheetIndex){
 const group=sheetIndex.parentElement,strip=one('.drawing-mode',group);
 const fit=()=>group.classList.toggle('compact',strip.scrollWidth>strip.clientWidth+1);
 new ResizeObserver(fit).observe(strip);
 document.fonts.ready.then(fit);
 lang.addEventListener('click',fit);
 fit();
}
const picker=one('#module-picker'),code=one('#panel-code'),panelPage=one('#panel-page');
function showSheet(key){
 const chosen=systems.find(button=>button.dataset.system===key)??systems[0];
 for(const control of systems)control.setAttribute('aria-pressed',String(control===chosen));
 for(const note of notes)note.setAttribute('aria-hidden',String(note.dataset.systemNote!==chosen.dataset.system));
 for(const sheet of drawings)sheet.hidden=sheet.dataset.systemPlate!==chosen.dataset.system;
 if(picker)picker.hidden=chosen.dataset.system!=='facades';
 if(sheetIndex)sheetIndex.value=chosen.dataset.system;
}
function readSheet(){
 const key=new URLSearchParams(location.search).get('sheet');
 if(systems.length)showSheet(key);
}
function chooseSheet(key){
 showSheet(key);
 const url=new URL(location.href);
 url.searchParams.set('sheet',key);
 url.hash='systems';
 history.replaceState(history.state,'',url);
}
for(const button of systems)button.onclick=()=>chooseSheet(button.dataset.system);
if(sheetIndex)sheetIndex.onchange=()=>chooseSheet(sheetIndex.value);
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
const rows=all('[data-material]').map(el=>({
 key:el.dataset.material,quantity:Number(el.dataset.quantity),rate:readRate(el.dataset.rate),
 input:one('input',el),value:one('output',el),name:one('label',el),source:one('a',el)?.href,
 unit:el.dataset.unit,example:one('[data-original-price]',el),choice:one('[data-chosen-price]',el)
}));
const sheet=one('#sheet'),total=one('#subtotal'),reset=one('#reset-rates');
const alternate=one('[data-compare]'),external=one('[data-comparison-link]');
if(alternate){
 const target=rows.find(row=>row.key===alternate.dataset.compare);
 target.alternative={rate:Number(alternate.dataset.exampleRate),source:external.href,
  label:one('[data-compare-title]').textContent,en:one('[data-compare-title] [data-en]').dataset.en};
 alternate.hidden=false;
 alternate.onclick=()=>{
  target.input.value=decimal(readRate(target.input.value)===target.alternative.rate?target.rate:target.alternative.rate);
  updateBill();
 };
}
function priceSource(row,price){
 if(price===null)return '';
 if(price===row.rate)return row.source??'';
 if(price===row.alternative?.rate)return row.alternative.source;
 return tr('Ваша цена','Custom price');
}
function explainPrice(row,price){
 const example=price===row.rate;
 const other=row.alternative;
 const selected=other&&price===other.rate;
 row.example.setAttribute('aria-hidden',String(!example));
 row.example.inert=!example;
 row.choice.hidden=example;
 if(!example){
  if(selected){
   const link=document.createElement('a');
   link.href=other.source;
   link.rel='noopener noreferrer';
   link.target='_blank';
   link.textContent=tr(other.label+' · Алюминстар',other.en+' · Aluminstar');
   row.choice.replaceChildren(link);
  }else row.choice.textContent=price==null?tr('Без цены','Unpriced'):Number.isNaN(price)?tr('Проверьте цену','Check price'):tr('Ваша цена','Custom price');
 }
 if(!other)return;
 const title=one('[data-compare-title]'),amount=one('[data-compare-amount]');
 title.textContent=selected?tr('Исходная цена','Original price'):tr(other.label,other.en);
 external.href=selected?row.source:other.source;
 external.textContent=selected?tr('Прайс на окна сложной формы','Reference supplier price'):tr('Прайс «Алюминстар»','Aluminstar prices');
 amount.textContent=money(selected?row.rate:other.rate);
}
function updateBill(){
 const prices={};
 let bad=false;
 for(const row of rows){
  const n=readRate(row.input.value);
  const invalid=Number.isNaN(n);
  row.input.setAttribute('aria-invalid',String(invalid));
  if(invalid)bad=true;
  prices[row.key]=n;
  explainPrice(row,n);
 }
 reset.hidden=rows.every(row=>prices[row.key]===row.rate);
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
  ...rows.map((row,i)=>[row.name.textContent,decimal(row.quantity),tr(ruUnit(row.unit),row.unit),
   decimal(prices[row.key]),decimal(result.lines[i]),priceSource(row,prices[row.key])]),
  [tr('Итого по указанным ставкам','Priced items only'),'','','',decimal(result.subtotal)],
  [one('.worksheet .note').textContent.trim().replace(/\s+/g,' ')]
 ];
 const content=csv.map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(tr(';',','))).join('\r\n');
 sheet.download='GeoSatva-'+info.key+'-materials.csv';
 sheet.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeff'+content);
}
for(const {input} of rows)input.oninput=updateBill;
reset.onclick=()=>{
 const edited=rows.find(row=>readRate(row.input.value)!==row.rate);
 for(const row of rows)row.input.value=decimal(row.rate);
 updateBill();
 edited?.input.focus({preventScroll:true});
};
readLanguage();
translate();
setActions();
mountSiteDialogs();
