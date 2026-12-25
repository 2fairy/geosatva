import {readFileSync,existsSync} from 'node:fs';
import {formLink} from './form-link.mjs';
import {formViews,formFrame,layoutsFor,additionalForms,additionalRooms,homeCatalogue,homeLabel} from '../src/house-stories.js';
const mast=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<header class="mast">[\s\S]*?<\/header>/)[0];
// Static bilingual project sheets. Everything needed to compare models or
// download the drawings works without initialising the 3D editor.
import {interiors,exampleLink,fitLink} from '../src/showcase.js';
import {nextHome,rooms,storyKey,storyPath,storyHome,currentPhotoOrder,roomPath,separateCover} from '../src/house-stories.js';
import {defaultTrip,delivery,minimumTrips,pricedLoad,routes,transportTotal,trucks} from '../src/project-shipping.js';
import {bill,checked,ruUnit,costGroups} from '../src/project-budget.js';
import {workRows,quote} from '../src/project-kit.js';
import {projectKey} from './project-models.mjs';
import {technologySvg} from './project-systems.mjs';
import {airDrawing} from './project-section.mjs';

export const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const t=(ru,en)=>`<span data-en="${escape(en)}">${escape(ru)}</span>`;
const measure=(n,d=1,unit='м²',other=unit.replace('м','m'))=>
 t(n.toFixed(d).replace('.',',')+' '+unit,n.toFixed(d)+' '+other);
const roubles=n=>n===null?'—':n.toLocaleString('ru-RU')+' ₽';
function readout(label,value,control){
 const content=`<span>${t(...label)}</span><strong>${value}</strong>`;
 return control?`<button type="button" class="dimension" ${control} aria-pressed="false">${content}</button>`:
  `<div class="dimension">${content}</div>`;
}
function legend(facts,id){
 if(!facts?.length)return '';
 return '<div class="figure-facts">'+facts.map(([label,values,key])=>
  readout(label,t(...values),key?`data-inspect="${escape(key)}" aria-controls="${id}"`:'')
 ).join('')+'</div>';
}
function residents(s){
 if(s.purpose!=='home'||!s.places)return '';
 const people=s.places,guest=(s.capacity??people)-people;
 const ru=people+' '+(people===1?'житель':people<=4?'жителя':'жителей');
 return t(ru+(guest>0?' и '+(guest===1?'гость':guest+' гостя'):''),
   people+(people===1?' resident':' residents')+(guest>0?guest===1?' and a guest':' and '+guest+' guests':''));
}

// An exterior is the house cover. A direct room link keeps the selected
// photograph and its own file set. Other uses live in separate collections.
const collections=[
 ['swim',['Бассейны','Pool options'],['water','basin']],
 ['living',['Для жизни','Living spaces'],['kitchen','loft']],
 ['work',['Мастерская','Atelier'],['atelier']],
 ['family',['Для семьи','Family layouts'],['kids','bedroom','salon']],
 ['home',['Гостиная','Living room options'],['blue','timber','cells']],
 ['practice',['Йога','Yoga'],['yoga','practice']],
 ['garden',['Зимний сад','Indoor garden'],['plants','tropical','seedlings']],
 ['tea',['Чайная','Tea room'],['lounge']]
];
const livingPlans=JSON.parse(readFileSync(new URL('../assets/living/plans.json',import.meta.url)));
const envelopes=JSON.parse(readFileSync(new URL('../assets/living/envelopes.json',import.meta.url)));
function formFacts(home,envelope){
 const [w,h,d]=envelopes[envelope??home.id];
 const facts=[
  [t('Габариты модели','Model footprint'),measure(w,2,'','')+' × '+measure(d,2,'м','m')],
  [t('Высота модели','Model height'),measure(h,2,'м','m')],
  [t('Интерьеры','Interiors'),home.items.filter(v=>v.mode||interiors.includes(v)).length+layoutsFor(home).length]
 ];
 return `<dl class="page form-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}
function livingSection(home,selected,q){
 const seen=new Set();
 const choices=(selected?[selected]:[...home.items,...layoutsFor(home)]).filter(v=>{
  if(!livingPlans[v.example]||seen.has(v.example))return false;
  seen.add(v.example);return true;
 }).sort((a,b)=>livingPlans[a.example].beds-livingPlans[b.example].beds);
 if(!choices.length)return '';
 const label=v=>t(...(v.name??rooms[v.id]));
 return `<section class="page stay" id="stay">
  <h2>${t('Для долгого проживания','Longer stays')}</h2>
  ${choices.length>1?`<div class="stay-choices">${choices.map((v,i)=>`<button type="button" aria-controls="stay-${v.example}" aria-pressed="${!i}">${livingPlans[v.example].beds} · ${label(v)}</button>`).join('')}</div>`:''}
  ${choices.map((v,i)=>{
   const n=v.example,p=livingPlans[n],litres=x=>measure(x,0,'л','L');
   const picture='../../assets/living/'+n;
   const rows=[
    [t('Спальные места','Permanent beds'),p.beds+(p.guests?' + '+t('1 гостевое','1 guest'):'')],
    [t('Кухонный ряд','Kitchen run'),measure(p.kitchen,0,'см','cm')],
    [t('Санузел','Bathroom'),p.separate?t('Раздельный','Separate WC'):t('Совмещённый','Combined')],
    [t('Отопление','Heating'),p.boiler?t('Место под котёл','Boiler space'):p.stove?t('Место под печь','Stove space'):t('Не выбрано','Undecided')],
    [t('Свободные ниши','Storage niches'),litres(p.niches)],
    [t('Сухие продукты на неделю','Dry food for one week'),litres(p.food)],
    [t('Холодильник, нужно / есть','Fridge, need / available'),litres(p.cold)+' / '+litres(p.fridge)],
    [t('Вода на неделю','Weekly water'),litres(p.water)],
    [t('Бак под домом','Underfloor tank'),litres(p.tank)]
   ];
   return `<article id="stay-${n}" class="stay-plan" ${i?'hidden':''}>
    <div><h3>${p.beds===2?t('Для двоих','For two'):p.beds===3?t('Для троих','For three'):t('Для четверых','For four')}</h3>
     <dl>${rows.map(([k,val])=>`<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl>
     ${p.tank<p.water?`<p class="shortage">${t('На неделю не хватает','Weekly shortfall')} ${litres(p.water-p.tank)}. ${t('Потребуется пополнение.','Refills required.')}</p>`:''}
     <a class="text-action" href="../../editor.html?example=${n}&amp;stay=forest#group-space">${t('Открыть жилой вариант в 3D','Explore this layout in 3D')} ↗</a>
    </div>
    <figure><a href="${picture}.svg${q}" data-plan-link><img loading="lazy" src="${picture}.svg${q}" data-plan-src="${picture}" alt="План дома" data-alt="Floor plan"></a>
    <div class="service-controls">
     <button type="button" data-service="${picture}.json${q}" aria-pressed="false">${t('Под домом · 3D','Underfloor · 3D')}</button>
     <button type="button" data-pull hidden aria-pressed="false">${t('Выдвинуть бак','Slide out tank')}</button>
     <button type="button" data-turn hidden>${t('Повернуть','Rotate')} ↻</button>
    </div>
    <figcaption>${t('Голубым показаны бак и трасса до кухни и санузла. Расход для сравнения — 55 л на человека в сутки без гостей. Бак выдвигается пустым. Опоры бака, защиту от промерзания и отопление нужно рассчитать отдельно.','Blue marks the tank and service route to the kitchen and bathroom. Comparison assumes 55 L per resident per day without guests. Empty before removal. Supports, frost protection and heating need separate design.')}</figcaption></figure>
   </article>`;
  }).join('')}
 </section>`;
}
export function facade(key){
 return 'forms/'+key+(existsSync(new URL('../assets/forms/'+key+'-photo.jpg',import.meta.url))?'-photo':'')+'.jpg';
}
export function formOpening(home,q,{selector='',suffix=''}={}){
 const count=formViews(home);
 const name=homeLabel(home);
 const shots=Array.from({length:count},(_,i)=>{
  const key=formFrame(home,i)+suffix;
  const src='../../assets/'+facade(key)+q;
  return `<button class="opening-image" type="button" data-outside="${home.id}" data-full="${src}">
  <img src="${src}" alt="${escape(name[0])} · ${i+1}" data-alt="${escape(name[1])} · ${i+1}" ${i?'':'fetchpriority="high"'}></button>`;
 });
 return `<section class="page opening" aria-labelledby="project-title">
 <div class="house-title"><h1 id="project-title">${t(...name)}</h1>${home.type||home.detail?`<div class="house-places">${home.type?home.code:''}${home.detail?(home.type?' · ':'')+t(...home.detail):''}</div>`:''}</div>
 ${selector}
 <div class="house-photos" data-shots="${count}">${shots.join('')}</div>
 <small class="room-credit">${t('Визуализация по 3D-модели · Без мебели','3D visualisation · Unfurnished')}</small></section>`;
}
function extraChoices(home,q){
 const items=layoutsFor(home);
 return items.length?`<section class="page collection"><h2>${t('Жилые планировки','Residential layouts')}</h2><div class="room-choices">${items.map(v=>`<a href="../${v.path}"><span class="opening-image"><img loading="lazy" src="../../assets/living/${v.example}-photo.jpg${q}" alt=""></span><h3>${t(...v.name)}</h3></a>`).join('')}</div></section>`:'';
}
export function extraPage(id,version=''){
 const v=additionalRooms.find(v=>v.id===id);
 const h=homeCatalogue.find(h=>h.id===(v?.home??id));
 const q=version?'?v='+version:'',asset='../../assets/',hero=v?'living/'+v.example+'-photo.jpg':facade(id);
 const opening=v?`<section class="page opening"><div class="house-title"><h1 id="project-title">${t(...v.name)}</h1><a href="../${h.id}/">${h.code} · ${t(...h.title)}</a></div>
 <div class="house-photos" data-shots="1"><div class="opening-image"><img src="${asset+hero+q}" alt="${v.name[0]}" data-alt="${v.name[1]}"></div></div><small class="room-credit">${t('Визуализация по 3D-модели','Illustration based on the 3D model')}</small></section>`:formOpening(h,q);
 const more=v?'':extraChoices(h,q);
 const chapters=(more?'<div id="options">'+more+'</div>':'')+`<section class="page chapter structure" id="plan"><div class="chapter-heading"><h2>${t('Пример разреза','Example section')}</h2><a class="text-action" href="${v?'../'+h.id+'/':asset+'plates/ink-'+id+'.svg'+q}">${v?t(...h.title):t('Скачать фасад SVG','Facade SVG')}</a></div><div class="drawing"><button class="spec-view" data-inspect-view="roof" aria-label="Фасад" data-label="Facade" aria-pressed="false"><img src="${asset}plates/ink-${h.id}.svg${q}" data-layer-view="shell" aria-hidden="true" alt=""><img src="${asset}plates/ink-${h.id}-cut.svg${q}" data-layer-view="cut" alt=""></button></div></section>`;
 return readerPage({item:{id,caption:v?.name??h.title},asset,q,projectName:'Геосатва · '+h.code,hero,path:v?.path??id+'/',key:id,from:v?'interiors':'houses',hasPlan:true,planTitle:['Форма','Form'],opening,projectHref:(v?exampleLink(v,true):formLink(h)).replace('./','../../'),more,next:nextHome(h),chapters,priced:false});
}

function gallery(item,s,asset,q,coverFirst){
 const home=storyHome(item.id),main=coverFirst||!interiors.includes(item);
 const caption=main?residents(s)||(s.cover==='film'?t('Плёнка','Film'):s.cover==='canvas'?t('Ткань','Canvas'):''):t(...rooms[item.id]);
 const outside={id:home.id,exterior:true,label:[home.code+' снаружи',home.code+' exterior'],src:facade(home.id),path:storyPath(home.id)};
 const album=currentPhotoOrder(item.id).map(({id})=>({id,label:rooms[id],src:'stories/'+id+(interiors.some(v=>v.id===id)?'-photo':'')+'.jpg',path:roomPath(id)}));
 if(separateCover(home))coverFirst?album.unshift(outside):album.push(outside);
 function image({id,exterior,label,src,path},hero=false){
  const link=hero?'':` href="../${path}"`,tag=hero?'div':'a';
  const sizes=hero?'100vw':'(max-width: 700px) 100vw, 58vw';
  const sources=exterior?'':` srcset="${asset}${src.slice(0,-4)}-s.jpg${q} 720w, ${asset}${src}${q} 1536w" sizes="${sizes}"`;
  return `<${tag} class="opening-image" data-${exterior?'outside':'photo'}="${id}"${link}>
    <img alt="${escape(label[0])}" data-alt="${escape(label[1])}" width="${exterior?1200:1536}" height="${exterior?900:1024}" ${hero?'fetchpriority="high"':'loading="lazy" decoding="async"'} src="${asset}${src}${q}"${sources}>
    ${hero?'':`<span class="photo-caption" aria-hidden="true">${t(...label)}</span>`}
   </${tag}>`;
 }
 const first=album.shift();
 const opening=`<section class="page opening" aria-labelledby="project-title">
   <div class="house-title">
    <h1 id="project-title">${escape(home.code)}</h1>
    ${caption?`<div class="house-places">${caption}</div>`:''}
   </div>
   <div class="house-photos" data-shots="1">${image(first,true)}</div>
   <small class="room-credit">${t('Визуализация по 3D-модели','Illustration based on the 3D model')}</small>
  </section>`;
 const groups=new Map();
 for(const entry of album){
  const exterior=entry.exterior||(!separateCover(home)&&entry.id===home.id);
  const [id,title]=exterior?['outside',[home.code+' снаружи',home.code+' exterior']]:
   collections.find(([, ,ids])=>ids.includes(entry.id))??[entry.id,entry.label];
  if(!groups.has(id))groups.set(id,{title,items:[]});
  groups.get(id).items.push(entry);
 }
 const more=[...groups].map(([id,{title,items}])=>{
  const heading=items.length===1?(id==='outside'?title:items[0].label):title;
  return `<section class="page collection" data-collection="${id}" aria-labelledby="set-${id}">
   <h2 id="set-${id}">${t(...heading)}</h2>
   <div class="collection-photos" data-count="${items.length}">${items.map(entry=>image(entry)).join('')}</div>
  </section>`;
 }).join('');
 return {opening,more};
}

// Position each portrait within its own quadrant, without a second
// request or a stretched contact sheet. Coordinates are fractions of a frame.
const focusX={
 pair:[50,33,52,61],water:[72,47,51,60],library:[63,53,42,55],glade:[51,58,50,53],
 longhall:[51,50,50,50],film:[49,59,48,53],td6:[43,55,43,48],zd7:[50,50,50,50],
 duet:[46,52,50,46],wings:[50,50,50,50],tent:[50,50,50,50],
 music:[55,50,51,66],office:[53,51,49,61],plunge:[53,44,55,52]
};
export function series(home,asset,q,item){
 const related=!home.type&&storyKey(item)!==storyKey(home.items[0]);
 return `<section class="page photo-series" aria-label="${escape(home.code)} · Четыре ракурса" data-label="${escape(home.code)} · Four views">
  ${related?`<h2><a href="../${storyPath(home.id)}">${t(...home.title)}</a></h2>`:''}
  <div class="frames" role="img" aria-label="${escape(home.title[0])}" data-label="${escape(home.title[1])}">
   ${(focusX[home.id]??[50,50,50,50]).map((x,i)=>`<span data-frame="${i+1}"><i style="--focus:${x}%"><img src="${asset}sites/series-${home.id}.jpg${q}" width="1536" height="1024" alt="" loading="lazy" decoding="async"></i></span>`).join('')}
  </div>
 </section>`;
}

function familyDetails(home,item,asset,q){
 if(home.id!=='pair'||storyKey(item)!==storyKey(home.items[0]))return '';
 const scenes=[['hammock','Сетка у родительской кровати','Loft net beside the double bed'],
  ['shower','Отдельная душевая','Private shower'],['wc','Туалет с постирочной','WC and laundry']];
 return `<div class="page room-details">
   ${scenes.map(([shot,ru,en])=>`<img src="${asset}sites/duo-${shot}.jpg${q}" width="1040" height="780" alt="${ru}" data-alt="${en}" loading="lazy" decoding="async">`).join('')}
  </div>`;
}

function sheetChoices(sheets){
 if(sheets.length<2)return '';
 const compact=s=>s.webTitle??s.title;
 return `<div class="sheet-choices">
   <div class="drawing-mode" role="group" aria-label="Схемы" data-label="Diagrams">
    ${sheets.map((s,i)=>`<button type="button" data-system="${s.kind}" aria-pressed="${i===0}">${t(...compact(s))}</button>`).join('')}
   </div>
   <select id="sheet-index" aria-label="Выбрать схему" data-label="Choose a diagram">
    ${sheets.map(s=>`<option value="${s.kind}" data-en="${escape(compact(s)[1])}">${escape(compact(s)[0])}</option>`).join('')}
   </select>
  </div>`;
}

function layoutNote(s,item){
 if(s.wcStatus==='no-fit'){
  const alternate=item.id==='basin'?'<a class="text-action" href="../'+roomPath('water')+'#plan">'+
   t('Бассейн с парной и санузлом','Pool with sauna and WC')+'</a>':'';
  return '<p class="note">'+(item.id==='basin'?t('Чтобы оставить вокруг чаши проход 85 см, санузел нужно разместить вне этого купола.','A separate WC building preserves an 85 cm path around the pool.'):t('В этой планировке нет отдельного санузла.','This layout has no private WC.'))+'</p>'+alternate;
 }
 return '';
}

function summary(s,highlights){
 const dim=(key,ru,en,n,d=2,unit='м',fallback='')=>{
  if(!Number.isFinite(n))return '';
  const shape=highlights[key]?key:highlights[fallback]?fallback:null;
  const value=unit?measure(n,d,unit):n;
  // Buttons work by keyboard and touch, while printed/unsupported
  // dimensions remain plain facts instead of empty controls.
  return readout([ru,en],value,shape?`data-metric="${shape}" aria-controls="house-view"`:'');
 };
 return [
  dim('width','Ширина','Width',s.width,2,'м','bounds'),
  dim('depth','Длина','Length',s.depth,2,'м','bounds'),
  dim('height','Высота','Height',s.height,2,'м','bounds'),
  dim('ground','Площадь основания','Footprint',s.floorArea,1,'м²'),
  dim('standing','Где потолок от 2,2 м','Floor with 2.2 m headroom',s.standingArea,1,'м²'),
  s.daylight?.count?dim('windows','Площадь стекла без рам','Clear glass area',s.daylight.area,2,'м²'):'',
  s.cover!=='panels'?dim('roof',s.cover==='film'?'Плёнка с пологом':'Ткань с пологом',s.cover==='film'?'Film with flap':'Fabric with flap',s.coverArea,1,'м²'):'',
  s.terrace>0?dim('terrace','Ширина террасы','Deck width',s.terrace,1):'',
  s.upperArea>0?dim('loft','Полезная площадь антресоли','Usable loft area',s.upperArea,1,'м²'):'',
  dim('water','Площадь воды','Water surface',s.waterArea,1,'м²'),
  dim('sauna','Парная','Sauna',s.saunaArea,1,'м²')
 ].join('');
}

function cutaway({s,home,title,item,folder,q,highlights}){
 const furnished=s.hasLayout;
 const label='Разрез '+title,alt='Section · '+rooms[item.id][1];
 const tag=furnished?'button':'div';
 return `<div class="drawing" id="house-view">
    <${tag} class="spec-view"${furnished?' type="button" aria-pressed="false" aria-label="Показать обстановку в разрезе" data-label="Show furnished section"':''}>
     ${furnished?`<img src="${folder}section-empty.svg${q}" data-layer-view="empty" width="800" height="800" alt="${label}" data-alt="${escape(alt)}" decoding="async" loading="lazy">`:''}
     <img src="${folder}section.svg${q}" data-layer-view="cut" width="800" height="800" alt="${label}" data-alt="${escape(alt)}" decoding="async" loading="lazy"${furnished?' aria-hidden="true"':''}>
     <img src="${folder}shell.svg${q}" data-layer-view="shell" width="800" height="800" alt="${escape(home.code)} · Снаружи" data-alt="${escape(home.code)} · Exterior" decoding="async" loading="lazy" aria-hidden="true">
     <svg class="metric-map" aria-hidden="true" viewBox="0 0 800 800" fill-rule="evenodd">
      ${Object.entries(highlights).filter(([,d])=>d).map(([name,d])=>`<path data-highlight="${name}" d="${escape(d)}"/>`).join('')}
     </svg>
    </${tag}>
   </div>`;
}

function projectDialog(id,ru,en,content){
 return `<dialog class="site-dialog reading-sheet" id="${id}" aria-labelledby="${id}-title">
   <div class="sheet-title"><h2 id="${id}-title">${t(ru,en)}</h2>
    <button type="button" class="dismiss" aria-label="Закрыть" data-label="Close" autofocus>
     <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M5 5 19 19M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    </button>
   </div>${content}
  </dialog>`;
}

function windowSchedule({daylight},pages,pdf,windowFile,downloadName){
 if(!daylight?.count)return '';
 const size=n=>Number(n.toFixed(1));
 const outline=({outlineCm,widthCm,heightCm})=>
  `<svg aria-hidden="true" viewBox="-1 -1 ${Math.ceil(widthCm)+2} ${Math.ceil(heightCm)+2}"><polygon points="${outlineCm.map(([x,y])=>size(x)+','+size(y)).join(' ')}"/></svg>`;
 const entries=daylight.groups.map(g=>{
  const dims=size(g.widthCm)+' × '+size(g.heightCm);
  const mark=escape(g.label),page=pages[g.label];
  const label=page?`<a href="${pdf}#page=${page}" target="_blank" rel="noopener" aria-label="${mark} · PDF, стр. ${page}" data-label="${mark} · PDF, p. ${page}">${mark}</a>`:mark;
  return `<tr><th scope="row">${outline(g)}${label}</th><td>${t(dims.replaceAll('.',','),dims)}</td><td>${measure(g.area,2)}</td><td>${g.count}</td></tr>`;
 }).join('');
 return `<div class="window-links">
   <a class="text-action" href="${windowFile}" download="${downloadName}">${t('Скачать размеры окон PDF','Download window sizes PDF')}</a>
   <button type="button" class="text-action" aria-controls="panes" aria-haspopup="dialog" hidden>${t('Смотреть таблицу','View table')}</button>
  </div>
  ${projectDialog('panes','Размеры окон','Window sizes',`<div class="window-list">
  <div tabindex="0" role="region" aria-label="Размеры стекла" data-label="Glass sizes">
   <table>
    <thead><tr><th>${t('Марка','Ref.')}</th><th>${t('Ш × В, см','W × H, cm')}</th><th>${t('Стекло','Pane')}</th><th>${t('Шт.','Qty')}</th></tr></thead>
    <tbody>${entries}</tbody>
   </table>
  </div>
  <p class="note">${t('Размеры даны по стеклу без рамы. Выберите марку, чтобы открыть чертёж панели.','Sizes exclude the frame. Choose a reference for the panel drawing.')}</p>
  <a class="text-action" href="${windowFile}" download="${downloadName}">${t('Скачать размеры окон PDF','Download window sizes PDF')}</a>
  </div>`)}`;
}

function freightBox(choices,freight,kg){
 const destinations=Object.entries(routes).map(([key,{ru,en}])=>
  `<option value="${key}" data-en="${en}"${choices.route===key?' selected':''}>${ru}</option>`).join('');
 const vehicles=trucks.map(({tonnes})=>`<option value="${tonnes}" data-en="${tonnes} t"${choices.tonnes===tonnes?' selected':''}>${String(tonnes).replace('.',',')} т</option>`).join('');
 return `<section class="freight" data-kg="${kg}" data-part="freight" aria-labelledby="freight-title" id="delivery">
  <div class="freight-title"><h3 id="freight-title">${t('Доставка','Delivery')}</h3>
   <output id="shipping-cost" for="freight-route freight-tonnes freight-trips freight-km freight-price">${roubles(freight.subtotal)}</output></div>
  <div class="freight-fields">
   <label>${t('Маршрут','Route')}<select id="freight-route">${destinations}</select></label>
   <label>${t('Машина','Payload')}<select id="freight-tonnes">${vehicles}</select></label>
   <label hidden>${t('Км в одну сторону','Km one way')}<input id="freight-km" inputmode="numeric" autocomplete="off" maxlength="5" value="${choices.km}"></label>
   <label hidden>${t('Цена за рейс, ₽','Rate per trip, ₽')}<input id="freight-price" inputmode="decimal" autocomplete="off" maxlength="14" placeholder="₽"></label>
   <label>${t('Рейсы','Trips')}<input id="freight-trips" inputmode="numeric" autocomplete="off" maxlength="2" value="${choices.trips}"></label>
  </div>
  <small id="freight-error" role="alert" hidden></small>
  <small class="freight-rate"><span id="freight-detail">${t('От ','From ')}${roubles(freight.perTrip)}${t(' за рейс',' per trip')}</span>
   <a id="freight-source" href="${freight.link}" target="_blank" rel="noopener noreferrer">${t('Тариф перевозчика','Carrier rates')}</a></small>
  <small id="freight-scope"></small>
 </section>`;
}

function chapterChoices(folder,q,kit){
 return `<div class="page chapter-choices" hidden>
  <button type="button" aria-controls="systems" aria-expanded="false">
   <img src="${folder}shell.svg${q}" width="98" height="98" alt="" loading="lazy">
   <span><strong>${t('Устройство','Construction')}</strong>
    <small>${t('Схемы и пояснения','Drawings and notes')}</small></span>
  </button>
  <button type="button" aria-controls="materials" aria-expanded="false">
   <span><strong>${t('Стоимость','Cost')}</strong>
    <small>${t('Домокомплект','Self-build kit')} <b id="kit-preview">${kit==null?'—':'≈ '+roubles(kit)}</b></small></span>
  </button>
 </div>`;
}

function budget(s){
 const materials=bill(s),rows=[...materials,...workRows(s)],estimate=quote(rows),tent=s.cover!=='panels';
 const groups=costGroups(rows,estimate.lines);
 const kg=pricedLoad(s,materials),choices=defaultTrip(s.cover);
 choices.trips=minimumTrips(kg,choices.tonnes);
 const freight=delivery({...choices,kg}),total=transportTotal(estimate,freight);
 const summary=groups.concat({key:'freight',sum:freight.subtotal,ru:'Доставка',en:'Delivery'}).map(({key,sum,ru,en})=>
  readout([ru,en],roubles(sum),`data-inspect="${key}" aria-controls="worksheet"${key==='installation'?' hidden':''}`)).join('');
 const rates=rows.map(({key,ru,en,quantity,rate,spec,specEn,link,unit,alternative,section},i)=>{
  const label=t(spec,specEn),unitRu=ruUnit(unit),group=groups.find(g=>g.items.includes(i));
  const compare=alternative?`<div class="price-example" data-part="${group.key}">
   <div><strong data-compare-title>${t(alternative.ru,alternative.en)}</strong>
   <a data-comparison-link href="${escape(alternative.link)}" target="_blank" rel="noopener noreferrer">${t('Другой поставщик','Other supplier')}</a></div>
   <button type="button" data-compare="${key}" data-example-rate="${alternative.rate}" hidden>${t('Применить ','Apply ')}<span data-compare-amount>${roubles(alternative.rate)}</span>/${t('м²','m²')}</button>
  </div>`:'';
  const data=section?`data-work="${key}"`:`data-material="${key}"`;
  const source=link?`<a href="${escape(link)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label;
  const title=section&&rows[i-1]?.section!==section?
   `<h3 class="work-heading" data-section="${section}"${section==='installation'?' hidden':''}>${t(group.ru,group.en)}</h3>`:'';
  return `${title}<div class="bill-row" data-quantity="${quantity}" ${data} data-unit="${unit}" data-rate="${rate}" data-part="${group.key}"${section==='installation'?' hidden':''}>
    <div><label for="price-${key}">${t(ru,en)}</label><small>
     <span data-original-price>${source}</span>
     <span data-chosen-price hidden></span>
    </small></div>
    <div class="quantity">${t(String(quantity).replace('.',',')+' '+unitRu,quantity+' '+unit)}</div>
    <div class="cost"><input id="price-${key}" type="text" inputmode="decimal" autocomplete="off" maxlength="14" aria-label="${ru}, ₽ за ${unitRu}" data-label="${en}, ₽ per ${unit}" value="${String(rate).replace('.',',')}" placeholder="—"></div>
    <output for="price-${key}">${roubles(estimate.lines[i])}</output>
   </div>${compare}`;
 }).join('');
 const limits=tent?t('Трубы и молния подобраны по аналогам. Запас на швы и опоры считаются отдельно.','Reference tubes and zipper. Seam allowances and supports are extra.'):
  t('Окна учтены с рамами. Число листов и упаковок округлено вверх по площади. Размер свай для сравнения, грунт и нагрузки нужно проверить.','Windows include frames. Sheet and pack counts round up by area. Pile size is indicative, subject to ground and load checks.');
 const exclusions=tent?'':t('Отдельно считаем запас на раскрой, утепление стен, двери, крепёж, работы по основанию и террасе, коммуникации и интерьер.','Cutting waste, wall insulation, doors, fixings, base and deck labour, utilities and interiors are extra.');
 const html=`<section class="page chapter estimate" id="materials" aria-labelledby="materials-title">
  <div class="chapter-heading">
    <h2 id="materials-title">${t('Стоимость','Cost')}</h2>
    <div class="budget-total">
      <span class="overline">${t('Домокомплект · ориентир','Self-build kit · estimate')}</span>
      <output id="kit-price" aria-live="polite">${roubles(estimate.kit)}</output>
      <small>${tent?t('Каркас, покрытие и подготовка к сборке','Frame, cover and preparation'):
        t('Каркас, панели, окна и работа в мастерской','Frame, panels, windows and workshop labour')}</small>
    </div>
    <label class="mount-choice" hidden>
      <input type="checkbox" id="include-install">
      <span>${t('Добавить монтаж','Add assembly')} <strong id="mount-extra">+${roubles(estimate.installation)}</strong></span>
    </label>
    <div class="cost-groups">${summary}</div>
    <div class="bill-sum delivered-total"><span data-total-title>${t('Итого с доставкой','Total with delivery')}</span><output id="delivered" aria-live="polite">${roubles(total)}</output></div>
    <p class="note">${tent?t('Стоимость предварительная.','Preliminary estimate.'):t('В итог включены материалы для основания, пола и террасы. Монтаж купола рассчитан для готового основания.','Total includes base, floor and deck materials. Assembly assumes a prepared base.')} ${t('Цены можно изменить.','Rates are editable.')}</p>
    <div class="worksheet-tools">
     <a id="sheet" hidden>${t('Скачать расчёт CSV','Download CSV')}</a>
     <button type="button" id="reset-rates" hidden>${t('Сбросить','Reset')}</button>
    </div>
  </div>
  <div class="worksheet" id="worksheet">
    ${freightBox(choices,freight,kg)}
    <div class="bill-intro">
     <h3>${t('Материалы','Materials')}</h3>
     <small id="included">${t('Учтено позиций','Items priced')} <b>${estimate.selected.length-estimate.missing} / ${estimate.selected.length}</b></small>
    </div>
    <div class="bill-row bill-head" aria-hidden="true">${t('Позиция','Item')}${t('Количество','Quantity')}${t('Цена за ед., ₽','Rate, ₽')}${t('Сумма','Cost')}</div>
    ${rates}
    <p id="bad-price" role="alert" hidden>${t('Укажите цену от 0 до 999 999 999 ₽ с точностью до копейки.','Enter a price of 0 to 999,999,999 ₽ with up to two decimals.')}</p>
    <p id="missing-price" role="alert" hidden>${t('Заполните пустые цены. Чтобы исключить позицию, укажите 0.','Enter the missing prices. Use 0 to exclude an item.')}</p>
    <div class="bill-sum">${t('Все материалы','All materials')}<output id="subtotal">${roubles(estimate.materials)}</output></div>
    <div class="bill-sum">${t('Работа в мастерской','Workshop labour')}<output id="shop-total">${roubles(estimate.workshop)}</output></div>
    <div class="bill-sum" data-section="installation" hidden>${t('Монтаж купола','Dome assembly')}<output id="mount-total">${roubles(estimate.installation)}</output></div>
    <div class="bill-sum">${t('Доставка','Delivery')}<output id="freight-total">${roubles(freight.subtotal)}</output></div>
    <div class="bill-sum bill-delivered"><span data-total-title>${t('Итого с доставкой','Total with delivery')}</span><output id="grand-total">${roubles(total)}</output></div>
    <p class="note">${t('Предварительная смета. Расценки на работы зависят от трудоёмкости. За основу взяли 1 500 ₽ за час работы одного человека. Цены материалов проверили','Preliminary estimate. Labour rates are based on estimated time at ₽1,500 per person-hour. Material prices checked on')} ${checked}. ${limits} ${exclusions}
     ${s.waterArea?t('Пол учтён до выреза чаши. Бассейн и усиление основания рассчитываются отдельно.','The floor is measured before the pool opening. Basin and foundation reinforcements are separate.') :''}
     ${s.missingBodies?t('Есть элементы без расчётного объёма.','Some elements have no measured volume.'):''}</p>
  </div>
  <button type="button" class="chapter-close" hidden>${t('Свернуть стоимость','Collapse cost')}</button>
 </section>`;
 return {html,kit:estimate.kit};
}

function fileSize(bytes){
 return bytes>=1048576?measure(bytes/1048576,1,'МБ','MB'):measure(bytes/1024,0,'КБ','KB');
}

export function filePanel(entries,notes=[]){
 const formats=[...new Set(entries.map(f=>f.format))];

 const group=(title,items)=>`<div><h3>${t(...title)}</h3>${items.map(f=>`
  <a class="file" href="${f.href}" download="${f.filename}">
   <span>${t(...f.label)}</span><small>${f.format} · ${fileSize(f.bytes)}</small>
   <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M10 2v11m-5-5 5 5 5-5M3 15v2h14v-2"/></svg>
  </a>`).join('')}</div>`;
 return `<details class="page files" id="files">
  <summary>
   <span>${t('Файлы проекта','Project files')} · ${entries.length}</span>
   <small>${formats.join(' · ')}</small>
  </summary>
  <div class="file-grid">
   ${group(['Документы','Documents'],entries.filter(f=>f.format==='PDF'))}
   ${group(['Модели и проекты','Models and designs'],entries.filter(f=>f.format!=='PDF'))}
   ${notes.map(note=>`<p class="note">${t(...note)}</p>`).join('')}
  </div>
 </details>`;
}

function panelPicker(sheets,targets,frame){
 const groups=sheets.find(sheet=>sheet.kind==='facades')?.modules;
 if(!groups?.length)return '';
 const options=groups.map(({label,count,glass})=>{
  const page=targets[label];
  if(!Number.isInteger(page)||page<3)throw Error('Missing PDF page for '+label);
  const title=label+' · '+(glass?'Окно':'Панель')+' × '+count;
  const en=label+' · '+(glass?'Window':'Panel')+' × '+count;
  return `<option value="${label}" data-page="${page}" data-en="${en}">${title}</option>`;
 });
 return `<div id="module-picker" hidden>
   <select id="panel-code" aria-label="Марка панели" data-label="Module reference">
    <option value="" data-en="Select a panel">Выберите панель</option>
    ${options.join('')}
   </select>
   <a id="panel-page" target="_blank" rel="noopener" data-file="${frame}" hidden></a>
  </div>`;
}

export function projectPage({item,stats:s,model,plans,layout=[],sheets,panelPages,files,version='',coverFirst=false,highlights={}}){
 const q=version?'?v='+version:'',key=projectKey(item),inside=interiors.includes(item);
 const asset='../../assets/';
 const folder='../files/'+key+'/',hasPlan=!!plans,empty=s.purpose==='empty',tent=s.cover!=='panels';
 const from=inside&&!coverFirst?'interiors':'houses',home=storyHome(item.id);
 const path=coverFirst?storyPath(item.id):roomPath(item.id);
 const hero=from==='houses'?facade(home.id):'stories/'+item.id+'-photo.jpg';
 const next=nextHome(home);
 const planTitle=empty?['Схема тента','Tent plan']:['Планировка','Floor plan'];
 const title=escape(from==='houses'?home.title[0]:rooms[item.id][0]),projectName='Геосатва · '+escape(home.code)+' · '+title;
 const form=from==='houses';
 const projectHref=(form?formLink(home):exampleLink(item,true)).replace('./','../../');
 const fit=!form&&inside?fitLink(item).replace('./','../../'):'';
 const galleryData=gallery(item,s,asset,q,coverFirst);
 const opening=form?formOpening(home,q):galleryData.opening;
 const more=galleryData.more+extraChoices(home,q);
 const sameShoot=storyKey(item)===storyKey(home.items[0]);
 const diagram=tent?'':airDrawing(model);
 const dl=(file,base,ru,en,format)=>({href:folder+file+q,filename:'GeoSatva-'+key+'-'+base,label:[ru,en],format,bytes:files[file]});
 const cost=budget(s);
 const chapters=`  ${more?`<div class="other-projects" id="options">${more}</div>`: ''}
  <section class="page chapter structure" id="structure" aria-labelledby="structure-title">
   <div class="chapter-heading">
    <h2 id="structure-title">${t(tent?'Размеры тента':'Размеры дома',tent?'Shelter size':'House dimensions')}</h2>
    <div class="dimensions">${summary(s,highlights)}</div>
    ${windowSchedule(s,panelPages,folder+'frame.pdf'+q,folder+'windows.pdf'+q,'GeoSatva-'+key+'-windows.pdf')}
   </div>
   ${cutaway({s,home,title,item,folder,q,highlights})}
  </section>
  ${!form?series(home,asset,q,item):''}
  ${hasPlan?`<section class="page chapter plan" id="plan" aria-labelledby="plan-title">
   <div class="chapter-heading">
    <h2 id="plan-title">${t(...planTitle)}</h2>
    ${form?`<h3>${t('Пример','Example')} · ${t(...rooms[item.id])}</h3>`:''}
    <p>${t(...item.caption)}</p>
    ${legend(layout,'plan-view')}
    ${layoutNote(s,item)}
    <a class="text-action" href="${folder}interior.pdf${q}" download="GeoSatva-${key}-interior.pdf">${t('Скачать план PDF','Download plan PDF')}</a>
   </div>
   <div class="floor-print" id="plan-view">
    <span class="ru-plan">${plans[0]}</span><span class="en-plan">${plans[1]}</span>
   </div>
  </section>`:''}
  ${familyDetails(home,item,asset,q)}
  ${chapterChoices(folder,q,cost.kit)}
  <section class="page chapter plan technology" id="systems" aria-labelledby="systems-title">
   <div class="chapter-heading">
    <h2 id="systems-title">${sheets.length>1?t('Устройство','Construction'):t(...(sheets[0].webTitle??sheets[0].title))}</h2>
    ${sheetChoices(sheets)}
    <div class="sheet-notes" aria-live="polite">
     ${sheets.map((sheet,i)=>`<div data-system-note="${sheet.kind}" aria-hidden="${i!==0}">
      <p>${t(...(sheet.webNote??sheet.note))}</p>
      ${legend(sheet.webFacts,'plate-'+sheet.kind)}
     </div>`).join('')}
    </div>
    ${panelPicker(sheets,panelPages,folder+'frame.pdf'+q)}
    <div class="system-actions">
     <a class="text-action" href="${folder}systems.pdf${q}" download="GeoSatva-${key}-systems.pdf">${t('Скачать схемы PDF','Download diagrams PDF')}</a>
     ${diagram?`<button type="button" class="text-action" aria-controls="airflow" aria-haspopup="dialog" hidden>${t('Проветривание','Airflow')}</button>
      ${projectDialog('airflow','Проветривание','Airflow',`<div class="currents">${diagram}</div><p>${t('Стрелки показывают, как воздух может проходить через купол. Расход и скорость воздуха рассчитывают отдельно.','The arrows show a possible air path. Airflow and velocity require a separate calculation.')}</p>`)}`:''}
    </div>
   </div>
   <div class="floor-print">
    ${sheets.map((s,i)=>`<span id="plate-${s.kind}" data-system-plate="${s.kind}"${i?' hidden':''}>${technologySvg(s)}</span>`).join('')}
   </div>
   <button type="button" class="chapter-close" hidden>${t('Свернуть устройство','Collapse construction')}</button>
  </section>
  ${cost.html}
  ${filePanel([
   dl('brief-'+item.id+'.pdf','brief.pdf','Паспорт проекта','Project overview','PDF'),
   hasPlan?dl('interior.pdf','interior.pdf',...planTitle,'PDF'):'',
   s.daylight?.count&&files['windows.pdf']?dl('windows.pdf','windows.pdf','Размеры окон','Window sizes','PDF'):'',
   dl('systems.pdf','systems.pdf','Схемы устройства','Construction diagrams','PDF'),
   dl('frame.pdf','frame.pdf',tent?'Рёбра и покрытие':'Каркас и панели',tent?'Ribs and cover':'Frame and panels','PDF'),
   dl('geosatva-'+key+'.glb','view.glb',s.hasLayout?'Дом с интерьером':'Вид в объёме',s.hasLayout?'Furnished model':'Presentation model','GLB'),
   dl('frame.skp','frame.skp',tent?'Тент SketchUp':'Корпус SketchUp',tent?'SketchUp shelter':'SketchUp shell','SKP'),
   dl('project.json','project.json','Проект Геосатвы','GeoSatva design','JSON')
  ].filter(Boolean),[
   ['Это эскизный проект. Размеры и узлы смотрите в чертежах. До строительства проверьте проект с инженером.','Concept design. Refer to drawings for dimensions and joints. Have an engineer review the project before building.'],
   ['PDF на русском. GLB для просмотра, SKP для работы с конструкцией. JSON открывается в редакторе Геосатвы.','PDFs in Russian. View the GLB, inspect the structure in SketchUp or edit the JSON in GeoSatva.']
  ])}
  `;
 return readerPage({item,asset,q,projectName,hero,path,key,from,hasPlan,planTitle,opening,projectHref,fit,more,next,chapters});
}

export function readerPage({item,asset,q,projectName,hero,path,key,from,hasPlan,planTitle,opening,projectHref,fit,more,next,chapters,priced=true,envelope}){
 const back='../../?'+(from==='houses'?'forms=all':'more=rooms')+'#'+from;
 const header=mast.replaceAll('href="#','href="../../#').replaceAll('="./','="../../').replaceAll('.svg#','.svg'+q+'#').replace('icon.svg"','icon.svg'+q+'"').replace('href="../../#'+from+'"','aria-current="page" href="../../#'+from+'"');
 const home=homeCatalogue.find(h=>h.id===path.split('/')[0]);
 const selected=from==='houses'?null:additionalRooms.find(v=>v.id===item.id)??item;
 const stay=livingSection(home,selected,q);
 return `<!doctype html>
<html lang="ru" id="top">
<head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <title>${projectName}</title>
 <meta name="description" content="${escape(item.caption[0])}">
 <meta property="og:title" content="${projectName}">
 <meta property="og:image" content="https://2fairy.github.io/geosatva/assets/${hero}${q}">
 <link rel="icon" href="../../icon.svg${q}">
 <link rel="preload" href="${asset}manrope-variable.ttf${q}" as="font" type="font/ttf" crossorigin>
 <link rel="stylesheet" href="../../src/welcome.css${q}">
 <link rel="stylesheet" href="../../src/project-reader.css${q}">
 <script type="module" src="../../src/project-reader.js${q}"></script>
</head>
<body class="reader" data-path="../${path}" data-from="${from}" data-key="${key}" data-id="${item.id}" data-cover="${item.cover??''}" data-pair="${item.pair?'1':'0'}">
 ${header}
 <main>
  <div class="page local-nav">
   <a data-back href="${back}">← ${t('Каталог','Catalogue')}</a>
   ${stay?`<a href="#stay">${t('Для жизни','Living')}</a>`: ''}
   ${more?`<a href="#options">${t('Варианты','Options')}</a>`:''}
   ${hasPlan?`<a href="#plan">${t(...planTitle)}</a>`:''}
   ${priced?`<a href="#systems">${t('Устройство','Construction')}</a><a href="#materials">${t('Стоимость','Cost')}</a>`:''}

  </div>
  ${opening}
  <div class="page opening-tools">
   <div class="tool-group">
    <a class="primary" id="open-design" href="${projectHref}">${t('Открыть в 3D','Explore in 3D')}</a>
    ${fit?`<a id="fit-design" href="${fit}" hidden>${t('Примерить в редакторе','Try in my dome')}</a>`:''}
    <a href="#contact">${t('Обсудить сборку','Discuss assembly')}</a>
    ${more?`<a href="#options">${t('Интерьеры','Interiors')}</a>`:''}

   </div>
   <div class="share-project">
    <button id="copy-project" type="button">${t('Поделиться','Share')}</button>
    <span role="status" class="share-status"></span>
    <input type="text" readonly hidden aria-label="Ссылка на проект" data-label="Project link">
   </div>
  </div>
  ${!selected?formFacts(home,envelope):''}
  ${stay}
  ${chapters}
  <section id="contact" class="page contact" aria-labelledby="contact-title">
   <div><h2 id="contact-title">${t('Обсудить сборку','Discuss assembly')}</h2>
    <p>${t('Отправьте Григорию ссылку на проект и укажите, где хотите строить. Он уточнит комплектацию и стоимость сборки.','Send Gregory the project link and your location. He can confirm the specifications and estimate assembly costs.')}</p>
   </div>
   <a class="primary" id="telegram" href="https://t.me/Bearlove_Gregory" target="_blank" rel="noopener noreferrer">Telegram · @Bearlove_Gregory</a>
  </section>
 </main>
 <footer class="page reader-footer">
  <button type="button" data-privacy>${t('Данные и cookie','Data and cookies')}</button>
  <a data-back href="${back}">${t('Все проекты','All projects')}</a>
  <a class="next-project" href="../${next.id}/"><small>${t('Следующий дом','Next home')}</small> ${t(...next.title)}</a>
 </footer>
</body>
</html>`;
}
