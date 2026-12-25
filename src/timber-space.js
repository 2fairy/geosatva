import {thermalPanel,moduleFields} from './room-scenarios.js';
import {spaceSection,spaceSelect,zoneChoices} from './space-purpose-ui.js';
import {spaceModes,roomToolbar} from './space-toolbar.js';
import {interiorStyles} from './space-settings.js';
import {purposes} from './space-use.js';
import {roomNames} from './timber-room.js';
import {pavilionNames} from './timber-pavilion.js';
import {tr} from './locale.js';
import {icon} from './ui-icons.js';

const name=k=>k==='family'?'Дом':k==='empty'?'Без мебели':roomNames[k]??k;
export function spaceFields(root,model,undo,change,angle){
 const c=model.config,r=model.levels.room,mix=[c.extra,c.extra2].filter(Boolean);
 const pick=spaceSelect(tr,c);
 const select=(title,key,options,id)=>pick(title,key,options).replace('<select ','<select id="'+id+'" ');
 const opened=key=>!!root.querySelector('[data-section="'+key+'"][open]');
 const mixing=!!root.querySelector('.space-mix[open]');
 const pavilion=c.type==='saucer';
 const choices=pavilion?Object.keys(pavilionNames):['family',...Object.keys(purposes).filter(k=>roomNames[k]&&k!=='empty'),'rest','empty'];
 const empty=c.interior==='empty';
 const layout=select('Мебель','pack',[[true,'С комплектом'],[false,'Только зоны']],'labPack');
 const include=(title,key)=>select(title,key,[[true,'Да'],[false,'Нет']],'lab-'+key);
 const fittings=c.type==='lookout'?'':(model.levels.fixedBed?'<p>Кровать уже есть в спальне.</p>':include('Кровать','bed'))+include('Кухонный модуль','kitchen');
 const zones=[c.interior,...mix],desk=zones.includes('work'),sofa=zones.includes('rest');
 const size=(title,key,values)=>pick(title,key,values.map(v=>[v,v+' см']));
 const details=moduleFields(pick,c.storage&&c.pack,sofa,tr)+
  (desk?size('Ширина стола','deskCm',[120,146,180]):'')+
  (c.pack&&c.bed&&!model.levels.fixedBed&&c.type!=='lookout'?size('Матрас','bedCm',[120,140,160,180]):'');
 const summary=pavilion?(empty?'Общественный павильон без мебели.':[pavilionNames[c.interior],...r.added].join(', ')+'.'):
  empty?'Встроенное оснащение сохранено.':r?.missing?'Для этой зоны не хватает места. Измените размер или назначение.':
  (model.levels.closedRoof?'Под куполом · ':'')+[roomNames[c.interior],...(model.levels.fixedBed?['спальня']:[]),...r.added].join(', ')+'.'+
  (r.missingItems.length?' Не поместились — '+r.missingItems.join(', ')+'.':'');
 root.innerHTML=select('Назначение','interior',choices.map(k=>[k,pavilion?pavilionNames[k]:name(k)]),'labRoom')+
  (empty?'':select('Стиль','style',Object.entries(interiorStyles).map(([k,v])=>[k,tr(...v)]),'labStyle'))+
  (c.interior==='garden'?'':pick('Обшивка стен','lining',[['auto','По проекту'],['wood','Ясень'],['fabric','Ткань'],['paint','Светлая эмаль']]))+
  (c.type==='lookout'?select('Жилой этаж','study',[[false,'Две спальни'],[true,'Спальня и кабинет']],'labStudy'):'')+
  (c.type==='court'?select('Створки на террасу','sliders',[['auto','По сезону'],['open','Открыты'],['closed','Закрыты']],'labSliders'):'')+
  ([c.interior,...mix].includes('family')?select('За столом','places',[[2,'Двое'],[4,'Четверо']],'labPlaces'):'')+
  (empty||pavilion?'':zoneChoices(tr,{purpose:c.interior,mix},false,mixing))+
  '<div class="space-seed">'+(empty||pavilion?'':'<button type="button" class="space-action primary" data-generate>'+icon('shuffle')+'Новый вариант</button>')+
  '<button type="button" data-undo aria-label="Отменить" '+(undo.disabled?'disabled':'')+'>'+icon('undo')+'</button></div>'+
  '<p id="roomNote" role="status">'+summary+'</p>'+
  spaceSection('layout','plan','Планировка',empty?'':pavilion?r.seats+' мест':'Вариант '+(c.variant+1),opened('layout'))+
  (empty||pavilion?'':layout)+(r?.zones??[]).map(q=>'<div><span>'+name(q.key??'Шкаф')+'</span><b>'+q.w.toFixed(2)+' × '+q.d.toFixed(2)+' м</b></div>').join('')+
  '<p>Габариты зон учитывают место для пользования мебелью.</p></details>'+
  (!empty&&!pavilion&&(c.pack||details)?spaceSection('furniture','chair','Мебель и техника',r?.wardrobe?'Шкаф':'',opened('furniture'))+
  (c.pack?fittings+include('Встроенный шкаф','storage'):'')+details+
  (r?.wardrobe?
  pick('Шкаф','wardrobe',[[0,'Закрыт'],[1,'Открыть слева'],[-1,'Открыть справа']],0).replace('<select ','<select id="labWardrobe" ')+
  '<p>Ширина '+Math.round(r.wardrobe.width*100)+' см. Перед створками 80 см.</p>':'')+'</details>':'')+
  thermalPanel(c,pick,(key,...args)=>spaceSection(key,...args,opened(key)),tr);
 function update(next,key,focus){
  if(change(next))angle(key==='study'?'living':'volume');
  if(focus)root.querySelector(focus)?.focus({preventScroll:true});
 }
 root.onchange=e=>{
  const {name:key,value,id}=e.target;
  if(key==='wardrobe'){angle('wardrobe',Number(value));return}
  const v=typeof c[key]==='number'?Number(value):['study','pack','bed','kitchen','storage'].includes(key)?value==='true':value;
  const next={...c,[key]:v};
  if(key==='interior'){
   const [extra,extra2]=mix.filter(k=>k!==v);Object.assign(next,{extra,extra2});
  }
  update(next,key,id?'#'+id:'[name='+key+']');
 };
 root.onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-undo')){undo.click();return}
  if(button.hasAttribute('data-generate')){update({...c,variant:c.variant+1},'variant','[data-generate]');return}
  const key=button.dataset.mix;
  if(!key)return;
  const [extra,extra2]=mix.includes(key)?mix.filter(v=>v!==key):[...mix,key];
  update({...c,extra,extra2},'mix','[data-mix="'+key+'"]');
 };
}

export function timberViews(view,stage,angle,visit,panel){
 const toolbar=roomToolbar(view,tr,()=>{});
 function refresh(){
  view.hidden=!stage.interior||!!stage.walk;
  if(view.hidden){toolbar.reset();return}
  const {levels:l,config:c}=stage.model;
  const modes=[['volume','3D'],['room','Зоны'],...(l.closedRoof?[['living','Жилой этаж']]:[]),['section','Разрез']];
  const mode=modes.some(([id])=>id===stage.angle)?stage.angle:'volume';
  view.innerHTML=spaceModes(tr,modes,mode,true)+'<div class="space-orbit"></div><div class="space-view-tools"></div>';
  const cameras={volume:'Обзор',room:'Сверху'};
  if(c.type==='lookout')Object.assign(cameras,{living:'Гостиная',terrace:'Терраса',studio:'Студия',flight:'Лестница'});
  if(c.type==='saucer'&&l.room)cameras.seat='С места посетителя';
  if(['garden','wing'].includes(c.type))cameras.join='Переход';
  l.room?.zones?.forEach(({key},i)=>{
   if(key)cameras['zone-'+i]=({family:'Стол',rest:l.closedRoof?'Отдых под куполом':'Гостиная','кровать':'Сон','кухонный модуль':'Кухня'})[key]??name(key);
  });
  if(l.fixedBed)cameras.sleep='Сон';
  if(l.room?.wardrobe)cameras.wardrobe='Шкаф';
  const actions=stage.angle==='wardrobe'&&stage.cabinet?'<button data-door>'+ (stage.cabinet.userData.amount?'Закрыть шкаф':'Открыть шкаф')+'</button>':'';
  toolbar.populate(view.querySelector('.space-view-tools'),cameras,stage.angle in cameras?stage.angle:'volume',actions,'');
 }
 view.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-sidebar'))panel(true);
  else if(b.hasAttribute('data-visit'))visit();
  else if(b.hasAttribute('data-door'))angle('wardrobe',stage.cabinet.userData.amount?0:1);
  else if(b.dataset.camera||b.dataset.mode)angle(b.dataset.camera??b.dataset.mode);
 };
 view.onchange=e=>{if(e.target.matches('[data-view-choice],[data-camera-choice]'))angle(e.target.value)};
 return refresh;
}
