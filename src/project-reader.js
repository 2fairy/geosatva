import {mountSiteDialogs,connectDialog} from './site-dialogs.js';
import {mountInspection} from './project-inspection.js';
import {draftKey} from './project-intent.js';
import {routes,delivery,transportTotal,trucks,minimumTrips} from './project-shipping.js';
import {readRate,checked,ruUnit,costGroups} from './project-budget.js';
import {quote} from './project-kit.js';

const one=(selector,root=document)=>root.querySelector(selector);
const all=(selector,root=document)=>[...root.querySelectorAll(selector)];
const lang=one('#language'),info=document.body.dataset;
const original=new Map(all('[data-en]').map(node=>[node,node.textContent]));
const labels=new Map(all('[data-label]').map(node=>[node,node.getAttribute('aria-label')]));
let english=false,spanish=false;
const tr=(a,b)=>english?b:a;
const decimal=value=>value==null?'':String(value).replace('.',tr(',','.'));
const number=n=>n.toLocaleString(tr('ru-RU','en-US'));
const money=n=>n==null?'—':number(n)+' ₽';

function readLanguage(){
 try{spanish=localStorage.getItem('geosatva-landing-language')==='es';english=spanish||localStorage.getItem('gran-language')==='en'}catch{}
}
let refreshCosts;
function translate(){
 clearPreview();
 document.documentElement.lang=tr('ru','en');
 for(const [node,ru] of original)node.textContent=tr(ru,node.dataset.en);
 for(const [node,ru] of labels)node.setAttribute('aria-label',tr(ru,node.dataset.label));
 lang.value=spanish?'es':tr('ru','en');
 if(spanish)for(const node of all('[data-es]'))node.textContent=node.dataset.es;
 for(const img of all('[data-alt]')){
  img.dataset.ruAlt??=img.alt;
  img.alt=tr(img.dataset.ruAlt,img.dataset.alt);
 }
 for(const img of all('[data-plan-src]')){
  const src=img.dataset.planSrc+(english?'-en':'')+'.svg'+new URL(img.src).search;
  img.src=src;img.closest('a').href=src;
 }
 const lead=one('.opening-image img');
 const title=one('#project-title').textContent;
 document.title='GeoSatva · '+title+(lead.alt===title||lead.closest('[data-full]')?'':' · '+lead.alt);
 if(picker)selectPanel(code.value);
 refreshCosts?.();
}
lang.onchange=()=>{
 spanish=lang.value==='es';english=lang.value!=='ru';
 try{if(spanish)localStorage.setItem('geosatva-landing-language','es');else localStorage.removeItem('geosatva-landing-language')}catch{}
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
 for(const link of [opening,...all('.stay-plan a.text-action')]){
  if(count)delete link.dataset.intent;
  else link.dataset.intent='create';
 }
 if(fit)fit.dataset.intent='fit';
}
window.addEventListener('pageshow',e=>{
 if(e.persisted){readLanguage();translate();setActions()}
});
window.addEventListener('storage',e=>{
 if(e.key===draftKey)setActions();
 if(e.key==='gran-language'){readLanguage();translate()}
});

const clearPreview=mountInspection();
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
 lang.addEventListener('change',fit);
 fit();
}
const picker=one('#module-picker'),code=one('#panel-code'),panelPage=one('#panel-page');
function showSheet(key){
 clearPreview();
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

// Keep both chapters readable without JS and printable in either state.
// Only change visibility: the selected drawing and edited prices stay live.
function mountChapters(choices){
 const controls=all('button[aria-controls]',choices).map(button=>{
  const chapter=document.getElementById(button.getAttribute('aria-controls'));
  const close=one('.chapter-close',chapter);
  chapter.tabIndex=-1;
  const setOpen=open=>{
   button.setAttribute('aria-expanded',String(open));
   chapter.toggleAttribute('data-folded',!open);
  };
  setOpen(false);
  button.onclick=()=>{
   const opening=chapter.hasAttribute('data-folded');
   setOpen(opening);
   if(opening&&chapter.getBoundingClientRect().top>innerHeight*.66){
    chapter.focus({preventScroll:true});
    chapter.scrollIntoView();
   }
  };
  close.hidden=false;
  close.onclick=()=>{
   setOpen(false);
   button.focus({preventScroll:true});
   choices.scrollIntoView();
  };
  // Reveal before native fragment navigation, including a repeated link
  // to the current hash (which would not trigger a hashchange).
  for(const a of all('a[href="#'+chapter.id+'"]')){
   a.addEventListener('click',e=>{
    if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)setOpen(true);
   });
  }
  return {chapter,setOpen};
 });
 choices.hidden=false;
 function revealTarget(){
  const params=new URLSearchParams(location.search);
  const target=document.getElementById(location.hash.slice(1));
  for(const {chapter,setOpen} of controls){
   const requested=chapter.id==='systems'?params.has('sheet'):params.get('mount')==='1';
   if(!chapter.contains(target)&&(location.hash||!requested))continue;
   setOpen(true);
   if(systems.length&&target?.dataset.systemPlate)showSheet(target.dataset.systemPlate);
   if(target)(target.hidden?chapter:target).scrollIntoView();
  }
 }
 revealTarget();
 window.addEventListener('hashchange',revealTarget);
}
const choices=one('.chapter-choices');
if(choices)mountChapters(choices);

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
const installation=one('#include-install');
if(installation){
 refreshCosts=()=>{
 for(const input of [...rows.map(row=>row.input),fields.price]){
  const n=readRate(input.value);
  if(!Number.isNaN(n))input.value=decimal(n);
 }
 updateBill();
 };
const requested=()=>new URL(location.href).searchParams.get('mount')==='1';
installation.checked=requested();
installation.parentElement.hidden=false;
const rows=all('[data-material],[data-work]').map(el=>({
 key:el.dataset.material??el.dataset.work,section:el.hasAttribute('data-work')?el.dataset.part:null,quantity:Number(el.dataset.quantity),rate:readRate(el.dataset.rate),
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
 if(price===row.rate)return row.section?row.example.textContent:row.source??'';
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
   link.textContent=tr(other.label+' · другой поставщик',other.en+' · other supplier');
   row.choice.replaceChildren(link);
  }else row.choice.textContent=price==null?tr('Без цены','Unpriced'):Number.isNaN(price)?tr('Проверьте цену','Check price'):tr('Ваша цена','Custom price');
 }
 if(!other)return;
 const title=one('[data-compare-title]'),amount=one('[data-compare-amount]');
 title.textContent=selected?tr('Исходная цена','Original price'):tr(other.label,other.en);
 external.href=selected?row.source:other.source;
 external.textContent=selected?tr('Прайс «Алюминстар»','Aluminstar prices'):tr('Другой поставщик','Other supplier');
 amount.textContent=money(selected?row.rate:other.rate);
}
const fields=Object.fromEntries(['route','tonnes','trips','km','price'].map(key=>[key,one('#freight-'+key)]));
const kg=Number(one('.freight').dataset.kg);
const defaults=Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node.matches('select')?node.querySelector('[selected]').value:node.defaultValue]));
const groupButtons=new Map(all('.cost-groups button').map(node=>[node.dataset.inspect,node]));
const currentTrip=()=>Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node.value]));
const routeTitle=key=>tr(routes[key].ru,routes[key].en);

function editDelivery(){
 const values=currentTrip();
 const {route}=values,offer=route==='offer',pickup=route==='pickup',distance=route==='distance';
 const visible={route:true,tonnes:!offer&&!pickup,trips:!pickup,price:offer,km:distance};
 const result=delivery({...values,kg});
 const invalid=result.errors;
 for(const [key,field] of Object.entries(fields)){
  field.parentElement.hidden=!visible[key];
  field.disabled=!visible[key];
  field.setAttribute('aria-invalid',String(invalid.includes(key)));
  field.setAttribute('aria-describedby',invalid.includes(key)?'freight-error':'freight-scope');
 }
 const box=one('.freight');
 box.dataset.route=route;
 const error=one('#freight-error');
 error.hidden=!invalid.length;
 error.textContent=invalid.map(key=>key==='trips'?
  tr(`Укажите число рейсов от ${result.minTrips} до 99.`,`Enter ${result.minTrips}–99 trips.`):
  key==='km'?tr('Укажите от 1 до 50 000 целых километров.','Enter 1 to 50,000 whole kilometres.'):
  tr('Введите положительную цену за рейс.','Enter a positive rate per trip.')).join(' ');
 one('#shipping-cost').textContent=money(result.subtotal);
 const link=one('#freight-source');
 link.hidden=!result.link;
 if(result.link)link.href=result.link;
 else link.removeAttribute('href');
 const rate=one('#freight-detail');
 const label=tr(' за рейс',' per trip');
 if(pickup)rate.textContent=tr('Самовывоз без платы за рейс.','No freight charge for self pickup.');
 else if(distance){
  const truck=trucks.find(t=>t.tonnes===Number(values.tonnes));
  rate.textContent=tr(`${money(truck.rate)}/км · минимум ${money(truck.minimum)} за рейс`,
   `${money(truck.rate)}/km · ${money(truck.minimum)} minimum per trip`);
 }else rate.textContent=result.perTrip==null?'':(offer?'':tr('От ','From '))+money(result.perTrip)+label;
 const scope=one('#freight-scope');
 const mass=kg?tr(`Часть груза весит около ${number(kg)} кг. Учтены древесина каркаса и пола, стволы свай и смесь для стяжки.`,
  `Approx. ${number(kg)} kg for frame and floor timber, pile shafts and screed mix only.`):'';
 const packing=tr('Число рейсов уточните по упаковке и подъезду к участку. Разгрузка отдельно.','Confirm the trip count against packing and site access. Unloading is extra.');
 scope.textContent=[!offer&&mass,distance&&tr('Тариф в одну сторону с обратной загрузкой.','One-way rate with a return load.'),packing].filter(Boolean).join(' ');
 scope.hidden=pickup;
 const changed=Object.keys(fields).some(key=>visible[key]&&values[key]!==defaults[key]);
 return {result,changed};
}
function freightCsv(freight){
 const route=routeTitle(freight.route);
 if(freight.route==='pickup')return [[route,'','','','0','']];
 const name=freight.tonnes?route+' · '+decimal(freight.tonnes)+tr(' т',' t'):route;
 const line=[name,decimal(freight.trips),tr('рейс','trip'),decimal(freight.perTrip),decimal(freight.subtotal),
  freight.link||tr('Ваша цена','Custom price')];
 const extra=freight.route==='distance'?[[tr('Расстояние в одну сторону','One-way distance'),decimal(freight.km),tr('км','km'),
  decimal(freight.rate),'',tr('Минимум за рейс, ₽','Trip minimum, ₽')+' '+decimal(freight.minimum)]]:[];
 return [line,...extra,[one('#freight-scope').textContent]];
}
function showSummary(result,freight){
 const grand=transportTotal(result,freight);
 const pickup=freight.route==='pickup';
 for(const title of all('[data-total-title]'))title.textContent=pickup?tr('Итого при самовывозе','Total with pickup'):tr('Итого с доставкой','Total with delivery');
 one('#kit-price').textContent=money(result.kit);
 const preview=one('#kit-preview');
 if(preview)preview.textContent=(result.kit==null?'':'≈ ')+money(result.kit);
 one('#mount-extra').textContent=(result.installation==null?'':'+')+money(result.installation);
 one('#shop-total').textContent=money(result.workshop);
 one('#mount-total').textContent=money(result.installation);
 one('#freight-total').textContent=money(freight.subtotal);
 for(const el of all('#delivered,#grand-total'))el.textContent=money(grand);
 total.textContent=money(result.materials);
 const sums=costGroups(rows,result.lines).concat({key:'freight',sum:freight.subtotal});
 for(const {key,sum} of sums){
  const button=groupButtons.get(key);
  one('strong',button).textContent=money(sum);
  button.style.setProperty('--fraction',String(grand&&sum?sum/grand:0));
 }
 return grand;
}

function updateBill(){
 const prices={},mount=installation.checked;
 for(const el of all('[data-section="installation"],[data-part="installation"],[data-inspect="installation"]'))el.hidden=!mount;
 let bad=false;
 for(const row of rows){
  const n=readRate(row.input.value);
  const invalid=Number.isNaN(n);
  row.input.setAttribute('aria-invalid',String(invalid));
  if(invalid&&(row.section!=='installation'||mount))bad=true;
  prices[row.key]=n;
  explainPrice(row,n);
 }
 const {result:freight,changed}=editDelivery();
 reset.hidden=!changed&&rows.every(row=>prices[row.key]===row.rate);
 const result=quote(rows,prices,mount);
 for(const [i,row] of rows.entries())row.value.textContent=money(result.lines[i]);
 one('#included b').textContent=(result.selected.length-result.missing)+' / '+result.selected.length;
 one('#bad-price').hidden=!bad;
 one('#missing-price').hidden=bad||!result.missing;
 const grand=showSummary(result,freight);
 sheet.hidden=bad||grand==null;
 if(sheet.hidden){sheet.removeAttribute('href');return}
 // Locale-aware CSV with sources and the same rounding as the displayed bill.
 const csv=[
  ['GeoSatva',one('#project-title').textContent,checked],
  [tr('Предварительная смета','Preliminary estimate'),mount?tr('С монтажом купола','With dome assembly'):tr('Самостоятельная сборка','Self-build')],
  [tr('Позиция','Item'),tr('Количество','Quantity'),tr('Единица','Unit'),tr('Цена, ₽','Rate, ₽'),tr('Сумма, ₽','Cost, ₽'),tr('Источник примера','Example source')],
  ...rows.flatMap((row,i)=>result.selected.includes(row)?[[row.name.textContent,decimal(row.quantity),tr(ruUnit(row.unit),row.unit),
   decimal(prices[row.key]),decimal(result.lines[i]),priceSource(row,prices[row.key])]]:[]),
  [tr('Все материалы','All materials'),'','','',decimal(result.materials)],
  [tr('Работа в мастерской','Workshop labour'),'','','',decimal(result.workshop)],
  [tr('Из них домокомплект','Of which, self-build kit'),'','','',decimal(result.kit)],
  ...(mount?[[tr('Монтаж купола','Dome assembly'),'','','',decimal(result.installation)]]:[]),
  ...freightCsv(freight),
  [tr('Итого','Total'),'','','',decimal(grand)],
  [one('.worksheet .note').textContent.trim().replace(/\s+/g,' ')]
 ];
 const content=csv.map(row=>row.map(cell=>'"'+cell.replaceAll('"','""')+'"').join(tr(';',','))).join('\r\n');
 sheet.download='GeoSatva-'+info.key+'-materials.csv';
 sheet.href='data:text/csv;charset=utf-8,'+encodeURIComponent('\ufeff'+content);
}
installation.onchange=()=>{
 const url=new URL(location.href);
 if(installation.checked)url.searchParams.set('mount','1');
 else url.searchParams.delete('mount');
 history.replaceState(history.state,'',url);
 updateBill();
};
window.addEventListener('popstate',()=>{installation.checked=requested();updateBill()});
for(const {input} of rows)input.oninput=updateBill;
for(const field of Object.values(fields)){
 field.oninput=()=>{
  // Retain a manually chosen number of trips. Adapt a previous minimum
  // automatically when changing vehicle. Never rewrite a value mid-edit.
  if(field===fields.tonnes||field===fields.route){
   const min=fields.route.value==='offer'?1:minimumTrips(kg,fields.tonnes.value);
   if(Number(fields.trips.value)<min||Number(fields.trips.value)===recommended)fields.trips.value=String(min);
   recommended=min;
  }
  updateBill();
 };
}
let recommended=Number(defaults.trips);
reset.onclick=()=>{
 const edited=rows.find(row=>(installation.checked||row.section!=='installation')&&readRate(row.input.value)!==row.rate);
 for(const row of rows)row.input.value=decimal(row.rate);
 for(const [key,field] of Object.entries(fields))field.value=defaults[key];
 recommended=Number(defaults.trips);
 updateBill();
 (edited?.input??fields.route).focus({preventScroll:true});
};
}
readLanguage();
translate();
setActions();
mountSiteDialogs();

try{
 const origin=JSON.parse(sessionStorage.getItem('gs-origin'));
 if(origin&&/^\?[^#]*$|^$/.test(origin.query)&&document.referrer.startsWith(new URL('../../',location).href)){
  for(const a of all('[data-back]'))a.href='../../'+origin.query+'#return';
 }
}catch{}
const frames=all('[data-full]');
if(frames.length){
 const viewer=document.createElement('dialog');
 viewer.className='photo-viewer';
 viewer.innerHTML='<form method="dialog"><button aria-label="Close / Закрыть">×</button></form><img alt="">';
 document.body.append(viewer);
 const img=one('img',viewer);
 let index=0;
 function show(i){
  index=(i+frames.length)%frames.length;
  img.src=frames[index].dataset.full;img.alt=one('img',frames[index]).alt;
 }
 frames.forEach((frame,i)=>frame.onclick=()=>{show(i);viewer.showModal()});
 viewer.onkeydown=e=>{if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
 viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
 let start;
 viewer.onpointerdown=e=>{start=e.clientX};
 viewer.onpointercancel=()=>{start=null};
 viewer.onpointerup=e=>{if(start!=null&&Math.abs(start-e.clientX)>50)show(index+Math.sign(start-e.clientX));start=null};
}

const filePanel=one('details#files');
if(filePanel){
 const openFiles=()=>{if(location.hash==='#files')filePanel.open=true};
 one('a[href="#files"]')?.addEventListener('click',()=>{filePanel.open=true});
 window.addEventListener('hashchange',openFiles);
 openFiles();
}

for(const button of all('.stay-choices button')){
 button.onclick=()=>{
  for(const other of all('.stay-choices button')){
   const active=other===button;
   other.setAttribute('aria-pressed',String(active));
   document.getElementById(other.getAttribute('aria-controls')).hidden=!active;
  }
 };
}
for(const button of all('[data-service]')){
 const figure=button.closest('figure'),plan=one('[data-plan-link]',figure);
 const pull=one('[data-pull]',figure),turn=one('[data-turn]',figure);
 const image=one('img',plan),photo=document.createElement('a');
 photo.href=image.dataset.planSrc+'-photo.jpg'+new URL(image.src).search;
 photo.hidden=true;
 const interior=document.createElement('img');
 interior.alt=tr('Визуализация интерьера','Interior visualisation');
 photo.append(interior);
 plan.after(photo);
 function control(ru,en){
  const el=document.createElement('button');
  el.type='button';el.dataset.en=en;
  original.set(el,ru);el.textContent=tr(ru,en);
  el.setAttribute('aria-pressed','false');
  button.before(el);
  return el;
 }
 const floor=control('План','Plan'),rooms=control('Интерьер','Interior');
 floor.setAttribute('aria-pressed','true');
 const showPhoto=active=>{
  if(active&&!interior.hasAttribute('src'))interior.src=photo.href;
  plan.hidden=active;photo.hidden=!active;rooms.setAttribute('aria-pressed',String(active));
  floor.setAttribute('aria-pressed',String(!active));
 };
 let view,extended=false;
 floor.onclick=()=>{if(view)button.click();showPhoto(false)};
 rooms.onclick=()=>{if(view)button.click();showPhoto(true)};
 button.onclick=async()=>{
  if(view){
   view.dispose();view=null;
   one('canvas',figure).remove();
   plan.hidden=false;turn.hidden=pull.hidden=true;floor.setAttribute('aria-pressed','true');
   button.setAttribute('aria-pressed','false');
   return;
  }
  showPhoto(false);
  floor.disabled=rooms.disabled=button.disabled=true;
  const canvas=document.createElement('canvas');
  try{
   const [{serviceView},data]=await Promise.all([import('./service-view.js'),fetch(button.dataset.service).then(r=>r.json())]);
   plan.after(canvas);
   view=serviceView(canvas,data);
   plan.hidden=true;turn.hidden=pull.hidden=false;floor.setAttribute('aria-pressed','false');
   button.setAttribute('aria-pressed','true');
   extended=false;pull.setAttribute('aria-pressed','false');
   view.draw();
  }catch{
   canvas.remove();plan.hidden=false;
   button.textContent=tr('3D недоступно','3D unavailable');
  }finally{floor.disabled=rooms.disabled=button.disabled=false}
 };
 pull.onclick=()=>{extended=!extended;pull.setAttribute('aria-pressed',String(extended));view.draw(0,extended)};
 turn.onclick=()=>view.draw(Math.PI/4,extended);
}
