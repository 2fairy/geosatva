// Static bilingual project sheets. Everything needed to compare models or
// download the drawings works without initialising the 3D editor.
import {interiors,exampleLink,fitLink} from '../src/showcase.js';
import {houseStories,rooms,storyKey,storyPath,storyHome,currentPhotoOrder,roomPath,houseCover,separateCover} from '../src/house-stories.js';
import {bill,amounts,checked,ruUnit} from '../src/project-budget.js';
import {projectKey} from './project-models.mjs';
import {technologySvg} from './project-systems.mjs';
import {airDrawing} from './project-section.mjs';

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const t=(ru,en)=>`<span data-en="${escape(en)}">${escape(ru)}</span>`;
const measure=(n,d=1,unit='м²',other=unit.replace('м','m'))=>
 t(n.toFixed(d).replace('.',',')+' '+unit,n.toFixed(d)+' '+other);
const roubles=n=>n===null?'—':n.toLocaleString('ru-RU')+' ₽';
const fact=(ru,en,value)=>value==null?'':`<div><dt>${t(ru,en)}</dt><dd>${value}</dd></div>`;
const choice=(name,ru,en,initial=false)=>`<button type="button" data-choice="${name}" aria-pressed="${initial}">${t(ru,en)}</button>`;
function residents(s){
 if(s.purpose!=='home'||!s.places)return '';
 const people=s.places,guest=(s.capacity??people)-people;
 const ru=people+' '+(people===1?'житель':people<=4?'жителя':'жителей');
 return t(ru+(guest>0?' и '+(guest===1?'гость':guest+' гостя'):''),
   people+(people===1?' resident':' residents')+(guest>0?guest===1?' and a guest':' and '+guest+' guests':''));
}

function gallery(item,s,asset,q,coverFirst){
 const home=storyHome(item.id);
 const caption=residents(s)||(s.cover==='film'?t('Плёнка','Film'):s.cover==='canvas'?t('Ткань','Canvas'):'');
 const album=currentPhotoOrder(item.id).map(({id})=>({id,label:rooms[id],src:'stories/'+id+'.jpg',path:roomPath(id)}));
 if(separateCover(home)){
  album.splice(coverFirst?0:1,0,{id:home.id,exterior:true,label:['Снаружи','Exterior'],src:houseCover(home),path:storyPath(home.id)});
 }
 const photos=album.map(({id,exterior,label,src,path},index)=>{
  // The hero has no action. The other photos are direct links to the
  // drawing set for that variant, including when JavaScript is disabled.
  const link=index?` href="../${path}"`:'',tag=index?'a':'div';
  const sizes=index?'(max-width: 700px) 48vw, 36vw':'(max-width: 700px) 94vw, 68vw';
  const sources=exterior?'':` srcset="${asset}stories/${id}-s.jpg${q} 720w, ${asset}${src}${q} 1536w" sizes="${sizes}"`;
  return `<${tag} class="opening-image" data-${exterior?'outside':'photo'}="${id}"${link}>
    <img alt="${escape(label[0])}" data-alt="${escape(label[1])}" width="${exterior?1200:1536}" height="${exterior?900:1024}" ${index?'decoding="async"':'fetchpriority="high"'} src="${asset}${src}${q}"${sources}>
    ${index?`<span class="photo-caption" aria-hidden="true">${t(...label)}</span>`:''}
   </${tag}>`;
 });
 return `<section class="page opening" aria-labelledby="project-title">
   <div class="house-title">
    <h1 id="project-title">${escape(home.code)}</h1>
    ${caption?`<div class="house-places">${caption}</div>`:''}
   </div>
   <div class="house-photos" data-shots="${photos.length}">${photos.join('')}</div>
  </section>`;
}

// Each set is photographed from a single master view and delivered as
// one contact sheet. Four equal windows let it reflow without extra files.
function series(home,asset,q){
 return `<div class="page frames" role="img" aria-label="${escape(home.code)} · Четыре ракурса" data-label="${escape(home.code)} · Four views">
  ${Array.from({length:4},()=>`<span><img src="${asset}sites/series-${home.id}.jpg${q}" width="1536" height="1024" alt="" loading="lazy" decoding="async"></span>`).join('')}
 </div>`;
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
 const names={routes:['Сети','Services'],foundation:['Опоры','Base'],socket:['Труба','Flue']};
 const compact=s=>names[s.kind]??s.title;
 return `<div class="sheet-choices">
   <div class="drawing-mode" role="group" aria-label="Схемы" data-label="Diagrams">
    ${sheets.map((s,i)=>`<button type="button" data-system="${s.kind}" aria-pressed="${i===0}">${t(...compact(s))}</button>`).join('')}
   </div>
   <select id="sheet-index" aria-label="Выбрать схему" data-label="Choose a diagram">
    ${sheets.map(s=>`<option value="${s.kind}" data-en="${escape(s.title[1])}">${escape(s.title[0])}</option>`).join('')}
   </select>
  </div>`;
}

function layoutFacts(s,item){
 if(s.wcStatus==='no-fit'){
  const alternate=item.id==='basin'?'<a class="text-action" href="../'+roomPath('water')+'#plan">'+
   t('Бассейн с парной и санузлом','Pool with sauna and WC')+'</a>':'';
  return '<dl class="layout-facts">'+fact('Санузел','WC',t('Не поместился','No space'))+'</dl>'+alternate;
 }
 if(s.publicWC){
  const size=[s.publicWC.width,s.publicWC.depth].map(n=>Math.round(n*100)).join(' × ');
  return `<dl class="layout-facts">${fact('Санузел с раковиной','WC with hand basin',t(size+' см',size+' cm'))}
   ${s.publicWC.serviceArea?fact('Ниша вдоль стены','Fitted wall recess',measure(s.publicWC.serviceArea,2)):''}</dl>`;
 }
 if(!s.separateBath&&!s.netSize)return '';
 const size=s.netSize?.map(n=>n.toFixed(2)).join(' × ');
 return `<dl class="layout-facts">${s.separateBath?fact('Душ и туалет','Shower and WC',t('Два входа','Separate doors')):''}
  ${s.upperArea?fact('Пол яруса','Usable loft floor',measure(s.upperArea,2)):''}
  ${size?fact('Сетка для отдыха','Lounge net',t(size.replaceAll('.',',')+' м',size+' m')):''}</dl>`;
}


function summary(s){
 const dimensions=['width','depth','height'].map(k=>s[k].toFixed(2)).join(' × ');
 const metric=(ru,en,n,d=1,u='м²',v)=>n==null?'':fact(ru,en,measure(n,d,u,v));
 return [
  fact('Ширина × длина × высота','Width × length × height',t(dimensions.replaceAll('.',',')+' м',dimensions+' m')),
  metric('Площадь основания','Footprint',s.floorArea),
  metric('Пол со сводом от 2,2 м','Floor with 2.2 m headroom',s.standingArea),
  metric(s.beforeOpening?'Объём до выреза входа':'Объём оболочки',s.beforeOpening?'Volume before door cut':'Shell volume',s.volume,1,'м³'),
  s.glassCount?fact('Оконные кассеты','Window modules',s.glassCount):'',
  s.glassCount?metric('С рамами','With frames',s.glassArea,2):'',
  s.daylight?.count?metric('Видимое стекло','Visible glass',s.daylight.area,2):'',
  s.cover!=='panels'?metric(s.cover==='film'?'Плёнка с пологом':'Ткань с пологом',s.cover==='film'?'Film with flap':'Fabric with flap',s.coverArea):'',
  s.terrace>0?metric('Ширина террасы','Deck width',s.terrace,1,'м'):'',
  s.hasSeating?fact('На террасе','On the deck',t('Два кресла и столик','Two chairs and table')):'',
  s.outlet?fact('Ячейка дымохода','Flue panel',escape(s.outlet)):'',
  metric('Зеркало воды','Water surface',s.waterArea),
  metric('Глубина воды','Water depth',s.waterDepth,2,'м'),
  metric('Объём воды','Water volume',s.waterLitres==null?null:s.waterLitres/1000,2,'м³'),
  metric('Парная','Sauna',s.saunaArea),
  s.gardenIslands?fact('Островки растений','Planting islands',s.gardenIslands):'',
  s.purpose==='home'&&s.places?fact('Постоянные спальные места','Permanent beds',s.places):''
 ].join('');
}

function windowSchedule({daylight},pages,pdf){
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
 return `<details class="window-list">
  <summary>${t('Размеры окон','Window sizes')}</summary>
  <div tabindex="0" role="region" aria-label="Размеры стекла" data-label="Glass sizes">
   <table>
    <thead><tr><th>${t('Марка','Ref.')}</th><th>${t('Ш × В, см','W × H, cm')}</th><th>${t('Стекло','Pane')}</th><th>${t('Шт.','Qty')}</th></tr></thead>
    <tbody>${entries}</tbody>
   </table>
  </div>
  <p class="note">${t('Размеры и площадь одного видимого стекла без рамы. По марке откроется чертёж кассеты в PDF.','Visible spans and area per pane, excluding the frame. Choose a reference for the module drawing in the PDF.')}</p>
 </details>`;
}

function budget(s){
 const rows=bill(s),estimate=amounts(rows),tent=s.cover!=='panels';
 const rates=rows.map(({key,ru,en,quantity,rate,spec,specEn,link,unit},i)=>{
  const label=t(spec,specEn),unitRu=ruUnit(unit);
  return `<div class="bill-row" data-quantity="${quantity}" data-material="${key}" data-unit="${unit}" data-rate="${rate??''}">
    <div><label for="price-${key}">${t(ru,en)}</label><small>${link?`<a href="${escape(link)}" target="_blank" rel="noopener noreferrer">${label}</a>`:label}</small></div>
    <div class="quantity">${t(String(quantity).replace('.',',')+' '+unitRu,quantity+' '+unit)}</div>
    <div class="cost"><input id="price-${key}" type="text" inputmode="decimal" autocomplete="off" maxlength="14" aria-label="${ru}, ₽ за ${unitRu}" data-label="${en}, ₽ per ${unit}" value="${String(rate??'').replace('.',',')}" placeholder="—"></div>
    <output for="price-${key}">${roubles(estimate.lines[i])}</output>
   </div>`;
 }).join('');
 const limits=tent?t('Трубы и молния подобраны по аналогам. Без запаса на швы, опор и сборки.','Reference tubes and zipper. Excludes seam allowances, supports and assembly.'):
  t('Объём древесины после запилов, лист без загибов, окна с рамами по цене аналога. Без утепления, фундамента, крепежа, отходов, доставки и работ.','Finished timber volume, flat outer sheet and comparable framed windows. Excludes insulation, foundations, fixings, waste, freight and labour.');
 return `<section class="page chapter estimate" id="materials">
  <div class="chapter-heading">
    <h2>${t('Материалы','Materials')}</h2>
    <div class="budget-total"><span class="overline">${t('По указанным ставкам','Priced items only')}</span>
      <output id="subtotal" aria-live="polite">${roubles(estimate.subtotal)}</output>
      <small id="included">${t('Учтено позиций','Items priced')} <b>${rows.length-estimate.missing} / ${rows.length}</b></small>
    </div>
    <p class="note">${t('Предварительный расчёт. Введите свои цены для сравнения.','An example for comparing materials. Edit the prices below.')}</p>
  </div>
  <div class="worksheet">
    <div class="bill-row bill-head" aria-hidden="true">${t('Позиция','Material')}${t('Количество','Quantity')}${t('Цена за ед., ₽','Rate, ₽')}${t('Сумма','Cost')}</div>
    ${rates}
    <p id="bad-price" role="alert" hidden>${t('Укажите цену от 0 до 999 999 999 ₽ с точностью до копейки.','Enter a price of 0 to 999,999,999 ₽ with up to two decimals.')}</p>
    <div class="worksheet-tools">
     <button type="button" id="reset-rates">${t('Вернуть ставки','Reset prices')}</button>
     <a id="sheet" hidden>${t('Скачать расчёт CSV','Download CSV')}</a>
    </div>
    <p class="note">${t('Примеры розничных цен','Example retail prices')} · ${checked}. ${limits}
     ${s.missingBodies?t('Есть элементы без расчётного объёма.','Some elements have no measured volume.'):''}</p>
  </div>
 </section>`;
}

function download(path,filename,label,other,kind,bytes){
 const size=bytes>1048575?measure(bytes/1048576,1,'МБ','MB'):measure(bytes/1024,0,'КБ','KB');
 return `<a class="file" href="${path}" download="${filename}">
  <span>${t(label,other)}</span><small>${kind} · ${size}</small></a>`;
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

export function projectPage({item,stats:s,model,plans,sheets,panelPages,files,version='',coverFirst=false}){
 const q=version?'?v='+version:'',key=projectKey(item),inside=interiors.includes(item);
 const asset='../../assets/';
 const folder='../files/'+key+'/',hasPlan=!!plans,empty=s.purpose==='empty',tent=s.cover!=='panels';
 const from=inside&&!coverFirst?'interiors':'houses',home=storyHome(item.id);
 const path=coverFirst?storyPath(item.id):roomPath(item.id);
 const hero=coverFirst?houseCover(home):'stories/'+item.id+'.jpg';
 const next=houseStories[(houseStories.indexOf(home)+1)%houseStories.length];
 const planTitle=empty?['Схема тента','Tent plan']:['Планировка','Floor plan'];
 const title=escape(rooms[item.id][0]),projectName='Геосатва · '+escape(home.code)+' · '+title;
 const projectHref=exampleLink(item,inside).replace('./','../../');
 const fit=inside?fitLink(item).replace('./','../../'):'';
 const diagram=tent?'':airDrawing(model);
 const dl=(file,base,ru,en,format)=>download(folder+file+q,'GeoSatva-'+key+'-'+base,ru,en,format,files[file]);
 const brand=`<a class="brand" href="../../" aria-label="Геосатва" data-label="GeoSatva">
   <img src="../../icon.svg${q}" width="48" height="50" alt="">
   <svg aria-hidden="true" viewBox="268 647 1006 105"><use href="${asset}geosatva.svg${q}#wordmark"/></svg>
  </a>`;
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
<body class="reader" data-path="../${path}" data-key="${key}" data-id="${item.id}" data-cover="${item.cover??''}" data-pair="${item.pair?'1':'0'}">
 <header class="mast"><div class="page mast-inner">${brand}
  <nav aria-label="Разделы проекта" data-label="Project sections">
   <a href="../../#${from}">${t('Каталог','Catalogue')}</a>
   ${hasPlan?`<a href="#plan">${t(...planTitle)}</a>`:''}
   <a href="#systems">${t('Схемы','Diagrams')}</a>
   <a href="#materials">${t('Материалы','Materials')}</a>
  </nav>
  <a class="file-nav" href="#files">${t('Скачать','Downloads')}</a>
  <button id="language" type="button" lang="en" aria-label="English">EN</button>
 </div></header>
 <main>
  ${gallery(item,s,asset,q,coverFirst)}
  <div class="page opening-tools">
   <div class="tool-group">
    <a class="primary" id="open-design" href="${projectHref}">${t('Открыть в 3D','Explore in 3D')}</a>
    ${fit?`<a id="fit-design" href="${fit}" hidden>${t('Примерить в редакторе','Try in my dome')}</a>`:''}
    <a href="#contact">${t('Обсудить сборку','Discuss assembly')}</a>
    <a class="all-files" href="#files">${t('Файлы проекта','Project files')}</a>
   </div>
   <div class="share-project">
    <button id="copy-project" type="button">${t('Поделиться','Share')}</button>
    <span role="status" class="share-status"></span>
    <input type="text" readonly hidden aria-label="Ссылка на проект" data-label="Project link">
   </div>
  </div>
  <section class="page chapter structure" id="structure" aria-labelledby="structure-title">
   <div class="chapter-heading">
    <h2 id="structure-title">${t(tent?'Тент':'Оболочка',tent?'Shelter':'Shell')}</h2>
    <dl>${summary(s)}</dl>
    ${windowSchedule(s,panelPages,folder+'frame.pdf'+q)}
   </div>
   <div class="drawing" data-switcher>
    <div class="spec-view">
     <img src="${folder}shell.svg${q}" data-layer-view="shell" width="800" height="800" alt="${escape(home.code)} · Снаружи" data-alt="${escape(home.code)} · Exterior" decoding="async" loading="lazy">
     <img src="${folder}section.svg${q}" data-layer-view="cut" width="800" height="800" alt="Разрез ${title}" data-alt="Section · ${escape(rooms[item.id][1])}" decoding="async" loading="lazy" aria-hidden="true">
     ${diagram?`<div class="currents" data-layer-view="air" hidden>${diagram}</div>`:''}
    </div>
    <div class="drawing-mode" role="group" aria-label="Слои" data-label="Layers">
     ${choice('shell','Снаружи','Exterior',true)}${choice('cut','Разрез','Section')}${diagram?choice('air','Воздух','Airflow'):''}
    </div>
    <small data-air-note hidden>${t('Схема направления воздуха. Расход и скорости не рассчитаны.','Illustrative air paths. No flow rate or velocity simulation.')}</small>
   </div>
  </section>
  ${series(home,asset,q)}
  ${hasPlan?`<section class="page chapter plan" id="plan" aria-labelledby="plan-title">
   <div class="chapter-heading">
    <h2 id="plan-title">${t(...planTitle)}</h2>
    <p>${t(...item.caption)}</p>
    ${layoutFacts(s,item)}
    <a class="text-action" href="${folder}interior.pdf${q}" download="GeoSatva-${key}-interior.pdf">${t('Скачать план PDF','Download plan PDF')}</a>
   </div>
   <div class="floor-print">
    <span class="ru-plan">${plans[0]}</span><span class="en-plan">${plans[1]}</span>
   </div>
  </section>`:''}
  ${familyDetails(home,item,asset,q)}
  <section class="page chapter plan technology" id="systems" aria-labelledby="systems-title">
   <div class="chapter-heading">
    <h2 id="systems-title">${sheets.length>1?t('Устройство','Construction'):t(...sheets[0].title)}</h2>
    ${sheetChoices(sheets)}
    <div class="sheet-notes" aria-live="polite">
     ${sheets.map((s,i)=>`<p data-system-note="${s.kind}" aria-hidden="${i!==0}">${s.modules?.length?t('Выберите панель на схеме или по марке. Окна показаны чёрным.','Select a panel on the drawing or by reference. Black panels show windows.'):t(...s.note)}</p>`).join('')}
    </div>
    ${panelPicker(sheets,panelPages,folder+'frame.pdf'+q)}
    <a class="text-action" href="${folder}systems.pdf${q}" download="GeoSatva-${key}-systems.pdf">${t('Скачать схемы PDF','Download diagrams PDF')}</a>
   </div>
   <div class="floor-print">
    ${sheets.map((s,i)=>`<span data-system-plate="${s.kind}"${i?' hidden':''}>${technologySvg(s)}</span>`).join('')}
   </div>
  </section>
  ${budget(s)}
  <section class="page chapter files" id="files">
   <div class="chapter-heading">
    <h2>${t('Файлы проекта','Project files')}</h2>
    <p class="note">${t('Это эскизный проект. Размеры и узлы смотрите в чертежах. До строительства проверьте проект с инженером.','Concept design. Refer to drawings for dimensions and joints. Have an engineer review the project before building.')}</p>
   </div>
   <div class="file-grid">
    <div>
     <h3>${t('Документы','Documents')}</h3>
     ${dl('brief-'+item.id+'.pdf','brief.pdf','Паспорт проекта','Project overview','PDF')}
     ${hasPlan?dl('interior.pdf','interior.pdf',...planTitle,'PDF'):''}
     ${dl('systems.pdf','systems.pdf','Схемы устройства','Construction diagrams','PDF')}
     ${dl('frame.pdf','frame.pdf',tent?'Рёбра и покрытие':'Каркас и панели',tent?'Ribs and cover':'Frame and panels','PDF')}
    </div>
    <div>
     <h3>${t('Модели','Models')}</h3>
     ${dl('geosatva-'+key+'.glb','view.glb',s.hasLayout?'Дом с интерьером':'Вид в объёме',s.hasLayout?'Furnished model':'Presentation model','GLB')}
     ${dl('frame.skp','frame.skp',tent?'Тент SketchUp':'Корпус SketchUp',tent?'SketchUp shelter':'SketchUp shell','SKP')}
     ${dl('project.json','project.json','Проект Геосатвы','GeoSatva design','JSON')}
    </div>
    <p class="note">${t('PDF на русском. GLB для просмотра, SKP для работы с конструкцией. JSON открывается в редакторе Геосатвы.','PDFs in Russian. View the GLB, inspect the structure in SketchUp or edit the JSON in GeoSatva.')}</p>
   </div>
  </section>
  <section id="contact" class="page contact" aria-labelledby="contact-title">
   <h2 id="contact-title">${t('Обсудить сборку','Discuss assembly')}</h2>
   <a class="primary" id="telegram" href="https://t.me/Bearlove_Gregory" target="_blank" rel="noopener noreferrer">Telegram · @Bearlove_Gregory</a>
  </section>
 </main>
 <footer class="page reader-footer">
  <button type="button" data-privacy>${t('Данные и cookie','Data and cookies')}</button>
  <a href="../../#${from}">${t('Все проекты','All projects')}</a>
  <a class="next-project" href="../${next.id}/"><small>${t('Следующий дом','Next home')}</small> ${t(...next.title)}</a>
 </footer>
</body>
</html>`;
}
