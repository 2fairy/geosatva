import {structuralDiagram} from './structural-diagram.js';
import {structuralSettings,structuralRanges} from './structural-settings.js';
import {structuralModel} from './structural-model.js';
export function initStructural({host,getConfig,commit,applyDepth,tr}){
 const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=new URL('./structural.css',import.meta.url);document.head.append(sheet);
 const t=(ru,en)=>tr(ru,en),n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
 const $=q=>host.querySelector(q),fields=[
  ['dead','Покрытие, кПа','Roof dead load, kPa',.1],['snow','Снег, кПа','Snow, kPa',.1],['wind','Ветер, кПа','Wind, kPa',.1],
  ['E','Модуль E, МПа','Elastic modulus E, MPa',100],['G','Модуль G, МПа','Shear modulus G, MPa',10],['E05','E для устойчивости, МПа','Buckling modulus E, MPa',100],
  ['fm','Изгиб, МПа','Bending resistance, MPa',.1],['fc','Сжатие, МПа','Compression resistance, MPa',.1],['ft','Растяжение, МПа','Tension resistance, MPa',.1],['fv','Сдвиг, МПа','Shear resistance, MPa',.1],
  ['density','Плотность, кг/м³','Density, kg/m³',10],['limit','Предел прогиба L/','Deflection limit L/',10]];
 for(const [key,ru,en,step] of fields){
  const label=document.createElement('label');label.className='inline-field';
  const text=document.createElement('span'),input=document.createElement('input');text.dataset.label=key;
  Object.assign(input,{type:'number',min:structuralRanges[key][0],max:structuralRanges[key][1],step:'any',value:structuralSettings(getConfig().engineering)[key]});input.dataset.field=key;
  input.onchange=()=>{if(!input.checkValidity()||!Number.isFinite(input.valueAsNumber)){input.reportValidity();return}
   commit(()=>{getConfig().engineering={...structuralSettings(getConfig().engineering),[key]:input.valueAsNumber}})};
  label.append(text,input);$('.structural-inputs').append(label);
 }
 const diagram=structuralDiagram(host,tr);
 let points;
 let worker=null,timer=null,timeout=null,lastModel=null,lastKey='',latest=null,version=0;
 // Bind a PDF request to this calculation. A different frame must never
 // supply its results to an export of the previous geometry.
 let pending,settle;
 function stop(){
  settle?.(null);pending=settle=null;
  diagram(null);points=null;clearTimeout(timer);clearTimeout(timeout);worker?.terminate();worker=null;version++;
 }
 function snapshot(){
  return latest?{result:structuredClone(latest),settings:structuralSettings(getConfig().engineering)}:null;
 }
 function report(){
  return pending?pending.then(value=>value&&structuredClone(value)):snapshot();
 }
 function labels(){
  const settings=structuralSettings(getConfig().engineering);$('[data-auto]').checked=settings.auto;
  $('[data-title]').textContent=t('Физика каркаса','Frame mechanics');
  $('[data-auto-label]').textContent=t('Автоподбор бруса оболочки','Automatic shell timber sizing');
  $('[data-input-title]').textContent=t('Расчётный сценарий','Design scenario');
  $('[data-input-note]').textContent=t('Эскизные значения, не район строительства. Нагрузки уже расчётные; это не нормативные сочетания. По умолчанию: справочная C24, сопротивления × 0,6 / 1,3.','Concept values, not site data. Loads are design envelopes, not code combinations. Defaults: C24 reference resistances × 0.6 / 1.3.');
  $('[data-limit-title]').textContent=t('Что входит в расчёт','Analysis scope');
  $('[data-limits]').textContent=t('Линейная пространственная рама: жёсткие узлы, закреплённые перемещения нижних узлов. Проверка напряжений, прогиба и Эйлера для отдельных реек. Податливость крепежа, общая потеря устойчивости, ползучесть, проёмы, козырёк и фундамент требуют отдельного расчёта.','Linear 3D frame: rigid joints, bottom node translations restrained. Stress, deflection and individual member Euler checks. Joint flexibility, global buckling, creep, openings, canopy and foundation require separate analysis.');
  fields.forEach(([key,ru,en])=>{$(`[data-label="${key}"]`).textContent=t(ru,en);const input=$(`[data-field="${key}"]`);if(document.activeElement!==input)input.value=Number(settings[key].toPrecision(6))});
 }
 const reasons={
  'trimmed-section':['Торцевая подрезка уменьшает сечение. Нужна отдельная модель участка.','End trimming reduces the section. A local section model is needed.'],
  'open-shell':['Замкните оболочку.','Close the shell.'],'geometry':['Исправьте пересечения, тела и контакты реек.','Resolve member bodies, clashes and contacts.'],
  'built-up':['Составные арки требуют модели соединений.','Built-up arches need a connection model.'],'posts':['Стойки требуют привязки опор к расчётным узлам.','Posts need explicit structural connections.'],
  'load-path':['Не найден путь нагрузки от части панелей.','Some panel load paths are unresolved.'],'disconnected':['Часть каркаса не связана с основанием.','Part of the frame is detached from supports.'],
  'no-support':['Опоры не найдены.','No supports found.'],'section':['Сечение после скоса исчерпано.','No section remains after beveling.'],
  'degenerate':['Есть вырожденные рёбра.','Degenerate members.'],'no-members':['Нет реек для расчёта.','No members to analyse.'],
  'timeout':['Расчёт превысил лимит времени.','Analysis time limit reached.']};
 function show(result){
  latest=result;labels();const r=result.current,next=result.recommended;$('[data-apply]').hidden=true;
  $('[data-status]').textContent=r.ok?t('Сценарий','Scenario'):t('Не определено','Unresolved');
  $('[data-result]').textContent=!r.ok?(r.issues??[]).map(k=>reasons[k]?t(...reasons[k]):t('Расчётная схема не решена. Проверьте связи и опоры.','The structural model could not be solved. Check connections and supports.')).join(' '):
   next?t('Подбор оболочки: ','Shell sizing: ')+n(getConfig().stock.width,0)+' × '+n(next.depth,0)+t(' мм',' mm'):
    t('Сечение не подобрано. Нужны более широкие рейки, меньшие пролёты или связи.','No section found. Increase width, shorten spans or add bracing.');
  const extra=result.extras;
  $('[data-scope]').textContent=t('Исходная оболочка с жёсткими узлами. Несущая способность дома не подтверждена.','Uncut shell with rigid joints. Building capacity is unverified.')+(extra?t(' Вход и козырёк исключены. Автоприменение отключено.',' Opening/canopy excluded; automatic application disabled.'):'');
  $('[data-metrics]').replaceChildren();
  diagram(r,points);
  if(r.ok){
   const labels=[['Узлы / рейки / опоры','Nodes / members / supports',[points.length,r.loadsSummary[0].members.length,r.loadsSummary[0].reactions.length].join(' / ')],['Текущее сечение','Current section',n(r.width,0)+' × '+n(r.depth,0)+' мм'],['Индекс проверки · порог 1','Screening index · limit 1',n(r.utilisation,2)],['Перемещение каркаса','Frame displacement',n(r.maxDisplacement*1000)+' мм'],['Отрыв на опоре','Support uplift',n(r.maxUplift/1000,2)+' кН'],['Момент в рейках, до','Member moment, up to',n(r.maxMoment/1000,2)+' кН·м']];
   for(const [ru,en,value] of labels){const row=document.createElement('div');row.className='row';const a=document.createElement('span'),b=document.createElement('span');a.textContent=t(ru,en);b.textContent=value;row.append(a,b);$('[data-metrics]').append(row)}
   if(result.pinned?.mechanisms){const warning=document.createElement('small');warning.className='notice';warning.textContent=t('Шарнирная схема подвижна. Механизмов — '+result.pinned.mechanisms+'. Нужны связи или подтверждённая жёсткость соединений.','With pinned joints the frame has mechanisms. Bracing or verified joint stiffness is needed.');$('[data-metrics]').append(warning)}
   const kinds={stress:['напряжения','stress'],shear:['сдвиг/кручение','shear/torsion'],euler:['устойчивость рейки','member buckling'],deflection:['прогиб рейки','member deflection'],drift:['перемещение каркаса','frame displacement']};
   if(r.worst){const line=document.createElement('small');line.textContent=t('Ограничивает: ','Governing check: ')+t(...(kinds[r.worst.kind]??['расчёт','analysis']))+(r.worst.index!=null?' · № '+(r.worst.index+1):'');$('[data-metrics]').append(line)}
   if(next&&next.depth>getConfig().stock.depth+.1&&!extra){$('[data-apply]').hidden=false;$('[data-apply]').textContent=t('Применить ','Apply ')+n(next.depth,0)+t(' мм',' mm')}
  }
 }
 $('[data-auto]').onchange=()=>commit(()=>{getConfig().engineering={...structuralSettings(getConfig().engineering),auto:$('[data-auto]').checked}});
 $('[data-apply]').onclick=()=>{const depth=latest?.recommended?.depth;if(depth)applyDepth(depth)};
 function update(model){
  labels();if(!model)return;
  const config=getConfig(),key=JSON.stringify([config.engineering,config.stock,config.accessories]);
  if(model===lastModel&&key===lastKey){if(latest)show(latest);return}
  stop();lastModel=model;lastKey=key;latest=null;const token=version;
  pending=new Promise(resolve=>{settle=resolve});
  $('[data-result]').textContent=t('Считаем нагрузки и подбираем сечение…','Calculating loads and sizing members…');$('[data-status]').textContent=t('Расчёт','Calculating');$('[data-apply]').hidden=true;$('[data-metrics]').replaceChildren();
  $('[data-scope]').textContent=t('Предварительный расчёт оболочки с жёсткими узлами.','Preliminary rigid-jointed shell analysis.');
  timer=setTimeout(()=>{
   const settings=structuralSettings(config.engineering);
   let snapshot;
   const finish=result=>{
    if(token!==version||!settle)return;clearTimeout(timeout);worker?.terminate();worker=null;
    if(snapshot)result.extras=snapshot.extras;
    settle({result,settings});pending=settle=null;
    show(result);
    if(settings.auto&&snapshot&&!snapshot.extras&&result.recommended?.depth>config.stock.depth+.1){
     const depth=result.recommended.depth;queueMicrotask(()=>{if(token===version)applyDepth(depth)});
    }
   };
   // A report may already be waiting before the worker and its timeout exist.
   try{snapshot=structuralModel(model,config)}
   catch{return finish({current:{ok:false,issues:['solver-error']},recommended:null})}
   points=snapshot.nodes;
   if(snapshot.issues.length)return finish({current:{ok:false,issues:snapshot.issues},recommended:null});
   try{
    worker=new Worker(new URL('./structural-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>finish(data);worker.onerror=worker.onmessageerror=()=>finish({current:{ok:false,issues:['solver-error']},recommended:null});
    timeout=setTimeout(()=>finish({current:{ok:false,issues:['timeout']},recommended:null}),30000);
    worker.postMessage({model:snapshot,settings,config:structuredClone(config)});
   }catch{finish({current:{ok:false,issues:['solver-error']},recommended:null})}
  },450);
 }
 window.addEventListener('pagehide',stop,{once:true});labels();
 return {update,stop,localize:()=>latest?show(latest):labels(),invalidate(){stop();lastModel=null;latest=null;$('[data-apply]').hidden=true;$('[data-result]').textContent=t('Ожидаем новую геометрию…','Waiting for updated geometry…');$('[data-metrics]').replaceChildren();},result:()=>latest,snapshot,report};
}
