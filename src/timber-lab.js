import {icon} from './ui-icons.js';
import {bindTabs,selectTab} from './editor-shell.js';
import {timberViews,spaceFields} from './timber-space.js';
import {timberVisit} from './timber-visit.js';
import {setupCatalogue} from './project-catalogue.js';
import {projectExample} from './space-use.js';
import {spaceSettings} from './space-settings.js';
import {tr} from './locale.js';
import {bindShapeMenus} from './dome-picker.js';
import {layerOf} from './timber-mesh.js';
import {homePicker,livingChecks,sketchFacts,disclosureKeys} from './home-picker.js';
import {roomNames} from './timber-room.js';
import {pavilionNames} from './timber-pavilion.js';
import './tool-labels.js';
import './ui-icons.js';
import {fromReference,profilesFor,timberForms,timberLimits,timberURL} from './timber-design.js';
import {buildTimberFrame} from './timber-model.js';
import {TimberStage} from './timber-stage.js';

const $=q=>document.querySelector(q);
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
const metres=n=>fmt(n,3)+' м';
const area=n=>fmt(n)+' м²';
const mm=n=>fmt(n,1)+' мм';
const rows=items=>items.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('');
const views={overview:'Общий вид',room:'Сверху',front:'Спереди',side:'Сбоку',bottom:'Снизу',top:'Сверху',section:'Разрез',
 street:'Издали',garden:'С земли',stairs:'Лестница',yard:'Под домом',living:'Жилой этаж',terrace:'С террасы',studio:'Из студии',lounge:'С балкона',ascent:'Лестница',seat:'Из кресла',flight:'Верхний марш',services:'Инженерия',join:'Изнутри',drain:'Сток воды',plan:'План',scale:'Рост 1,75 м',profile:'В профиль'};
const selected=(button,active)=>button.setAttribute('aria-pressed',String(active));
const ready=()=>$('#calculation').hidden=true;

export function openLab({config,reference}){
 const workspace=$('#workspace'),hide=$('#hidePanel');

 workspace.classList.add('timber-lab');
 const tabs=[...$('#panelTabs').children],scroll=$('#scrollPanel');
 const actions=$('#panelActions'),more=$('#moreActions'),projects=$('#openProjects');
 actions.replaceChildren($('#toFront'),$('#shareProject'),$('#projectLinkField'),$('#cutawayView'),$('#resetModel'));
 const closeActions=()=>{actions.hidden=true;more.setAttribute('aria-expanded','false')};
 more.onclick=()=>{
  actions.hidden=!actions.hidden;
  more.setAttribute('aria-expanded',String(!actions.hidden));
 };
 document.addEventListener('click',e=>{if(!actions.contains(e.target)&&!more.contains(e.target))closeActions()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!actions.hidden){closeActions();more.focus()}});
 $('#shareProject').disabled=false;
 $('#shareProject').onclick=()=>{
  $('#projectLinkField').hidden=false;
  const input=$('#projectLink');input.value=location.href;input.select();
 };
 $('#cutawayView').onclick=()=>{angle(stage.angle==='section'?'overview':'section');closeActions()};
 $('#resetModel').onclick=()=>{change({...fromReference(config.type,reference),interior:'family'});switchTab(tabs[0]);closeActions()};
 let active=tabs.find(t=>'#'+t.getAttribute('aria-controls')===location.hash)??tabs[0];
 const groups=tabs.map(tab=>$('#'+tab.getAttribute('aria-controls')));
 const site=$('#siteChoice').parentElement;
 for(const g of groups)g.replaceChildren();
 const template=document.createElement('template');
 template.innerHTML=`
  <details class="stage" name="inspector" id="labShape" open>
   <summary><span data-icon="dome">${icon("dome")}</span>Форма дома<span class="stage-value" id="shapeSummary"></span></summary>
   <div class="lab-section stage-content">
    <div class="lab-switch" id="labProfile" role="group" aria-label="Вариант формы">
      <button data-mesh="radial">Основная</button><button data-mesh="fine">Частая</button><button data-mesh="bay">Вынос</button>
    </div>
    <div class="home-field" id="labBalconyField" hidden>
     <span id="labBalconyLabel">Балкон и фасад</span>
     <div class="lab-switch" role="group" aria-labelledby="labBalconyLabel">
      <button type="button" data-balcony="original">Деревянный</button>
      <button type="button" data-balcony="ribbon">Кольцевой</button>
     </div>
    </div>
    <div id="labSize"></div>
    <label class="home-field lab-inline" id="glassField">Остекление<select id="labGlass"><option value="private">Приватное</option><option value="balanced">К саду</option><option value="open">Панорамное</option></select></label>
    <small id="labCompare"></small>
   </div>
  </details>
  <div id="labChecks"></div>
  <details class="stage" name="inspector" id="labDimensions">
   <summary><span data-icon="shape">${icon("shape")}</span><b id="labMetrics">Размеры и проходы</b></summary>
   <div class="lab-section stage-content">
    <dl id="labLevels"></dl>
    <small id="labHelp"></small>
   </div>
  </details>
  <details class="stage" name="inspector" id="labParts">
   <summary><span data-icon="rail">${icon("rail")}</span>Детали<span class="stage-value" id="partSummary"></span></summary>
   <div class="lab-section stage-content">
    <select id="labPart" aria-label="Выбрать деталь"></select>
    <dl id="labMeasures" aria-live="polite"></dl>
   </div>
  </details>
  <details class="stage" name="inspector" id="labMaterials">
   <summary><span data-icon="glass">${icon("glass")}</span>Фасад и окружение</summary>
   <div class="lab-section stage-content" id="labExterior"></div>
  </details>
  <details class="stage" name="inspector" id="labCut">
   <summary><span data-icon="ruler">${icon("ruler")}</span>Материалы и раскрой<span class="stage-value" id="stockSummary"></span></summary>
   <div class="lab-section stage-content" id="labStock"></div>
  </details>`;
 scroll.insertBefore(template.content,groups[0]);
 const catalogue=setupCatalogue({
  dialog:$('#projectGallery'),trigger:projects,t:tr,
  read:()=>({design:config.type,opt:spaceSettings({purpose:config.interior==='family'?'home':config.interior}),
   parts:1,fit:active===tabs[3],sketch:true,dimensions:timberForms[config.type].name}),
  choose:number=>location.assign('./editor.html?example='+number+'#group-space'),
  prepare(number){
   const {purpose,mix,places,people,style}=projectExample(String(number)).settings;
   const interior=purpose??'family',extra=mix?.[0]??'';
   if(config.type==='saucer'&&(!Object.hasOwn(pavilionNames,interior)||extra))return {problem:'fit'};
   if(!roomNames[interior]||extra&&!roomNames[extra])return {problem:'fit'};
   const next={...config,interior,extra,extra2:mix?.[1],style,places:places??people,pack:!purpose};
   const fitted=buildTimberFrame(next).levels.room;
   return !fitted||fitted.missing||fitted.missingItems.includes(roomNames[extra])?{problem:'fit'}:{next};
  },
  apply(number,{next}){
   if(!change(next))return false;
   switchTab(tabs[3]);return true;
  }
 });
 groups[0].append($('#labShape'),$('#labDimensions'),$('#labChecks'));
 groups[1].append($('#labParts'));
 groups[2].append($('#labMaterials'),$('#labCut'));
 $('#labExterior').append(site,$('#glassField'));
 const cameraField=document.createElement('label');
 cameraField.className='home-field lab-inline';
 cameraField.innerHTML='Ракурс<select id="labCamera"></select>';
 scroll.append(cameraField);
 $('#siteChoice').onchange=e=>{stage.settingKind=e.target.value;stage.draw()};
 $('#lightPicker').dataset.time='day';
 $('#sceneLight').onchange=e=>stage.landscape($('#lightPicker').dataset.time=e.target.value);

 function address(){
  history.replaceState(history.state,'',timberURL(config,reference)+'#'+active.getAttribute('aria-controls'));
  $('#projectLink').value=location.href;
 }
 function switchTab(tab){
  stage.exitInterior();
  active=tab;
  const index=tabs.indexOf(tab);
  selectTab(tabs,groups,index);
  cameraField.hidden=index===3;
  groups[1].append($('#labParts'));
  if(index===2)groups[2].append($('#labParts'));
  if(index===2)$('#labExterior').prepend(balconyField);
  else $('#labProfile').after(balconyField);
  if(index!==3)groups[index].querySelector('details.stage').open=true;
  projects.hidden=index===1||index===2;
  catalogue.label();
  stage.interior=index===3;
  skin(index>=2);
  angle(index===3?'volume':'overview');
  scroll.scrollTop=0;
  address();
 }
 bindTabs(tabs,i=>{if(active!==tabs[i])switchTab(tabs[i])});
 const picker=homePicker($('#homePicker'),(id,lab)=>{
  if(!lab){location.assign('./editor.html?shape='+id+'#'+active.getAttribute('aria-controls'));return}
  change(saved.get(id)??{...fromReference(id,reference),interior:config.interior,extra:config.extra,extra2:config.extra2,style:config.style,places:config.places,pack:config.pack});
 });
 bindShapeMenus();
 const resetChecks=livingChecks($('#labChecks'),'inspector');
 disclosureKeys($('#scrollPanel'));
 const camera=$('#labCamera'),glass=$('#labGlass');
 const balconyField=$('#labBalconyField');
 const balconyButtons=[...balconyField.querySelectorAll('button')];
 glass.onchange=()=>change({...config,glass:glass.value});
 camera.onchange=()=>{
  const key=camera.value;
  if(['room','living','studio','seat','lounge','wardrobe'].includes(key)&&active!==tabs[3])switchTab(tabs[3]);
  angle(key);
 };
 $('.play-footer').innerHTML='<a id="roomBook" download>Альбом дома · PDF ↓</a><details class="lab-info"><summary>Эскиз · параметры в ссылке</summary><small>Ваш черновик остаётся без изменений. Смета и чертежи для эскиза недоступны.</small></details>';
 disclosureKeys($('.play-footer'));

 $('#canvas').tabIndex=0;
 $('#canvas').setAttribute('aria-label','Вращайте мышью или стрелками. Нажмите на деталь, чтобы узнать размеры.');
 const stage=new TimberStage($('#canvas'),select);
 const tour=timberVisit(stage,panel,()=>refreshViews());
 const refreshViews=timberViews($('#spaceView'),stage,angle,tour.visit,panel);
 let model,studyJob;
 const undo=[],saved=new Map(),chooser=$('#labPart');

 const meshButtons=[...document.querySelectorAll('[data-mesh]')];
 function panel(open){
  workspace.classList.toggle('folded',!open);
  $('#panel').hidden=!open;
  $('#showPanel').hidden=open;
  $('#showPanel').setAttribute('aria-expanded',String(open));
  (open?hide:$('#showPanel')).focus({preventScroll:true});
 }
 $('#showPanel').onclick=()=>panel(true);
 hide.onclick=()=>panel(false);
 function select(part){
  chooser.value=part?.id??'';
  $('#partSummary').textContent=part?.id??'';
  stage.highlight(part);
  const data=[];
  if(part?.p){
   data.push(['Площадь детали',area(part.area)],['Макс. размер ячейки',mm(part.cellSpan)]);
   if(part.kind==='metal')data.push(['Полоса по контуру',mm(part.sheet.width)],
    ['С полями 20/30',part.sheet.folded==null?'Не определено':mm(part.sheet.folded)]);
   else if(part.kind==='steel')data.push(['Ширина контура профиля',mm(part.sheet.width)],['Макс. размер детали',mm(part.sheet.span)]);
   else data.push(['Макс. размер детали',mm(part.sheet.span)]);
   if(part.thickness)data.push(['Толщина',mm(part.thickness*1000)]);
  }else if(part){
   data.push(['Длина',mm(part.length*1000)],['Сечение',fmt(part.width*1000,1)+' × '+mm(part.depth*1000)]);
  }
  $('#labMeasures').innerHTML=rows(data);
  if(part){
   if($('#panel').hidden)panel(true);
   if($('#labParts').parentElement.hidden)groups[tabs.indexOf(active)].append($('#labParts'));
   $('#labParts').open=true;
   $('#labMeasures').scrollIntoView({block:'nearest'});
  }
 }
 function partMenu(){
  const initial=new Option('Нажмите на деталь модели','');
  chooser.replaceChildren(initial);
  const groups=new Map();
  for(const part of [...model.panels,...model.beams]){
   if(!stage.built.layers[layerOf(part)].visible)continue;
   if(!groups.has(part.name)){
    const group=document.createElement('optgroup');
    group.label=part.name;groups.set(part.name,group);chooser.append(group);
   }
   groups.get(part.name).append(new Option(part.id+' · '+part.name,part.id));
  }
  select();
 }
 chooser.onchange=()=>select([...model.panels,...model.beams].find(p=>p.id===chooser.value));
 function skin(on){
  stage.exitInterior();
  $('#lightPicker').hidden=!on;
  stage.setSkin(on);tour.labels();
  selected($('#frameView'),!on);selected($('#surfaceView'),on);
  partMenu();
 }
 $('#frameView').onclick=()=>skin(false);
 $('#surfaceView').onclick=()=>skin(true);
 function angle(key,amount){
  stage.exitInterior();
  if(key==='wardrobe'&&amount!=null){
   stage.wardrobe(amount);
   $('#labWardrobe').value=String(amount);
  }
  selected($('#cutawayView'),key==='section');
  const serviceMode=key==='services'||stage.angle==='services';
  stage.view(key);
  if(serviceMode)partMenu();else select();
  camera.value=key;refreshViews();
 }
 $('#fit').onclick=()=>stage.walk?stage.walk.reset():stage.fit(true);
 function sliders(){
  const lookout=config.type==='lookout';
  const labels={diameter:lookout?(config.profile==='core'?'Свод':'Ø студии'):config.type==='alpine'?'Ширина':'Диаметр',height:lookout?'Этаж':config.type==='alpine'?'Высота':'Оболочка',
   length:({bay:'Глубина',bridge:'Комната',alpine:'Длина'})[config.type]??'Длина крыла'};
  const root=$('#labSize');
  const group=config.type+config.profile;if(root.dataset.type!==group){root.replaceChildren();root.dataset.type=group}
  for(const [key,[min,max,step]] of Object.entries(timberLimits(config.type))){
   if(lookout&&config.profile==='core'&&key==='diameter')continue;
   let wrap=$('#lab-'+key);
   if(!wrap){
    wrap=document.createElement('div');wrap.className='slider';wrap.id='lab-'+key;
    wrap.innerHTML='<label for="r-lab-'+key+'">'+labels[key]+'</label><input id="r-lab-'+key+'" type="range"><span class="val"><input id="n-lab-'+key+'" aria-label="'+labels[key]+', точное значение, м" type="number" required><em>м</em></span>';
    root.append(wrap);
   }
   const [range,number]=wrap.querySelectorAll('input');
   for(const input of [range,number])Object.assign(input,{min,max,step});
   function preview(value){
    const val=Number(value.toFixed(3));
    number.value=range.value=val;
    range.style.setProperty('--fill',100*(val-min)/(max-min)+'%');
    range.setAttribute('aria-valuetext',metres(val));
   }
   preview(config[key]);
   range.oninput=()=>preview(range.valueAsNumber);
   range.onpointercancel=()=>preview(config[key]);
   for(const input of [range,number]){
    input.onkeydown=e=>{if(e.key==='Escape')preview(config[key])};
    input.onchange=()=>{
     if(!input.checkValidity()){input.reportValidity();preview(config[key]);return}
     if(input.valueAsNumber!==Number(config[key].toFixed(3)))change({...config,[key]:input.valueAsNumber});
    };
   }
  }
 }
 function metrics(){
  const {levels:l,stock,config:c}=model,{type}=c;
  const lookout=type==='lookout',wing=type==='wing'||type==='garden';
  const diff=c.height-reference;
  const compare=Math.abs(diff)<.00001?'Высота как у исходного купола с поясом · '+metres(reference):
   'Исходная оболочка с поясом '+metres(reference)+' · '+(diff>0?'+':'−')+metres(Math.abs(diff));
  $('#labCompare').textContent=({
   lookout:l.closedRoof?
    (l.balcony?'Кольцевой обход жилого этажа.':'Деревянный балкон перед гостиной.')+' Лестница ведёт в купол HD6.':
    'План 9 × 7,8 м со срезанными углами. Высота этажа задаёт оба подъёма.',
   garden:'Отдельная стеклянная граница между комнатой и садом. Створки '+(l.closed?'закрыты.':'открыты.'),
   bay:'HD6 · срез в '+metres(l.cut)+' от центра. Ширина эркера '+metres(l.insertWidth)+'.',
   bridge:'Два HD5 · комната шириной '+metres(l.insertWidth)+' с выходом на террасу.',
   alpine:'От конька к основанию · '+metres(c.height)+'. Профиль меняет пространство у боковой стены.',
   wings:'Два прямых объёма и купол на общем основании.',
   court:'Перед обоими крыльями проходит общая терраса. Створки открываются во вкладке «Интерьер».'
  })[type]??compare;
  $('#labMetrics').textContent=lookout?'Участок и крыша':'Размеры и проходы';
  const lines=lookout?[
   ['Пятно дома',area(l.plan)],[l.closedRoof?'Гараж с мастерской':'Гараж с мастерской и котельной',area(l.garageArea)],['Лестница',area(l.stairArea)],['Входная площадка',area(l.approachArea)],
   ...(l.closedRoof?[['Проём в купол',area((l.upperShaft.x1-l.upperShaft.x0)*(l.upperShaft.front-l.upperShaft.back))]]:[]),
   ['Наружные опоры',area(l.postsArea)],['Свободно под домом',area(l.garden)+' · '+fmt(l.garden/l.plan*100,1)+'%'],
   ['Из них под заезд',area(l.driveArea)],['Свободно вне заезда',area(l.gardenOffDrive)],
   ['Жилой этаж','+'+metres(l.floor)],['Остекление фасада',fmt(l.glazingFraction*100,1)+'%'],
   ['Кровля','+'+metres(l.roof)],...(l.closedRoof?[['Купол HD6',fmt(l.domeWidth)+' × '+metres(l.domeLength)]]:[]),['Пятно студии',area(l.domeArea)],[l.closedRoof?'Терраса жилого этажа':'Открытая терраса',area(l.deckArea)],['Между ограждениями',area(l.terrace)],
   ...(l.furnitureArea?[[l.closedRoof?'Скамья':'Мебель и кашпо',area(l.furnitureArea)]]:[]),['Остаток для движения',area(l.freeArea)]
  ]:[['Земля','0 м'],[l.equator?'Верх опорного кольца':'Верх опор',metres(l.supportTop)],['Пол',metres(l.floor)],['Порог',metres(l.threshold)],
    ...(l.equator?[['Экватор',metres(l.equator)],['Низ оболочки',metres(l.shellBottom)]]:[]),
    ['Верх оболочки',metres(l.shellTop??model.shell[1][1])],
    ...(l.insertArea?[[l.insertArea>12?'Площадь крыльев':'Прямая вставка',area(l.insertArea)],...(l.cut?[['Срез от оси',metres(l.cut)]]:[])]:[]),
    ...(l.standingWidth?[['Ширина на высоте 2 м',metres(l.standingWidth)],['Пристенок',metres(l.knee)]]:[]),
    ...(type==='garden'?[['Пол прямого крыла',area(l.wingArea)]]:[]),
    ...(l.stairCount?[['Подъёмы',l.stairCount+' × '+mm(1000*l.rise)],['Проступь',mm(1000*l.run)],['Ширина марша',metres(l.clearWidth)]]:[]),
    ...(l.courtWidth?[['Ширина двора',metres(l.courtWidth)],['Свободный центр',fmt(l.clearWidth)+' × '+metres(l.clearLength)],
     ['Глубина террасы',metres(l.sunDeck.front-l.sunDeck.back)],['Выход на террасу',l.sunDeck.opened?metres(l.sunDeck.clear):'Закрыт']]:[]),
    ...(l.terraceArea?[['Настил',area(l.terraceArea)]]:[]),
    ...l.openings.map(o=>[o.name,fmt(o.width,3)+' × '+metres(o.height)])];
  $('#labLevels').innerHTML=rows(lines);
  const help=$('#labHelp');
  help.textContent=l.closedRoof?
   'До гостиной — '+l.lowerSteps+' подъёмов, проступь '+mm(l.run*1000)+'. В купол — крутая чердачная лестница, '+l.upperSteps+' × '+mm(l.upperRise*1000)+', проступь '+mm(l.upperRun*1000)+'. Требует проверки архитектором. Выхода на крышу нет.':
   lookout?
   'Два подъёма по '+l.stairCount/2+' × '+mm(l.rise*1000)+'. Проступь '+mm(l.run*1000)+', проход '+metres(l.clearWidth)+(l.closedRoof?'. Открытого выхода на крышу нет.':'. Из площади крыши вычтены студия и шахта.'):
   type==='saucer'&&c.profile==='crown'?'От окон к вершине · 15 узлов, затем 5 и 1. Низ повторяет профиль TRIA. Подъём идёт вдоль борта.':
   type==='saucer'?'Две зеркальные половины TRIA. Высота оболочки измеряется от нижней вершины до верхней.':
   type==='alpine'?'Ширина между внутренними гранями стропил на основном скате. Боковой вынос расширяет её локально.':
   'Для проходов указаны проверяемые прямоугольники. Площадь от 2 м учитывает каркас до расстановки мебели.';
  studyJob?.terminate();
  if(!lookout){
   const worker=studyJob=new Worker(new URL('./timber-worker.js',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{
    if(worker!==studyJob)return;
    worker.terminate();
    if(!data)return;
    const {standing,extension,joint}=data;
    const items=[[type==='garden'?'Сад от 2 м':wing?'Под сводом от 2 м':'Площадь от 2 м ≈',area(standing)]];
    if(type==='wing'){
     items.push(['Из крыла для комнаты 20 м²',area(extension)],['Ширина при высоте 2,1 м',metres(joint.clearWidth)],['Высота на ширине 2,4 м',metres(joint.clearHeight)]);
     help.textContent='Конёк примыкает к верхнему остеклению. Вода уходит к карнизам и по граням. На стыке показан фартук.';
    }
    if(type==='garden')help.textContent='Сад посчитан отдельно от жилого крыла. Проход '+(l.closed?'перекрыт двумя створками.':'между створками свободен.');
    $('#labLevels').insertAdjacentHTML('beforeend',rows(items));
   };
   worker.onerror=()=>{
    worker.terminate();
    if(worker===studyJob)help.textContent='Расчёт сечения недоступен.';
   };
   worker.postMessage(model);
  }
  const section=$('#labStock');
  const planLabel=(lookout?'<h2>Планировка</h2><dl>'+rows([[c.study?'Спальня и кабинет':'Спальни',fmt(l.rooms.bedroom1)+' и '+area(l.rooms.bedroom2)],['Санузел',area(l.rooms.bath)],['Мастерская',area(l.rooms.workshop)],...(l.rooms.boiler?[['Котельная',area(l.rooms.boiler)]]:[]),['Ворота',fmt(l.garageWidth)+' × '+metres(l.garageHeight)]])+'</dl>':'');
  if(!stock.count){
   section.innerHTML=planLabel+'<small>Металлической листовой обшивки нет. Стекло и древесина в проверку полос не входят.</small>';
  }else{
   section.innerHTML=planLabel+'<h2>Металл · '+stock.count+' дет.</h2><small>Сколько деталей шире полосы после поворота</small>'+
    '<table><thead><tr><th>Полоса</th><th>Контур</th><th>С полями</th></tr></thead><tbody>'+
    stock.scenarios.map(s=>'<tr><td>'+s.width+' мм</td><td>'+s.over+'</td><td>'+(stock.unknown===stock.count?'—':s.overFolded)+'</td></tr>').join('')+
    '</tbody></table><small>Поля 20 мм с отступом 30 мм оценены для '+(stock.count-stock.unknown)+' из '+stock.count+' деталей. Без оценки — '+stock.unknown+'. Это сравнение форматов, заводской предел неизвестен.</small>';
  }
  if(!lookout&&stock.count&&(c.split||stock.scenarios[0].over||stock.scenarios[0].overFolded)){
   const split=document.createElement('button');
   split.id='labSplit';
   split.textContent=c.split?'Вернуть целые листы':'Разделить под 1 200 мм';
   selected(split,c.split);
   split.onclick=()=>{
    change({...config,split:!config.split});
    $('#labSplit')?.focus({preventScroll:true});
   };
   const note=document.createElement('small');
   note.textContent=c.split?'Разбито кассет — '+model.divided.length+'. Под каждым новым швом показана рейка 45 × 75 мм.':'Добавляет швы и рейки только в крупные выпуклые грани.';
   section.append(split,note);
  }
  if(model.steelProfiles.count){
   const {count,maxWidth,scenarios}=model.steelProfiles;
   const note=document.createElement('small');
   note.textContent='Стальные профили лестницы ('+count+'). Максимальная ширина контура '+mm(maxWidth)+'. Шире полос 1 200 / 1 250 / 1 300 мм — '+scenarios.map(s=>s.over).join(' / ')+'. Загибы листа к профилям не применяются.';
   section.append(note);
  }
  const dims=[model.dim.w,model.dim.l,model.bounds[1][1]];
  $('#sizeHud').querySelectorAll('dd').forEach((el,i)=>el.textContent=metres(dims[i]));
  $('#sizeHud').lastElementChild.querySelector('dt').textContent='От земли';
  $('#sizeHud').setAttribute('aria-label','Габариты с опорами и лестницей');
 }
 function render(next){
  stage.exitInterior();
  // Keep old house links usable while restricting the public pavilion's programme.
  if(next.type==='saucer'&&!Object.hasOwn(pavilionNames,next.interior))next={...next,interior:'music'};
  const built=buildTimberFrame(next);
  const changed=next.type!==model?.config.type;
  if(changed||stage.angle.startsWith('zone-'))stage.angle=active===tabs[3]?'volume':'overview';
  stage.show(built);
  model=built;config=built.config;
  $('#roomBook').href='./assets/rooms/'+config.type+(config.balcony==='original'?'-original':'')+'.pdf';
  saved.set(config.type,config);catalogue.label();
  document.title=timberForms[config.type].name+' · GeoSatva';
  const balconyLabel=balconyButtons.find(button=>button.dataset.balcony===config.balcony)?.textContent;
  $('#shapeSummary').textContent=balconyLabel??timberForms[config.type].profiles?.[profilesFor(config.type).indexOf(config.profile)]??metres(config.length);
  $('#stockSummary').textContent=built.stock.count?built.stock.count+' дет.':'';

  if(changed){
   const menu=$('#labCamera');
   menu.replaceChildren();
   for(const [key,label] of Object.entries(views)){
    if(config.type!=='lookout'&&['garden','terrace','studio','lounge','stairs','yard','living','flight'].includes(key))continue;
    if(config.type!=='saucer'&&['ascent','seat'].includes(key))continue;
    if(['street','services','scale','profile'].includes(key)&&!['lookout','saucer'].includes(config.type))continue;
    if(['join','drain'].includes(key)&&!['wing','garden'].includes(config.type))continue;
    if(key==='plan'&&!['court','wings','alpine','bridge','bay'].includes(config.type))continue;
    menu.add(new Option(label,key));
   }
   $('#scrollPanel').scrollTop=0;
  }

  camera.querySelector('[value=wardrobe]')?.remove();

  picker.update(config.type,model);camera.value=stage.angle;
  $('#glassField').hidden=config.type!=='lookout';
  glass.value=config.glass??'balanced';
  spaceFields(groups[3],model,$('#undo'),change,angle);
  refreshViews();
  resetChecks(JSON.stringify(config),sketchFacts(model));
  $('#labChecks').hidden=config.type==='saucer';
  const captions=timberForms[config.type].profiles;
  for(const [i,button] of meshButtons.entries()){
   button.hidden=!captions?.[i];
   button.textContent=captions?.[i]??'';
   button.dataset.mesh=profilesFor(config.type)[i]??'unused'+i;
   selected(button,!button.hidden&&button.dataset.mesh===config.profile);
  }
  $('#labProfile').hidden=profilesFor(config.type).length<2;
  balconyField.hidden=!config.balcony;
  for(const button of balconyButtons)selected(button,button.dataset.balcony===config.balcony);
  sliders();metrics();partMenu();
  address();
  ready();
 }
 function change(next,remember=true){
  const previous=config;
  try{
   render(next);
   if(remember){undo.push(previous);if(undo.length>40)undo.shift()}
  }catch(error){
   console.error(error);picker.update(config.type,model);glass.value=config.glass;sliders();
   $('#calculation').classList.add('notice');
   $('#calculation').hidden=false;
   $('#calculation').textContent='Размер не собрался. Сохранена предыдущая форма.';
  }
  $('#undo').disabled=!undo.length;
  if($('#group-space [data-undo]'))$('#group-space [data-undo]').disabled=!undo.length;
  return config!==previous;
 }
 for(const button of meshButtons)button.onclick=()=>{
  if(button.dataset.mesh!==config.profile)change({...config,profile:button.dataset.mesh});
 };
 for(const button of balconyButtons)button.onclick=()=>{
  if(button.dataset.balcony!==config.balcony)change({...config,balcony:button.dataset.balcony});
 };
 $('#undo').onclick=()=>{if(undo.length)change(undo.pop(),false)};
 $('#undo').disabled=true;
 render(config);
 switchTab(active);
}
