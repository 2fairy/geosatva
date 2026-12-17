import {liningChoice} from './space-finishes.js';
import {moisturePanel,updateMoisture} from './space-humidity.js';
import {retryAsset} from './asset-retry.js';
import {syncOutlet,wantsOutlet} from './space-outlet.js';
import {roomScreens} from './room-screens.js';
import {icon} from './ui-icons.js';
import {projectPending,interiorSettings,placementProblem} from './project-catalogue.js';
import {roomToolbar} from './space-toolbar.js';
import {spaceSelect,spaceSection,purposePanel,useSummary,canopyCSV,tentPrice} from './space-purpose-ui.js';
import {islandPlanting,plantings,switchCover,withFinishes} from './space-use.js';
import {programmeViews} from './space-program-views.js';
import {serviceAccess} from './space-garden.js';
import {activityDiagram} from './space-activity-diagram.js';
import {roomAction} from './space-actions.js';
import {layoutQueue,viewTasks,shapeSearch,afterPaint} from './editor-flow.js';
import {heatCassettePlan,underfloorPlan,underfloorBase} from './space-underfloor.js';
import {bottomFridge} from './space-counter-run.js';
import {assemblyPanel,assemblyCSV,deckMeasure} from './space-kit.js';
import {BASE,basePitch,podiumStock} from './space-podium-layout.js';
import {spaceSettings,spaceEntry,climate,layoutKey,changeStyle,interiorStyles} from './space-settings.js';
import {area} from './space-contours.js';
import {measures} from './space-measures.js';
import {diagram} from './space-diagram.js';

import {drainagePanel,drainageSketch} from './space-wastewater.js';
import {drainageRoute} from './space-drainage.js';
import {householdChoices,householdPanel} from './space-household-ui.js';

const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]%1000000+1;
let runtime,loading,shelter;
export async function prepareShelter(){
 return shelter??=(await retryAsset(()=>import('./space-pavilion.js'))).pavilion;
}
export function prepareInterior(){
 return loading??=Promise.all([retryAsset(()=>import('./space-view.js')),retryAsset(()=>import('./space-site.js')),retryAsset(()=>import('./space-kasane.js')),
   retryAsset(()=>import('./hd6-surfaces.js')).then(module=>module.prepareTile()),prepareShelter()])
  .then(([view,site,plants])=>runtime={attachSpaceView:view.attachSpaceView,spaceHome:site.spaceHome,
   gardenSeeds:plants.gardenSeeds,withPlants:plants.withGardenPlants})
  .catch(e=>{loading=null;throw e});
}

// The folding table is part of the featured layout. Start with it in use
// from both the catalogue and its direct link, and keep it retractable.
function projectView(camera,number){
 return {camera,table:number===15&&camera==='living'};
}
export function initSpace({tr:t,read,save,reshape,manualGlass,visit,initialCamera,initialProject,motion,notify=()=>{},onBusy=()=>{}}){
 const panel=document.querySelector('#group-space'),view=document.querySelector('#spaceView');
 const tasks=viewTasks(notify),jobs=layoutQueue(),search=shapeSearch(syncSearch);
 let busy=false,failed=false,shared,away=false,active=false,mode='volume',plan,opt,entry,preview,through='bed',state=projectView(initialCamera,initialProject);
 if(initialProject)panel.innerHTML=projectPending(initialProject,t);
 const toolbar=roomToolbar(view,t,()=>preview?.measure());
 // One recently used assembly can survive a quick look at the frame.
 // A parked room has no site attachment, drawing loop or active controls.
 let expiry,restoreUndo=false;
 function retirePreview(){
  clearTimeout(expiry);preview?.dispose();preview=null;
 }
 const rates=new Set(['ribRate','skinRate','doorRate']);
 let metre;
 const fmt=n=>n.toFixed(2).replace('.',t(',','.'));
 const sq=n=>fmt(n)+t(' м²',' m²');
 const size=([l,r,a,b])=>[r-l,b-a].map(fmt).join(' × ');
 function cameras(){
  const c=plan.best,{titles}=programmeViews(plan,t);
  if(c.activity)return {orbit:t('Обзор','Overview'),...titles};
  return {orbit:t('Обзор','Overview'),entry:t('Вход','Entry'),living:t('Гостиная','Living'),...(c.cinema?{cinema:t('Кино','Cinema')}:{}),kitchen:t('Кухня','Kitchen'),sleep:c.secondary?t('Ярус','Loft'):t('Сон','Sleep'),...(c.hammock?{hammock:t('Сетка','Hammock')}:{}),...(c.secondary?{downstairs:t('Спальня','Bedroom')}:{}),bath:t('Санузел','Bath'),
   ...(c.wardrobe?{wardrobe:t('Шкаф','Closet')}:{}),...(c.stove?{stove:t('Печь','Stove')}:{}),
   ...(c.tech||heatCassettePlan(plan)?{boiler:heatCassettePlan(plan)?t('Кассета','Cassette'):c.boiler?t('Котёл','Boiler'):t('Техшкаф','Service')}:{}),
   ...(roomScreens(plan).partition?{partition:t('Перегородка','Partition')}:{}),...(plan.annex?{annex:plan.annex.mode==='kids'?t('Детская','Kids’ room'):t('Второй купол','Second dome')}:{}),...titles};
 }
 function tools(measure=true){
  const target=view.querySelector('.space-view-tools');
  if(!target)return;
  const id=state.camera??'orbit';
  let actions='',notice='';
  const add=(name,text)=>{actions+='<button type="button" data-'+name+'>'+text+'</button>'};
  if(plan.best.publicWC&&['orbit','public-wc'].includes(id)){
   add('washroom-open',state.washroomOpen?t('Закрыть санузел','Close WC'):t('Открыть санузел','Open WC'));
  }
  if(plan.best.sauna&&['orbit','use-pool','centre','sauna-entry','sauna','lounger'].includes(id)){
   add('sauna-closed',state.saunaClosed?t('Открыть парную','Open sauna'):t('Закрыть парную','Close sauna'));
  }
  if(id==='use-garden'||id==='annex-garden'){
   const room=id==='use-garden'?plan:plan.annex;
   const islands=room.best.items.filter(q=>q.kind==='station'&&q.purpose==='garden');
   if(islands.length>1){
    const index=state.island??0;
    const species=islandPlanting(room.settings.planting,islands[index]??islands[0]);
    const label=t(...plantings[species])+' · '+(index+1)+'/'+islands.length;
    const next=t('Следующий остров','Next island');
    actions+='<button type="button" data-island title="'+next+'" aria-label="'+label+'. '+next+'">'+label+' <span aria-hidden="true">→</span></button>';
   }
  }
  if(id==='orbit'){
   if(plan.best.upper)add('layer',state.lower?t('Вернуть ярус','Show loft'):t('Снять ярус','Hide loft'));
   add('home',t('Исходный вид','Reset view'));
  }
  const screens=roomScreens(plan);
  if(screens.sleep&&(id==='sleep'||id==='orbit'&&(!plan.best.upper||!state.lower)))
   add('shade',state.shade?t('Открыть спальню','Open bedroom'):t('Отделить спальню','Screen bed'));
  if(screens.partition&&['partition','annex','orbit'].includes(id))
   add('partition',state.partition?t('Открыть перегородку','Open partition'):t('Закрыть перегородку','Close partition'));
  if(id==='bridges'||id==='annex-bridges'){
   const room=id==='bridges'?plan:plan.annex,g=room.best.gantry;
   const impact=serviceAccess(room,state.gardenSlot??0);
   if(impact?.unusable){
    notice='<div class="space-lift-note" role="status">'+
     t('При спуске боковой проход уже ','At working height a side aisle is under ')+
     Math.round(room.width*100)+t(' см. Временно недоступно около ',' cm. Temporarily out of reach, about ')+
     sq(impact.stranded+impact.enclosed)+'</div>';
   }
   add('lift',state.lift?t('Поднять лоток','Raise tray'):t('Опустить лоток','Lower tray'));
   if(!state.lift)add('advance',t('Следующий','Next')+' · '+((state.gardenSlot??0)+1)+'/'+g.trays.length);
  }else if(plan.canopy&&id!=='orbit')add('tent',state.tent?t('Опустить полотно','Lower flap'):t('Свернуть вход','Roll up flap'));
  const floor=plan.best.podium;
  if(id==='living'&&floor)add('table',state.table?t('Убрать стол','Fold table'):t('Стол из стены','Unfold table'));
  if(['orbit','living','entry'].includes(id)&&plan.best.sofaBed)
   add('night',floor?(state.night?t('Собрать постель','Stow guest bed'):t('Разложить постель','Make guest bed')):
    state.night?t('Сложить диван','Fold sofa'):t('Разложить диван','Guest bed'));
  if(id==='living'&&!plan.best.classic&&!floor&&!state.night)add('drawer',state.drawer?t('Задвинуть ящики','Close drawers'):t('Ящики дивана','Sofa drawers'));
  if(id==='living'&&preview?.chest?.litres)add('chest',state.chest?t('Закрыть нишу','Close chest'):
   t('Ниша','Chest')+' · '+preview.chest.litres+t(' л',' L'));
  if(plan.best.cinema&&['entry','cinema','kitchen'].includes(id))add('project',state.project?t('Поднять экран','Raise screen'):t('Включить проектор','Project'));
  if(id==='living'&&state.drawer||id==='wardrobe'&&state.tray)add('inspect',state.inspect?t('Общий вид','Step back'):t('Заглянуть','Look inside'));
  if(!plan.best.activity&&['entry','kitchen'].includes(id))add('kitchen',state.kitchen?t('Скрыть кухню','Hide kitchen'):t('Открыть кухню','Open kitchen'));
  if(id==='kitchen'&&bottomFridge(plan.best))add('fridge',state.fridge?t('Закрыть холодильник','Close fridge'):t('Холодильник','Fridge'));
  if(!plan.best.activity&&!plan.best.familyBath&&['entry','bath','kitchen'].includes(id))add('door',state.door?t('Закрыть санузел','Close bath'):t('Открыть санузел','Open bath'));
  if(id==='wardrobe'){
   if(preview?.overhead)add('overhead',state.overhead?t('Закрыть антресоль','Close upper cabinet'):t('Открыть антресоль','Open upper cabinet'));
   add('tray',opt.storageMode==='compact'?(state.tray?t('Поднять полку','Fold desk'):t('Опустить полку','Unfold desk')):state.tray?t('Задвинуть лоток','Close tray'):t('Выдвинуть лоток','Open tray'));
   add('left',state.slide===1?t('Закрыть шкаф','Close closet'):t('Левая секция','Left section'));
   add('right',state.slide===-1?t('Закрыть шкаф','Close closet'):t('Правая секция','Right section'));
  }
  const area=(key,title)=>{
   const current=state.area===key;
   actions+='<button type="button" data-area="'+key+'" aria-pressed="'+current+'">'+(current?t('Общий вид','Overview'):title)+'</button>';
  };
  if((id==='centre'||id==='use-pool')&&preview?.hasView('waterLevel'))area('waterLevel',t('Из воды','From the water'));
  if(id==='lounger'&&preview?.hasView('recline'))area('recline',t('Лечь','Lie back'));
  if(id==='sauna'&&preview?.hasView('bench'))area('bench',t('С полка','From the bench'));
  if(id==='sleep'){
   if(preview?.hasView('pillow'))area('pillow',t('С кровати','From bed'));
  }
  if(id==='living'&&plan.best.chairs?.length)add('chairs',state.chairs?t('Убрать стулья','Stow chairs'):t('Расставить стулья','Set chairs'));
  if(id==='bath'){
   const v=plan.best.services;
   if(preview?.doors(state.area)){
    const k=state.area;
    add(k+'-left',state[k]===1?t('Закрыть','Close'):t('Левая секция','Left doors'));
    add(k+'-right',state[k]===-1?t('Закрыть','Close'):t('Правая секция','Right doors'));
   }else{
   if(plan.best.familyBath){
    area('wc',t('Туалет','WC'));
    if(!state.area||state.area==='wc')add('wc',state.wc?t('Закрыть WC','Close WC'):t('Открыть WC','Open WC'));
    if(!state.area||state.area==='shower')add('shower',state.shower?t('Закрыть душ','Close shower'):t('Открыть душ','Open shower'));
   }
   area('shower',plan.best.tub?t('Ванна','Tub'):t('Душ','Shower'));
   if(v?.mirror)add('mirror',state.mirror?t('Вернуть зеркало','Close mirror'):t('За зеркалом','Behind mirror'));
   for(const q of v?.niches??[])area('niche-'+q.name,q.name==='laundry'?t('Бельё','Linen'):t('Над бачком','Above WC'));
   }
   for(const q of v?.rooms??[])area(q.name,q.name==='laundry'?t('Гардеробная','Dressing room'):t('Постирочная','Laundry room'));
  }
  if((id==='stove'&&opt.boiler==='wood'||id==='boiler'&&opt.boiler==='gas')&&plan.best.flue)area('stack',t('Вывод','Outlet')+' · '+plan.best.flue.key.split('/').at(-1));
  const cassette=id==='boiler'&&heatCassettePlan(plan);
  if(cassette)add('cassette',state.cassette?t('Убрать кассету','Stow cassette'):t('Выдвинуть кассету','Open cassette'));
  if(!cassette&&id==='boiler'&&plan.best.services?.panel)area('service',t('Люк яруса','Access lid'));
  if(!cassette&&id==='boiler')add('pantry',state.pantry?t('Закрыть нишу','Close niche'):plan.best.boiler?t('Доступ к котлу','Show boiler'):t('Открыть шкаф','Open cabinet'));
  toolbar.populate(target,cameras(),id,actions,notice);
  if(measure)preview?.measure();
 }
 // A single plan drives the editor, SKP/PDF cell keys, sectional
 // diagrams and perspective cameras. Keep a single preceding solution for
 // Undo. Neither cache entry owns meshes or survives a frame replacement.
 let last,previous;
 function accept(record){
  if(last&&record.signature!==last.signature)previous=last;
  last=record;
 }
 function query(stage,model,settings,manual){
  const door=stage?.entryPreview,signature=layoutKey(settings,manual);
  if(last?.model!==model||last?.door!==door)last=previous=null;
  const cached=last?.signature===signature?last:previous?.signature===signature?previous:null;
  if(cached)return {...cached,plan:withFinishes(cached.plan,settings)};
  const entry={...spaceEntry({entryPreview:door,glassCells:manual}),manual:!!manual};
  return {model,door,signature,entry};
 }
 // Generated glazing is needed by PDF / SKP even if the user never
 // opens the interior. Resolve it without importing the furniture.
 function automatic(model,settings,manual){
  return !manual&&settings.windows!=='reference'&&settings.cover==='panels'&&
   !!model&&(model.system!=='hexa'||model.parts.length<=2)&&model.strictPanels?.complete!==false;
 }
 function glazing(stage){
  const settings=spaceSettings(read().config.space);
  if(!automatic(stage.model,settings,null))return null;
  const q=query(stage,stage.model,settings,null);
  if(!active&&!q.plan)start(q,stage,settings,null);
  return q.plan?.windows?.cells??null;
 }
 function canopyStudy(){
  const {model,stage,config}=read();
  if(!model||!config.space?.cover||config.space.cover==='panels')return null;
  const settings=spaceSettings(config.space),q=query(stage,model,settings,manualGlass());
  if(!q.plan)return null;
  return {...q.plan,settings};
 }
 function releaseHome(stage){
  stage.generatedHome?.dispose();stage.generatedHome=null;
 }
 function syncHome(stage){
  const {config}=read();
  const light=config.space?.cover&&config.space.cover!=='panels';
  const contents=stage.walkKind==='interior';
  const settings=spaceSettings(config.space);
  if(!active&&wantsOutlet(stage,settings)){
   releaseHome(stage);
   const manual=manualGlass(),q=query(stage,stage.model,settings,manual);
   if(q.plan&&pending?.outletOnly)cancelLayout();
   syncOutlet(stage,q.plan);
   // Hand-picked windows bypass the automatic glazing callback.
   if(!q.plan&&!failed)start(q,stage,settings,manual);
   return;
  }
  if(pending?.outletOnly)cancelLayout();
  stage.shellOutlet?.dispose();
  // Walking through a bare frame or an empty dome must not instantiate
  // a room. A tent still needs its own ribs and roll-up flap.
  if(!contents&&(!light||active)){releaseHome(stage);return}
  const manual=manualGlass();
  const q=contents?null:query(stage,stage.model,settings,manual);
  const studyPlan=contents?plan:q.plan;
  if(stage.generatedHome?.study===studyPlan&&stage.generatedHome?.contents===contents)return;
  releaseHome(stage);
  if(!(contents?runtime:shelter)||!studyPlan){
   if(!contents)start(q,stage,settings,manual);
   return;
  }
  if(!studyPlan.best)return;
  stage.generatedHome=contents?runtime.spaceHome(stage,studyPlan,state,{shared}):shelter(stage,studyPlan,state);
  stage.generatedHome.contents=contents;
 }
 let framePending=false;
 function syncActivity(){
  const constructing=active&&framePending;
  const blocked=busy||constructing;
  // Do not edit the previous home's fields in the two animation frames
  // between choosing a template and installing its new structure. Seeds
  // stay editable while fitting another variant of the very same frame.
  panel.inert=constructing||!!(active&&busy&&pending?.q.model!==last?.model);
  panel.setAttribute('aria-busy',String(blocked));
  view.setAttribute('aria-busy',String(blocked));
  view.inert=blocked;
  syncDecisions();
  notify(constructing?t('Собираю каркас','Building frame'):null,'frame');
 }
 function setBusy(value){
  if(busy===value)return;
  busy=value;
  if(value)failed=false;
  syncActivity();onBusy(value);
 }
 function install(record,stage,manual,task){
  const prior=plan;
  accept(record);({entry,plan}=record);
  if(plan.best!==prior?.best){state.lift=0;state.gardenSlot=0;state.island=0;state.saunaClosed=false;state.washroomOpen=false}
  if(stage){
   if(plan.best&&plan.settings?.boiler?.startsWith('shared-'))plan.underfloor=underfloorPlan(stage,plan);
   stage.homeDirty=true;
   const cells=plan.windows?.cells;
   if(!plan.canopy&&(!!stage.requestedGlazing!==!!manual||!cells&&prior?.windows?.cells&&!manual||cells&&
    (cells.size!==stage.glassCells.size||[...cells].some(k=>!stage.glassCells.has(k)))))stage.setGlazing(manual);
  }
  if(!active){
   if(stage&&(plan.canopy||stage.shellOutlet||stage.filled&&plan.best?.flue))stage.draw();
   return;
  }
  const focused=panel.contains(document.activeElement)?document.activeElement:null;
  render(task?()=>task.paint(t('Готовлю освещение','Preparing lighting')):null);
  const fromUndo=restoreUndo&&document.activeElement===document.body;
  restoreUndo=false;
  if(focused?.name)panel.querySelector('[name="'+focused.name+'"]')?.focus({preventScroll:true});
  else if(focused?.hasAttribute('data-generate'))panel.querySelector('[data-generate]')?.focus({preventScroll:true});
  else if(fromUndo||focused?.hasAttribute('data-undo')){
   (panel.querySelector('[data-undo]:enabled')??panel.querySelector('[data-generate]'))?.focus({preventScroll:true});
  }
  else if(focused?.dataset.mix)panel.querySelector('[data-mix="'+focused.dataset.mix+'"]')?.focus({preventScroll:true});
 }
 let pending;
 function cancelLayout(){
  const retry=failed&&!busy;
  pending=null;jobs.stop();tasks.cancel();failed=false;setBusy(false);
  if(retry)onBusy(false);
 }
 function refresh(){
  search.stop();
  const {model,stage,config}=read();
  if(!model){stage?.shellOutlet?.dispose();retirePreview();cancelLayout();return}
  if(away)stage?.exitInterior();
  opt=spaceSettings(config.space);
  const manual=manualGlass(),q=query(stage,model,opt,manual);
  if(!active&&preview&&!preview.matches(q.plan,state))retirePreview();
  if(stage?.shellOutlet&&(!wantsOutlet(stage,opt)||stage.shellOutlet.flue!==q.plan?.best?.flue)){
   stage.shellOutlet.dispose();
   stage.draw();
  }
  if(!active&&opt.cover==='panels'&&!automatic(model,opt,manual)&&!wantsOutlet(stage,opt)){
   if(pending||failed)cancelLayout();
   return;
  }
  const prepared=active?runtime:opt.cover==='panels'||shelter;
  if(q.plan&&prepared&&(!active||mode!=='volume'&&!preview||preview?.matches(q.plan,state))){
   if(pending||failed)cancelLayout();
   install(q,stage,manual);
   return;
  }
  start(q,stage,opt,manual);
 }
 function start(q,stage,settings,manual){
  if(pending&&pending.active===active&&pending.q.model===q.model&&pending.q.door===q.door&&
    pending.q.signature===q.signature&&pending.planting===settings.planting&&pending.style===settings.style&&pending.lining===settings.lining&&pending.sofaTone===settings.sofaTone&&pending.fittings===settings.fittings)return;
  const outletOnly=!active&&settings.cover==='panels'&&!automatic(q.model,settings,manual);
  if(outletOnly&&pending)cancelLayout();
  const next=pending={q,active,outletOnly,planting:settings.planting,style:settings.style,lining:settings.lining,sofaTone:settings.sofaTone,fittings:settings.fittings};
  next.ready=outletOnly?resolveOutlet(q,stage,settings):requestLayout(q,stage,settings,manual);
 }
 // Manual picks are already committed. Keep them editable while the same
 // worker checks the route. Never write glazing back from a delayed result.
 async function resolveOutlet(q,stage,settings){
  const current=()=>pending?.q===q;
  try{
   await solveLayout(q,settings,jobs,current,afterPaint);
   if(!current()||!q.plan||stage.model!==q.model||stage.entryPreview!==q.door)return;
   const latest=spaceSettings(read().config.space);
   if(!wantsOutlet(stage,latest)||q.signature!==layoutKey(latest,manualGlass()))return;
   accept(q);
   const mounting=syncOutlet(stage,withFinishes(q.plan,latest));
   if(mounting)await mounting;
   else if(stage.shellOutlet)stage.draw();
  }catch(error){
   if(current())console.warn('Не удалось обновить наружный канал.',error);
  }finally{if(current()){pending=null;jobs.stop()}}
 }
 async function solveLayout(q,settings,queue,current,paint){
  if(q.plan)return;
  try{
   const [packed,transfer]=await Promise.all([queue.solve({...q,settings}),import('./space-transfer.js')]);
   if(current()&&packed)q.plan=withFinishes(transfer.restoreStudy(packed),settings);
  }catch(error){
   if(!current())return;
   // Worker startup can be blocked by a restricted browser or a local viewer.
   queue.stop();
   await paint();
   if(!current())return;
   const {spaceStudy}=await import('./space-windows.js');
   const {withCapacity}=await import('./space-capacity.js');
   if(current())q.plan=withCapacity(spaceStudy(q.model,settings,q.entry));
  }
 }
 // The chooser can be dismissed while fitting. Keep its temporary study
 // separate from the current room, including a pending window calculation.
 // Reuse the measured result for drawing, rather than solving a second time.
 async function preparePlacement(sample,signal){
  const {model,stage,config}=read(),prior=config.space;
  if(!model||framePending)return {problem:'busy'};
  const settings=interiorSettings(spaceSettings(prior),sample);
  if(!settings)return {problem:'cover'};
  const q=query(stage,model,settings,manualGlass()),queue=layoutQueue();
  const current=()=>!signal.aborted&&!framePending&&read().model===model&&
   read().stage===stage&&stage?.entryPreview===q.door&&read().config.space===prior;
  signal.addEventListener('abort',queue.stop,{once:true});
  try{
   await solveLayout(q,settings,queue,current,afterPaint);
   if(!current())return {problem:'busy'};
   const problem=placementProblem(q.plan,settings);
   if(problem)return {problem};
   await prepareInterior();
   if(!current())return {problem:'busy'};
   return {apply(){
    if(!current())return false;
    accept(q);
    if(JSON.stringify(settings)!==JSON.stringify(spaceSettings(prior)))save(settings);
    return true;
   }};
  }finally{
   signal.removeEventListener('abort',queue.stop);
   queue.stop();
  }
 }
 async function requestLayout(q,stage,settings,manual){
  const light=settings.cover!=='panels',planning=active;
  const task=tasks.start(!planning?(light?t('Готовлю тент','Preparing shelter'):t('Подбираю окна','Placing windows')):
   q.plan?t('Подгружаю интерьер','Loading interior'):t('Размещаю зоны','Fitting zones'));
  setBusy(true);
  try{
   const code=planning?prepareInterior():light?prepareShelter():null;
   await Promise.all([code,solveLayout(q,settings,jobs,task.current,
    ()=>task.paint(t('Считаю на устройстве','Computing locally')))]);
   if(!task.current()||!q.plan||read().model!==q.model||stage?.entryPreview!==q.door)return;
   if(!planning){
    install(q,stage,manual);
    await stage?.shellOutlet?.ready;
    return;
   }
   motion?.preview(q.plan);
   const replant=preview&&plan?.best===q.plan.best&&plan?.settings.style===q.plan.settings?.style&&
    plan.settings.lining===q.plan.settings.lining&&plan.settings.fittings===q.plan.settings.fittings&&plan.settings.sofaTone===q.plan.settings.sofaTone&&
    plan?.settings.planting!==q.plan.settings?.planting;
   const plants=mode==='volume'||replant?runtime.gardenSeeds(q.plan):[];
   let batch;
   if(plants.length){
    if(!await task.paint(t('Выращиваю растения','Growing plants')))return;
    // The local fallback uses the same source, resolution and seeds.
    try{batch=await jobs.solve({plants})}catch{jobs.stop()}
    if(!task.current())return;
   }
   if(!replant&&!await task.paint(mode==='volume'?t('Собираю интерьер','Building interior'):t('Готовлю чертёж','Drawing layout')))return;
   if(!active||read().model!==q.model||stage?.entryPreview!==q.door)return;
   runtime.withPlants(batch,()=>{
    if(replant&&preview?.replant(q.plan)){
     accept(q);plan=q.plan;stage.homeDirty=true;
     const field=panel.querySelector('[name=planting]');
     if(field)field.value=settings.planting;
     panel.querySelector('[data-undo]').disabled=document.querySelector('#undo').disabled;
     tools();return;
    }
    install(q,stage,manual,task);
   });
   await preview?.ready;
  }catch(error){
   if(!task.current())return;
   console.error(error);
   if(active){
    panel.innerHTML='<p role="alert">'+t('Не удалось собрать интерьер.','Could not build the interior.')+'</p>'+
     '<button type="button" class="space-action" data-retry>'+t('Повторить','Try again')+'</button>';
    toolbar.reset();retirePreview();
    view.innerHTML='<nav><button type="button" data-sidebar>'+t('Панель','Panel')+'</button></nav>'+
     '<p>'+t('Интерьер не загрузился. Повторите расчёт в панели.','Interior unavailable. Retry in the panel.')+'</p>';
   }
   failed=true;
  }finally{if(task.current()){pending=null;task.done();setBusy(false);if(!active)jobs.stop()}}
 }
 const decisions='[data-search],[data-apply],[data-sheet],[data-kit],[data-canopy],[name="variant"],[name="supply"],[name="heat"]';
 function syncDecisions(){
  // Inputs describing the next job (e.g. the seed) remain interactive.
  // Never apply, export or compare the previous solution as the next one.
  for(const field of panel.querySelectorAll(decisions)){
   const unavailable=field.tagName==='SELECT'&&!field.querySelector('option:not([disabled])');
   field.disabled=busy||framePending||unavailable;
  }
 }
 function syncSearch(){
  const button=panel.querySelector('[data-search]');
  if(!button)return;
  const {progress:job}=search;
  const bar=panel.querySelector('[data-progress]'),output=panel.querySelector('[data-comparison]');
  const label=job?.checking?t('Проверяю вход','Checking doorway'):t('Подбираю планировку','Finding a layout');
  button.textContent=job?t('Остановить поиск','Stop search'):t('Найти больше места','Optimize space');
  bar.hidden=!job;
  bar.setAttribute('aria-label',label);
  if(job?.total)bar.value=job.done/job.total;
  else bar.removeAttribute('value');
  if(job){
   if(output.dataset.phase!==label){
    output.dataset.phase=label;
    output.innerHTML='<p>'+label+'…</p>';
   }
  }else{
   delete output.dataset.phase;
   output.innerHTML=comparison();
  }
 }
 function toggleSearch(){
  if(search.progress){search.stop();return}
  const {config,stage}=read();
  search.run({config,entry,settings:opt,base:measures(plan),accessories:stage?.accessories});
 }
 const row=(title,value)=>`<div><span>${title}</span><b>${value}</b></div>`;
 function comparison(){
  const {result}=search;
  if(!result)return '';
  if(result.error)return '<p role="alert">'+t('Поиск прерван. Повторите попытку.','Search failed. Please retry.')+'</p>';
  const {base,skin,interior,shell}=result;
  if(!shell&&!interior)return '<p role="status">'+t('Прироста без потери комфорта не найдено.','No gain within comfort constraints.')+'</p>';
  return [interior,shell].map((q,i)=>q?`<h3>${i?t('Изменить профиль','Reshape shell'):t('Сохранить купол','Keep shell')} · +${sq(q.use-base.use)}</h3>`+
   row(t('Пол от 2 м','Floor ≥ 2 m'),sq(q.standing))+row(t('Ярус с кроватью','Loft incl. bed'),sq(q.upperArea))+
   (i?row(t('Пояс','Belt'),fmt(result.belt)+' → '+fmt(q.skirt)+metre)+row(t('Оболочка','Shell area'),(q.skin>=skin?'+':'')+sq(q.skin-skin)):'')+
   `<button type="button" class="space-action" data-apply="${i}">${i?t('Применить профиль и план','Apply shape and layout'):t('Применить план','Apply layout')} · ${q.seed}</button>`:'').join('');
 }
 function render(prepare){
  toolbar.reset();
  const modes={volume:'3D',plan:t('Зоны','Zones'),upper:t('Ярус','Loft'),section:t('Разрез','Section'),resources:t('Запасы','Supplies'),air:t('Воздух','Air')};
  const levels={ground:t('Внизу','Below'),loft:t('Антресоль','Loft'),standing:t('Ярус','Upper level')};
  metre=t(' м',' m');
  if(preview&&!preview.matches(plan,state))retirePreview();
  preview?.park();
  const {best:c,cells=[],shell,error}=plan;
  const mixing=!!panel.querySelector('.space-mix[open]');
  if(c?.activity&&!['volume','plan'].includes(mode))mode='volume';
  if(mode==='upper'&&!c?.upper)mode='plan';
  const supply=cells.find(v=>v.key===opt.supply)??cells.find(v=>v.p[1]>1)??cells[0];
  const heaters=cells.filter(v=>v!==supply);
  const heat=heaters.find(v=>v.key===opt.heat)??heaters.at(-1);
  const select=spaceSelect(t,opt);
  const num=(title,k,max)=>`<label>${title}<input type="number" min="0" max="${max}" name="${k}" value="${opt[k]}"></label>`;
  const home=opt.purpose==='home';
  const controls=purposePanel({t,plan,opt,select,mixing});
  // Remember each independently opened section through regeneration.
  const opened=new Map([...panel.querySelectorAll('details[data-section]')].map(d=>[d.dataset.section,d.open]));
  const section=(key,glyph,title,hint,initial)=>spaceSection(key,glyph,title,hint,opened.get(key)??initial);
  let layout=(home?select(t('Кровать','Bed'),'level',[['auto',t('Автоматически','Automatic')],['ground',t('Внизу','Ground floor')]]):'')
   +select(t('Ширина прохода','Aisle width'),'width',[.85,.9,1].map(v=>[v,v*100+' '+t('см','cm')]))+controls.screens;
  const undo=t('Отменить','Undo');
  const air=mode==='air',resources=mode==='resources';
  let html=controls.primary;
  if(opt.purpose!=='empty')html+=select(t('Стиль','Style'),'style',Object.entries(interiorStyles).map(([id,label])=>[id,t(...label)]));
  if(liningChoice(opt))html+=select(t('Обшивка стен','Wall lining'),'lining',[
   ['auto',t('По проекту','As designed')],['wood',t('Ясень','Ash')],['fabric',t('Ткань','Fabric')],['paint',t('Светлая эмаль','Light paint')]]);
  if(home){
   html+=householdChoices({t,plan,select});
   if(c&&!error&&!resources)html+=householdPanel({t,plan,opt,row,select,fmt,mode});
  }
  html+=controls.mix;
  const seed=opt.purpose==='empty'?'':'<label>'+t('Номер варианта','Variant number')+
   '<input type="number" inputmode="numeric" name="seed" min="0" max="2147483647" step="1" value="'+opt.seed+'"></label>';
  html+='<div class="space-seed">'+(seed?'<button type="button" class="space-action primary" data-generate>'+icon('shuffle')+t('Новый вариант','New layout')+'</button>':'')+
   '<button type="button" data-undo aria-label="'+undo+'" title="'+undo+'" '+(document.querySelector('#undo').disabled?'disabled':'')+'>'+icon('undo')+'</button></div>';
  if(controls.garden)html+=section('garden','hexa',t('Посадки','Planting'),'',true)+controls.garden+'</details>';
  if(error){
   const msg=plan.reason==='canopy'?t('Для тента выберите одиночный купол или верните панели.','For a tent choose one dome or switch back to panels.'):{pair:t('Не удалось сохранить свободный переход между куполами. Проверьте соединение и расположение входа.','No clear link between domes. Check joint and entrance.'),shell:t('Нужен цельный купол или пара с открытым переходом, без внутренних стоек.','Choose one intact dome or two joined domes without internal posts.'),door:t('У входа не хватает места. Проверьте ширину двери и высоту прохода.','Insufficient entry clearance. Check door width and headroom.'),fit:t('Зоны не помещаются. Создайте новый вариант или измените проход.','No fit. Try another seed or clearance.'),size:t('Размер вне диапазона поиска.','Size outside search range.')}[error];
   panel.innerHTML=html+'<p role="alert">'+msg+'</p>'+layout+controls.cover+seed;
   view.innerHTML='<nav><button type="button" data-sidebar>'+t('Панель','Panel')+'</button></nav><p>'+msg+'</p>';return;
  }
  const stage=read().stage;
  const volume=mode==='volume'&&stage?.r,totals=plan.totals;
  const floor=totals?.floor??shell.area,standing=totals?.standing??plan.standingArea;
  const roomVolume=totals?.volume??shell.volume;
  if(resources)plan.underfloor??=underfloorPlan(stage,plan);
  if(plan.windows&&!plan.canopy){
   const choices=[['day',t('По зонам','By room')],['wide',t('Панорама','Panorama')],['reference',t('Исходные','Original')]];
   if(manualGlass(true))choices.push(['manual',t('Мои окна','My windows')]);
   layout+=select(t('Окна','Windows')+' · '+plan.windows.cells.size,'windows',choices,plan.windows.manual?'manual':opt.windows);
  }
  if(c.activity&&plan.variants.length>1)layout+=select(t('Схема','Layout'),'variant',
   plan.variants.map((v,i)=>[i,(i+1)+' · '+sq(v.walk.reachable)]),plan.variants.indexOf(c));
  if(!c.activity){
   layout+=select(t('Схема','Layout'),'variant',plan.variants.map((v,i)=>[i,levels[v.level]+' · '+(v.sign===1?t('кухня слева','left kitchen'):t('кухня справа','right kitchen'))]),plan.variants.indexOf(c));
   if(resources)html+=householdPanel({t,plan,opt,row,select,fmt,mode,section});
   if(mode==='section')html+=select(t('Сечение','Section'),'through',[['bed',t('Кровать','Bed')],['kitchen',t('Кухня','Kitchen')],['living',t('Отдых','Living')],['access',c.upper?t('Подъём','Access'):t('Санузел','Bath')]],through);
  }
  const hint=plan.canopy?(opt.cover==='film'?t('Тент из плёнки','Film tent'):t('Тканевый тент','Canvas tent')):
   c.activity?'':c.upper?t('С ярусом','With loft'):t('Без яруса','Single level');
  html+=section('layout','plan',t('Планировка','Layout'),hint)+layout+controls.cover+seed+'</details>';
  if(!air&&!resources){
   if(opt.purpose!=='empty'){
    html+=section('furniture','chair',c.activity?t('Отделка','Finishes'):t('Мебель и техника','Furniture & equipment'));
    html+=select(t('Металл','Hardware'),'fittings',[
     ['original',t('По проекту','As designed')],['graphite',t('Графит','Graphite')],
     ['zinc',t('Сатин','Satin')],['warm',t('Латунь','Brass')]]);
   }
   if(!c.activity){
    html+=select(t('Гостиная','Lounge'),'loungeMode',[
     ['sofa',t('Модульный диван','Modular sofa')],['classic',t('С подлокотниками','With armrests')],['podium',t('Соты и стол','Cells & table')]]);
    if(opt.loungeMode==='sofa')html+=select(t('Обивка','Fabric'),'sofaTone',[
     ['original',opt.style==='capsule'?t('Шалфей','Sage'):t('Олива','Olive')],['blue',t('Синяя','Blue')]]);
    html+=select(t('Хранение','Storage'),'storageMode',[['compact',t('Минимум','Essentials')],['full',t('Полный шкаф','Full wardrobe')]]);
   if(opt.loungeMode==='podium'&&!c.podium)html+='<p class="space-limit">'+t('Нет места для раскладного стола. Остался диван.','No fit for a folding table. Sofa retained.')+'</p>';
   if(c.upper)html+=select(t('Край яруса','Loft edge'),'railMode',[['slats',t('Рейки','Slats')],['net',t('Сетка и шнур','Net & rope')]]);
   if(c.upper&&opt.railMode==='net'&&!c.hammock)html+='<p class="space-limit">'+t('Для лежачей сетки не хватает пролёта. По краю остался шнур.','No span for a hammock. Rope edging retained.')+'</p>';
   html+=select(t('Отопление','Heating'),'boiler',[
    ['gas',t('Газовый котёл','Gas boiler')],['electric',t('Электрокотёл','Electric boiler')],
    ['wood',t('Дровяная печь','Wood stove')],['shared-wood',t('Общее · дрова','Shared · wood')],['shared-gas',t('Общее · газ','Shared · gas')]]);
   if(opt.boiler==='gas'||opt.boiler==='wood'){
    html+=c.flue?row(t('Вывод в центре','Outlet centre'),t('Грань ','Panel ')+c.flue.key.split('/').at(-1))+
     '<p>'+t('Эскиз трассы. Оборудование, вентиляция и проход через кровлю требуют отдельного проекта.','Routing study. Equipment, ventilation and roof terminal require a separate design.')+'</p>':
     '<p class="space-limit">'+(opt.boiler==='wood'&&!c.stove?t('Нет места для печи.','No fit for stove.'):
      t('Нет свободного выхода через шестиугольник.','No free outlet through a hexagon.'))+'</p>';
   }else if(opt.boiler.startsWith('shared-')){
    const q=heatCassettePlan(plan);
    html+=q?row(t('Распределитель','Heat manifold'),q.kind==='underfloor'?t('Под обвязкой','Under the deck'):t('В техшкафу','Service cabinet'))+
     '<p>'+t('Кассета показана условно. Общий источник тепла находится вне дома.','Distribution study. Shared heat source is outside the house.')+'</p>':
     '<p class="space-limit">'+t('Нет доступа к кассете. Распределитель не размещён.','No access. Manifold omitted.')+'</p>';
   }else if(!c.boiler)html+='<p class="space-limit">'+t('Котёл не поместился.','No fit for boiler.')+'</p>';
   html+=select(t('Проектор','Projector'),'cinema',[[false,t('Без проектора','None')],[true,t('Напротив кухни','Facing kitchen')]]);
   if(opt.cinema&&!c.cinema)html+='<p class="space-limit">'+t('Нет места для экрана.','No fit for a screen.')+'</p>';
   if(c.cinema)html+=row(t('Экран','Screen'),fmt(c.cinema.width)+' × '+fmt(c.cinema.height)+metre)
    +row(t('До зрителя','Viewing distance'),fmt(c.cinema.distance)+metre)
    +(c.cinema.projector?'':'<p class="space-limit">'+t('Для проектора нужно выбрать крепление.','Projector mount still required.')+'</p>');
    html+=select(t('Санузел','Bath'),'bath',[
     ['shower',t('Душ','Shower')],['tub',t('Ванна','Tub')]])+'</details>';
   }else if(opt.purpose!=='empty')html+='</details>';
   if(opt.purpose==='pool')html+=moisturePanel(opt,t,row,section);
   html+=useSummary({t,plan,opt,row,sq,fmt,section});
  }
  if(!air)html+=drainagePanel({t,plan,opt,row,section,select});
  if(!c.activity){
  if(!air&&!resources){
   html+=section('living','ruler',t('Общая комната','Living space'),sq(c.comfort))
    +row(t('Гостиная по контуру','Fitted lounge'),sq(c.comfort))
    +(c.podium?row(t('Подиум','Podium'),sq(c.podium.area)):
     c.classic?row(t('Двухместный диван','Love seat'),Math.round(c.sofa.width*100)+t(' см',' cm')):
     row(t('Диван','Sofa'),c.sofa.modules.length+' × '+Math.round(c.sofa.modules[0].width*100)+t(' см',' cm'))+
     row(t('Под сиденьями','Under seats'),c.sofa.litres+t(' л',' L')))
    +(c.chestLitres?row(t('Ниша у стены','Wall chest'),c.chestLitres+t(' л',' L')):'')
    +(c.chairs?.length?row(t('Складные стулья','Folding chairs'),c.chairs.length):'')
    +(c.tea?row(t('Чайная столешница','Tea counter'),sq(c.tea.area)):'')
    +row(t('Кухонный ряд','Kitchen run'),fmt(c.kitchen[1]-c.kitchen[0])+metre)
    +row(t('Между мойкой и плитой','Prep span'),fmt(c.prep)+metre)
    +row(t('Боковой шкаф','Side wardrobe'),c.wardrobe?fmt(c.wardrobe.length)+metre+' · ≈'+c.storageLitres+t(' л',' L'):'—')
    +moduleNotes(plan,t)+assemblyPanel(plan,t,sq,fmt,row)
    +row(t('Санузел','Bathroom'),c.familyBath?t('Раздельные душ и WC','Separate shower and WC'):c.tub?t('Ванна 1,65 м','1.65 m tub'):t('Душ','Shower')+(c.showerLength?' · '+fmt(c.showerLength)+metre:''))
    +(c.services?'<details class="space-modules"><summary>'+t('Что за санузлом','Behind the bathroom')+'</summary>'+
     (c.services.shift?row(t('Добавлено к санузлу','Added to bathroom'),sq(c.services.gainedArea)+' · '+fmt(c.services.gainedVolume)+t(' м³',' m³')):'')+
     row(t('За задней стеной','Behind rear wall'),sq(c.services.area))+
     row(t('Глубина по скату','Depth to lining'),Math.round(100*c.services.min)+'–'+Math.round(100*c.services.max)+t(' см',' cm'))+
     (c.services.mirror?row(t('Люк за зеркалом','Mirror hatch'),[c.services.mirror.w,c.services.mirror.h,c.services.mirror.depth].map(q=>Math.round(q*1000)).join(' × ')+t(' мм',' mm')):'')+
     (c.services.showerNiches?.length?row(t('Ниши в душе','Shower niches'),c.services.showerNiches.length):'')+
     (c.services.rooms??[]).map(o=>row(o.name==='utility'?t('Постирочная','Laundry room'):t('Гардеробная','Dressing room'),
      sq(o.clearArea)+' · ≈'+o.storageLitres+t(' л',' L'))+
      row(t('Вход','Access'),o.access==='bath'?t('Из санузла','From bathroom'):t('Рядом с лестницей','By stairs'))+
      (o.filters?row(t('Фильтры','Filters'),t('В техшкафу','Service cabinet')):'')).join('')+
     c.services.sides.filter(o=>!c.services.rooms?.some(q=>q.name===o.name)).map(o=>row(o.name==='utility'?t('За кухней','Behind kitchen'):t('У душа','By shower'),sq(o.area)+(o.niche?' · '+o.niche+t(' л',' L'):''))).join('')+
     '<p>'+t('Для комнат указан свободный пол, для ниш — площадь на высоте столешницы. В литрах учтены доступные полки.','Free floor in rooms, counter-level area in niches. Only accessible shelves contribute litres.')+'</p></details>':'')
    +'</details>'+section('area','model',t('Полезная площадь','Usable area'),sq(totals?.use??plan.useArea),mode==='plan')
    +row(t('Весь пол','Floor'),sq(floor))+row(t('Пол от 2 м','Floor ≥ 2 m'),sq(standing))
    +row(t('Панели со стеклом','Glazed panels'),sq(plan.windows.area))
    +row(t('Свободно от 2 м в общей зоне','Free common floor ≥ 2 m'),sq(totals?.open??plan.openArea))
    +(c.services?.clearArea?row(t('Внутри подсобных комнат','Within utility rooms'),sq(c.services.clearArea)):'')
    +row(t('Доступно по проходу','Reachable'),sq(totals?.reachable??c.walk.reachable))
    +row(t('Замкнутые участки','Enclosed pockets'),sq(c.walk.enclosed+(plan.annex?.walk?.enclosed??0)))
    +row(t('Вне прохода','Out of reach'),sq(totals?.pockets??c.walk.pockets))
    +(c.upper?row(t('Ярус с кроватью','Loft incl. bed'),sq(c.upperArea))+row(t('Из них стоя','Standing on loft'),sq(c.highArea)):'')
    +(c.hammock?row(t('Сетка вне площади пола','Net, excluded from floor'),sq(c.hammock.area)):'')
    +row(t('Полезная площадь','Usable area'),sq(totals?.use??plan.useArea))
    +(plan.pair?row(t('Проход между куполами','Connection'),fmt(plan.pair.seam.routeWidth)+' × '+fmt(plan.pair.seam.height)+metre):
     `<button type="button" class="space-action" data-search></button>
      <progress data-progress max="1" hidden></progress><section data-comparison aria-live="polite"></section>`)
    +'<p>'+t('Пол от 2 м за вычетом недоступных участков плюс ярус от 1,20 м с кроватью. Шаг проверки прохода 5 см. Основание и высота дома сохраняются.','Floor ≥ 2 m excluding inaccessible areas plus loft ≥ 1.20 m including bed. Passage sampled every 5 cm. Fixed base and height.')+'</p>'
    +(plan.opening?'':'<p>'+t('Без двери используется условный вход.','An assumed entrance is used without a door.')+'</p>')
    +'</details>'+section('zones','section',t('Размеры зон','Zone dimensions'),'',mode==='section')
    +row(t('Переодевание','Dressing'),size(c.dressing)+metre)
    +row(t('Хранение у входа','Entry storage'),c.storage.length?sq(area(c.storage)):'—')
    +(c.podium?row(t('Подиум','Podium'),sq(c.podium.area))+row(t('Стол из стены','Fold-down table'),sq(c.podium.surface)):'')
    +(c.coffeeBox?row(t('Столик','Side table'),size(c.coffeeBox)+metre):'')
    +row(t('Столешница','Worktop')+(c.wing?' · L':''),sq(area(c.kitchenShape)+area(c.wingShape)))
    +(c.familyBath?row(t('Санузел с нишами','Bathroom with recesses'),sq(c.familyBath.totalArea)):
     row(t('Закрытый санузел','Enclosed bath'),sq(area(c.bathShape))))
    +row(c.secondary?t('Кровать на ярусе','Loft bed'):t('Кровать','Bed'),size(c.bed)+metre)
    +(c.secondary?row(t('Кровать внизу','Lower bed'),size(c.secondary.bed)+metre):'')
    +(c.loft?row(t('Опоры яруса','Mezzanine posts'),c.loft.posts.length||'—')+
     (c.loft.span?row(t('Между осями','Span'),fmt(c.loft.span)+metre):'')+
     row(t('Вылет яруса','Projection'),fmt(c.loft.overhang)+metre):'')
    +row(t('Над матрасом','Above mattress'),fmt(measures(plan).head)+metre)
    +(c.upper?row(t('Выход на ярус','Landing clearance'),fmt(c.landingHead)+metre)+row(t('Жёсткий настил','Rigid deck'),sq(deckMeasure(c))):'')
    +row(t('Ниже 2 м','Below 2 m'),sq(floor-standing))+row(t('Объём','Volume'),fmt(roomVolume)+t(' м³',' m³'))
    +(opt.boiler==='wood'?row(t('Печь','Stove'),c.flue?t('В доме','Indoors'):t('Нет выхода','No outlet')):
     opt.boiler.startsWith('shared-')?row(t('Общий котёл','Shared heater'),t('Вне дома','External')):
     row(opt.boiler==='gas'?t('Газовый котёл','Gas boiler'):t('Электрокотёл','Electric boiler'),(opt.boiler==='gas'?c.flue:c.boiler)?t('В технише','Utility niche'):t('Нет места','No fit')))
    +'<p>'+t('Эскиз. Нужна проверка лестницы, опор, отступок печи, дымохода и подключений.','Concept. Check stairs, bearing, fire clearances, flue and connections.')+'</p></details>';
  }else if(air){
   const face=(title,key,list,value)=>list.length?select(title,key,list.map(v=>[v.key,v.key+' · h '+v.y.toFixed(2)+' m']),value.key):'<p>'+t('Нет свободной панели','No free panel')+'</p>';
   const q=climate(roomVolume,supply?opt.flow:0,opt.eff,opt.delta,heat?opt.power:0);
   html+='<h3>'+t('Панели оболочки','Shell panels')+'</h3>'+face(t('Рекуператор','Heat recovery'),'supply',cells,supply)
    +face(t('Обогрев','Heater'),'heat',heaters,heat)
    +num(t('Расход, м³/ч','Flow, m³/h'),'flow',500)+num(t('КПД, %','Efficiency, %'),'eff',100)
    +num(t('Разница температур, °C','Temperature difference, °C'),'delta',80)+num(t('Обогрев, Вт','Heat, W'),'power',5000)
    +row(t('Обмен в час','Air changes/h'),q.ach.toFixed(2))+row(t('Потери вентиляции','Ventilation loss'),Math.round(q.vent)+' W')
    +row(t('Обогрев минус потери','Heat minus loss'),Math.round(q.balance)+' W')
    +'<p>'+t('Сценарий без потерь через оболочку и щели. Точки показывают направление, без расчёта скоростей.','Excludes transmission and leakage. Dots show intent, not velocity.')+'</p>';
  }
  }
  panel.innerHTML=html;
  const outlet=panel.querySelector('[data-drainage-plan]');
  if(outlet){
   const details=outlet.closest('details');
   const draw=()=>{
    if(!details.open||!details.isConnected||outlet.hasChildNodes())return;
    const q=drainageRoute(plan,{base:underfloorBase(stage),plans:stage.plans},opt.sewage==='wc');
    outlet.innerHTML=drainageSketch(q,t,plan);
   };
   details.addEventListener('toggle',draw);
   if(details.open)draw();
  }
  syncSearch();syncDecisions();
  const footer=c.activity?t('Пунктир · подходы к зонам','Dashed lines · access routes'):mode==='upper'?t('Зелёный · от 1,20 м. Пунктир · от 2 м','Green ≥ 1.20 m · dashed ≥ 2 m'):
   mode==='section'?t('Сетка 0,5 м · пунктир на 2 м','0.5 m grid · dashed line at 2 m'):
   air?t('Схема потоков','Flow concept'):resources?t('Голубая линия · подводы под полом','Blue line · underfloor services'):t('Сетка 0,5 м · голубой — окна · коралловый — вне прохода','0.5 m grid · blue windows · coral unreachable floor');
  const options=Object.entries(modes).filter(([k])=>c.activity?['plan','volume'].includes(k):k!=='upper'||c.upper);
  const title=t('Вид интерьера','Interior view');
  const buttons=options.map(([k,v])=>'<button type="button" data-mode="'+k+'" aria-pressed="'+(mode===k)+'">'+v+'</button>').join('');
  const compact=options.length<=2?'':'<select data-view-choice aria-label="'+title+'">'+
   options.map(([key,label])=>'<option value="'+key+'"'+(key===mode?' selected':'')+'>'+label+'</option>').join('')+'</select>';
  view.innerHTML='<div class="space-modes"><nav aria-label="'+title+'"><button type="button" data-sidebar>'+
   t('Панель','Panel')+'</button>'+buttons+compact+'</nav>'+
   (volume?'<button type="button" data-visit>'+icon('inside')+t('Прогулка','Walk')+'</button>':'')+'</div>'
   +(volume?`<div class="space-orbit" tabindex="0" aria-label="${t('Вращение мышью или стрелками','Rotate with pointer or arrows')}"></div>
     <div class="space-view-tools"></div>`:
    (c.activity?activityDiagram(plan,t):diagram(plan,mode,supply,heat,opt,t,through))+'<small>'+footer+'</small>');
  if(volume){
   if(!(state.camera in cameras()))state.camera='orbit';
   const host=view.querySelector('.space-orbit');
   if(preview){
    tools(false);
    preview.resume(host);
   }else{
    // Auxiliary poses and handles exist only after the assembly is attached.
    // Paint the camera strip from that assembly, including on deep links.
    preview=runtime.attachSpaceView(stage,host,plan,state,t,prepare);
    tools();
   }
  }
 }
 panel.onkeydown=event=>{
  if(event.key==='Enter'&&event.target.matches('input[type=number]')){
   event.preventDefault();event.target.blur();
  }
 };
 function setShell(name,value){
  const {stage,config}=read(),current=spaceSettings(config.space);
  const next=name==='cover'?switchCover(current,value):{...current,[name]:value};
  if(name==='cover'){
   state={camera:value==='panels'?'orbit':'outside'};
   if(mode!=='plan')mode='volume';
  }
  opt=spaceSettings(name==='windows'&&value==='manual'?current:next);
  save(opt,name==='windows'?value:null);
  if(!active&&stage){
   stage.homeDirty=true;
   if(opt.cover==='panels')stage.setGlazing(manualGlass());
  }
  refresh();
 }
 panel.onchange=event=>{
  if(away)read().stage?.exitInterior();
  const {name,value}=event.target;
  if(name==='windows'||name==='cover'){setShell(name,value);return}
  if(['poolAir','poolRH','poolSurface'].includes(name)){
   const raw=event.target.valueAsNumber;
   if(!Number.isFinite(raw)&&name!=='poolSurface'){event.target.value=opt[name];return}
   const next=spaceSettings({...opt,[name]:raw});
   if(next[name]===opt[name]){event.target.value=opt[name]??'';return}
   opt=next;save(opt);
   event.target.value=opt[name]??'';
   updateMoisture(panel,opt,t);
   panel.querySelector('[data-undo]').disabled=document.querySelector('#undo').disabled;
   return;
  }
  if(rates.has(name)&&plan.canopy){
   opt=spaceSettings({...opt,[name]:Number(value)});
   event.target.value=opt[name]||'';
   save(opt);
   panel.querySelector('[data-tent-total]').textContent=tentPrice(plan.canopy,opt,t);
   panel.querySelector('[data-undo]').disabled=document.querySelector('#undo').disabled;
   return;
  }
  if(name==='through'){through=value;render()}
  else{
   const next=name==='style'?changeStyle(opt,value):{...opt,[name]:typeof opt[name]==='boolean'?value==='true':typeof opt[name]==='string'?value:Number(value)};
   if(['purpose','poolMode','screens','places','trellis'].includes(name)){
    next.variant=0;
    if(name==='purpose'&&value==='home'){
     next.cover='panels';
     if(opt.panelLayout)Object.assign(next,switchCover(opt,'panels'));
    }
    if(name==='purpose'||name==='poolMode'){
     if(next.purpose==='pool')next.cover='panels';
     state={camera:next.purpose==='pool'?'use-pool':next.cover==='panels'?'orbit':'outside'};
     if(mode!=='plan')mode='volume';
    }
   }
   if(name==='style'||name==='sofaTone'){
    state={camera:next.purpose==='home'?'living':next.purpose==='pool'?'use-pool':state.camera};
    if(name==='style'&&(next.loungeMode!==opt.loungeMode||next.railMode!==opt.railMode||next.storageMode!==opt.storageMode))next.variant=0;
   }
   if(['storageMode','loungeMode','railMode','boiler'].includes(name)){
    const nextView={storageMode:'wardrobe',loungeMode:'living',railMode:'orbit',boiler:value==='wood'?'stove':'boiler'};
    state={camera:nextView[name],pantry:nextView[name]==='boiler'};
    mode='volume';
   }
   if(name==='cinema'){
    state={camera:next.cinema?'cinema':'living',project:next.cinema};
    mode='volume';
   }
   if(['level','width','seed','people','guests','second','bath','cinema','storageMode','loungeMode','railMode','boiler'].includes(name))next.variant=0;
   opt=spaceSettings(next);save(opt);
   if(['purpose','poolMode','poolDepth','screens','places','trellis','planting','level','width','variant','seed','people','guests','days','climate','waterSource','water','second','bath','style','lining','sofaTone','fittings','cinema','boiler','storageMode','loungeMode','railMode','supply','heat'].includes(name))refresh();else render();
  }
  panel.querySelector('[name="'+name+'"]')?.focus({preventScroll:true});
 };
 panel.onclick=async({target})=>{
  if((busy||framePending)&&target.closest(decisions))return;
  if(away)read().stage?.exitInterior();
  if(target.hasAttribute('data-retry')){refresh();return}
  if(target.hasAttribute('data-mix')){
   const id=target.dataset.mix,arr=opt.mix;
   save(spaceSettings({...opt,mix:arr.includes(id)?arr.filter(q=>q!==id):[...arr,id],variant:0}));
   refresh();panel.querySelector('[data-mix="'+id+'"]')?.focus({preventScroll:true});
   return;
  }
  if(target.hasAttribute('data-canopy')&&plan?.canopy){
   const url=URL.createObjectURL(new Blob([canopyCSV(plan.canopy,opt,t)],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;
   a.download='GeoSatva-'+opt.cover+'-'+plan.seed+'.csv';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
   return;
  }
  if(target.hasAttribute('data-kit')&&plan?.best){
   const csv=assemblyCSV(plan,document.documentElement.lang==='en');
   const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;
   a.download='GeoSatva-kit-'+opt.seed+'-'+opt.variant+'.csv';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
   return;
  }
  if(target.hasAttribute('data-sheet')&&plan?.best){
   const room=plan,variant=opt.variant,en=document.documentElement.lang==='en';
   const sheet=await import('./space-sheet.js').catch(()=>null);
   if(!sheet){
    target.textContent=t('Повторить загрузку SVG','Retry SVG download');
    return;
   }
   const svg=sheet.moduleSheet(room,en);
   const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
   const a=document.createElement('a');
   a.download='GeoSatva-modules-'+room.seed+'-'+variant+'.svg';
   a.href=url;a.click();
   setTimeout(()=>URL.revokeObjectURL(url),2000);
   return;
  }
  if(target.closest('[data-undo]')){
   restoreUndo=true;document.querySelector('#undo').click();
   return;
  }
  if(target.closest('[data-generate]')){
   let seed=randomSeed();if(seed===opt.seed)seed++;
   save({...opt,seed,variant:0});refresh();panel.querySelector('[data-generate]').focus({preventScroll:true});
  }
  if(target.hasAttribute('data-search')){toggleSearch();return}
  if(target.hasAttribute('data-apply')){
   const {result}=search;
   if(!result||result.error)return;
   const change=target.dataset.apply==='1';
   const {seed,variant,skirt}=change?result.shell:result.interior;
   if(change)reshape({...opt,seed,variant},skirt);
   else{save({...opt,seed,variant});refresh()}
  }
 };
 function switchMode(next,source){
  if(mode===next)return;
  mode=next;
  const focus=()=>view.querySelector(source)?.focus({preventScroll:true});
  if(next==='volume'&&!preview){
   refresh();
   const job=pending;
   if(job)return job.ready.then(()=>{if(active&&mode===next&&!busy&&!away)focus()});
  }else render();
  motion?.reveal(mode==='volume'?read().stage?.c:view.querySelector('svg:not(.icon)'));
  focus();
  if(mode==='resources'||mode==='air')panel.closest('#scrollPanel').scrollTop=0;
 }
 function switchCamera(next,compact=false){
  if(!preview||busy||framePending)return;
  const changed=next!==state.camera;
  preview.camera(next);
  if(changed)motion?.reveal();
  tools();
  if(compact)toolbar.focusChoice();
  else view.querySelector('.space-orbit').focus({preventScroll:true});
 }
 view.onchange=({target})=>{
  if(target.matches('[data-view-choice]'))switchMode(target.value,'[data-view-choice]');
  if(target.matches('[data-camera-choice]'))switchCamera(target.value,true);
 };
 view.onclick=({target})=>{
  target=target.closest('button');
  if(!target)return;
  const k=target.dataset.mode;
  if(k)switchMode(k,'[data-mode="'+k+'"]');
  else if(target.dataset.camera)switchCamera(target.dataset.camera);
  else if(target.closest('[data-visit]'))visit();
  else if(target.hasAttribute('data-island')){
   const room=state.camera==='use-garden'?plan:plan.annex;
   const count=room.best.items.filter(q=>q.kind==='station'&&q.purpose==='garden').length;
   state.island=((state.island??0)+1)%count;
   preview.camera(state.camera);tools();toolbar.focus('[data-island]');
  }
  else if(target.hasAttribute('data-lift')||target.hasAttribute('data-advance')){
   const annex=state.camera==='annex-bridges';
   const g=(annex?plan.annex:plan).best.gantry;
   const current=state.gardenSlot??0,advance=target.hasAttribute('data-advance');
   if(advance){
    state.gardenSlot=(current+1)%g.trays.length;
    preview.camera(state.camera);
   }else{
    state.lift=state.lift?0:(annex?-1:1)*(current+1);
    preview.adjust();
   }
   tools();toolbar.focus(advance?'[data-advance]':'[data-lift]');
  }
  else if(target.hasAttribute('data-sidebar'))document.querySelector('#showPanel').click();
  else if(target.hasAttribute('data-layer')){state.lower=!state.lower;preview.camera('orbit');tools();toolbar.focus('[data-layer]')}
  else if(target.hasAttribute('data-area')){
   state.area=state.area===target.dataset.area?'':target.dataset.area;
   if(plan.best.familyBath&&['wc','shower'].includes(state.area))state[state.area]=true;
   state.mirror=false;preview.camera(state.camera);motion?.reveal();tools();
   toolbar.focus('[data-area="'+target.dataset.area+'"]');
  }
  else if(target.matches('[data-washroom-open],[data-sauna-closed],[data-cassette],[data-utility-left],[data-utility-right],[data-laundry-left],[data-laundry-right],[data-table],[data-chest],[data-partition],[data-shade],[data-overhead],[data-tent],[data-chairs],[data-mirror],[data-door],[data-wc],[data-shower],[data-kitchen],[data-pantry],[data-night],[data-drawer],[data-inspect],[data-project],[data-tray],[data-left],[data-right],[data-fridge]')){
   const key=Object.keys(target.dataset)[0];
   const inspecting=state.inspect||state.area;
   if(key==='inspect')state.inspect=!state.inspect;
   else roomAction(state,key);
   if(key==='cassette'){
    state.pantry=heatCassettePlan(plan)?.kind==='cabinet';
    state.area='cassette';preview.camera('boiler',true);
   }else if(key==='chest'||state.area==='chest'){
    state.area=state.chest?'chest':'';
    preview.camera(state.camera,true);
   }else if(key==='shade'&&state.camera==='sleep'&&preview.hasView('pillow')){
    state.area='pillow';
    preview.camera('sleep',true);
   }else if(key==='overhead'){
    state.area=state.overhead?'overhead':'';
    preview.camera(state.camera,true);
   }else if(inspecting||key==='inspect'||key==='mirror')preview.camera(state.camera,true);
   else preview.adjust();
   tools();
   toolbar.focus('[data-'+key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+']');
  }
  else if(target.hasAttribute('data-home')){
   preview.reset();tools();toolbar.focus('[data-home]');
  }
 };
 return {refresh,preparePlacement,glazing,syncHome,canopyStudy,setShell,get busy(){return busy},get failed(){return failed},ready:()=>pending?.ready??read().stage?.shellOutlet?.ready,get active(){return active},
  get currentPlan(){return last?.model===read().model?last?.plan:null},
  startProject(camera,number){
   restoreUndo=false;search.stop();cancelLayout();retirePreview();toolbar.reset();
   state=projectView(camera,number);mode='volume';
   panel.innerHTML=projectPending(number,t);
   view.replaceChildren();
  },
  setFramePending(value){
   if(value===framePending)return;
   if(value&&!active)retirePreview();
   framePending=value;syncActivity();
   // An interrupted import or a cancelled joint search does not call
   // showFrame. Give a successful replacement the first chance to draw.
   if(!value&&active&&!view.childElementCount)queueMicrotask(()=>{
    if(active&&!away&&!framePending&&!busy&&!failed&&!view.childElementCount)refresh();
   });
  },
  restore(before){
   const next=spaceSettings(read().config.space),prior=spaceSettings(before);
   if(prior.purpose!==next.purpose||prior.cover!==next.cover){
    state={camera:next.cover==='panels'?'orbit':'outside'};
    if(mode!=='plan')mode='volume';
   }
   refresh();
  },
  suspend(){
   if(!active||busy||!plan?.best||!preview)return false;
   away=true;shared=preview.lend();view.hidden=true;
   return true;
  },
  resume(stage){
   if(!away)return;
   releaseHome(stage);shared=null;away=false;
   stage.planning=active;view.hidden=!active;preview?.reclaim();tools();
  },
  setActive(on){
   const {stage}=read();
   if(on&&pending?.outletOnly)cancelLayout();
   if(stage){stage.planning=on;stage.homeDirty=true;if(on)stage.shellOutlet?.dispose()}
   if(on===active)return;
   clearTimeout(expiry);
   active=on;view.hidden=!on;syncActivity();
   if(on){
    if(stage)releaseHome(stage);
    if(!panel.childElementCount)panel.innerHTML=projectPending(null,t);
    // showFrame refreshes after the new structure arrives. Never fit a
    // newly chosen template against the previous frame on the way in.
    if(!framePending)refresh();
   }else{
    restoreUndo=false;search.stop();
    toolbar.reset();
    if(preview&&!busy&&!failed&&!framePending){
     preview.park();
     expiry=setTimeout(retirePreview,12000);
    }else retirePreview();
    view.replaceChildren();
    // Keep a still-relevant window calculation for export.
    if(busy)refresh();
    else jobs.stop();
   }
  }
 };
}

function moduleNotes(plan,t){
 const c=plan.best,stock=podiumStock(plan);
 const mm=n=>Math.round(n*1000),span=q=>q.map(mm).join(' × '),m=c.sofa.modules;
 const boxes=c.wardrobe?.sections??[];
 const line=(name,value)=>'<div><span>'+name+'</span><b>'+value+'</b></div>';
 return '<details class="space-modules"><summary>'+t('Размеры модулей','Module sizes')+'</summary>'+
  (c.podium?line(t('Кассеты, 3 шт. · мм','Bays, 3 pcs · mm'),span([basePitch(c.sofa.width)-BASE.gap,BASE.depth,BASE.top]))+
   line(t('Настил и сиденья · мм','Base and seats · mm'),stock.levels.map(mm).join(' / '))+
   line(t('Стол · мм','Table · mm'),span(c.podium.table)):
   c.classic?line(t('Диван · мм','Sofa · mm'),span([c.sofa.width,.846]))+line(t('Высота сиденья · мм','Seat height · mm'),432):
  '<p>'+t('В миллиметрах, слева направо, если смотреть на диван. Ширина по осям и глубина с двух краёв.',
   'In mm, from left to right facing the sofa. Pitch and depth at each end.')+'</p>'+
  m.map((q,i)=>line(t('Секция ','Bay ')+(i+1),mm(q.width)+' · '+q.back.map(mm).join(' / '))).join('')+
  line(t('Ящик внутри','Drawer inside'),span(m[0].drawer)))+
  (c.sofaBed?line(t('Гостевое место','Guest bed'),'1920 × 850'):'')+
  boxes.map((q,i)=>line(t('Шкаф ','Wardrobe ')+(i+1),span([q.length,.655,q.height]))).join('')+
  '<p>'+t('Эскиз для примерки. Доборы размечаются по обшивке. Перед раскроем проверьте зазоры, крепёж и опоры.',
   'Study sizes. Scribe fillers to the lining. Check gaps, fixings and supports before cutting.')+'</p><button type="button" class="space-action" data-sheet>'+t('Скачать схему · SVG','Download drawing · SVG')+'</button></details>';
}
