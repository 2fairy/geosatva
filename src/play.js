import {acceptsInterior} from './hd6-layout.js';
import {projectExample} from './space-use.js';
import {retryAsset} from './asset-retry.js';
import {setupCatalogue} from './project-catalogue.js';
import {draftKey,readIntent,beginDraft} from './project-intent.js';
import {spaceSettings,shapeConfig} from './space-settings.js';
import {applyFinish,finishes} from './facade-finish.js';
import './tool-labels.js';
import {initStructural} from './structural-controls.js';
import {modelCode,programs,referenceVolume,seriesStep,targetVolume,volumeDesign,volumeSteps} from './volume-series.js';
import {frameMembers} from './frame-members.js';
import {frameAudit} from './frame-audit.js';
import {standingVolume,compensatedDimensions} from './volume-fit.js';
import {serviceBays} from './lower-belt.js';
import {withOpening} from './opening-model.js';
import {initAccessories} from './accessory-controls.js';
import {normalizeAccessories,galleryAccessories} from './accessory-state.js';
import {materialDefaults,woods,timberStudy,solidMeasure,woodDensity,boardEdge} from './timber.js';
import {bindLanguage, language, setLanguage, tr} from './locale.js';
import {domePicker,liveThumbnail} from './dome-picker.js';
import {orderedSteps} from './cell-steps.js';
import {areaControl,panelSizes} from './modular-shell.js';
import {lateral,spacing,setSpacing,preservesJoints} from './joint-position.js';
import {inspectBoard} from './board-inspector.js';
import {frameStudy} from './frame-study.js';
import {tubeSizes,profileEstimate} from './profile-estimate.js';
import {catalogDesign,exampleDesign,linkedShape,collection,switchCollection,gridLimit,panelLimit,hd6Limits} from './house-catalog.js';
import {findDesign,makeDesign} from './gallery.js';
import {layout,append, resizeCount, addWings, syncWings} from './composition.js';
import {groundGap} from './joint-focus.js';
import {makeDemo,newProject} from './design-state.js';
import {defaults,projectFile,restoreScene} from './project-file.js';
import {projectSession,createProjectShare,isProjectLink,readProjectLink,readProjectDocument} from './project-share.js';
import {defaultBearing} from './docking.js';
import {dist, season} from './geometry.js';
import {buildFrame,jointConflict} from './model.js';
import {findTrial,trialConfig} from './joint-trials.js';
import './ui-icons.js';
import {addHelp, refreshHelp} from './panel-help.js';
import {scene} from './ten-scenes.js';
import {footprintChange} from './footprint-change.js';
import {rebuild,autoTower} from './rebuild.js';

bindLanguage();
const $ = selector => document.querySelector(selector);
const format = (n, digits = 2) => Number.isFinite(n)
  ? n.toLocaleString(language === 'en' ? 'en-US' : 'ru-RU', {maximumFractionDigits: digits}) : '—';
const session=projectSession(location);
const {linkedCopy,launch}=session;
const demo=launch.get('demo');
const trial=findTrial(launch.get('trial'));
let openSeam=!!trial && launch.get('inspect')==='seam';
let openSill=demo==='branch'&&launch.get('inspect')==='sill';
const caseId=Number(launch.get('case'))-1;
const experiment=Number.isInteger(caseId)&&caseId>=0&&caseId<10;
const sample = experiment || !!trial || ['tower', 'pair', 'long', 'triple', 'joints', 'depth','bridge','blend','lantern','rain','catchment','side','twins','unequal','shifted','extend','rounded','low','close','mixed','branch','seat'].includes(demo);
const exampleId=launch.get('example');
const example=!sample&&projectExample(exampleId);
const shape=!sample&&!example&&linkedShape(launch.get('shape'));
let opening, intent;
try{if(!linkedCopy)intent=readIntent(sessionStorage,location.href)}catch{}
if(!shape&&!sample&&!example){
 const number=launch.get('fit'),mode=launch.get('catalogue');
 if(projectExample(number)){
  opening={number:Number(number),fit:true,confirm:intent==='fit'};
 }else if(['interior','project'].includes(mode))opening={fit:mode==='interior'};
}
let storageKey = shape?'gran-demo-shape-'+launch.get('shape'):example?'gran-demo-space-'+Number(exampleId):sample ? 'gran-demo-' + demo : draftKey;

let {c, active} = sample ? makeDemo(demo) : newProject();
if(example){
 c={...exampleDesign(example),space:spaceSettings(example.settings)};
 active=c.nodes[0].id;
}
if(shape){
 c={...shape,space:spaceSettings(projectExample('16').settings)};
 active=c.nodes[0].id;
}
if(experiment){c=scene(caseId);active=1}
if(trial){c=trialConfig(trial);active=c.nodes.find(n=>n.parent)?.id??1}
c.strictPanels=true;
let material = {...materialDefaults};
let exporting=false,exportMessage;
const tentActive=()=>!!c.space?.cover&&c.space.cover!=='panels';
let m, stage, frame = 0, selectedRail = null;
let structuralUI;
let waterView=['rain','catchment'].includes(demo);
const history = [];
c.stock = {...defaults, compensate: ['joints','depth','bridge','blend'].includes(demo), ...c.stock};
if(demo==='mixed'&&launch.get('roof')==='1'){
  c.nodes[0].h=3.2;c.nodes[1].depth=1;c.nodes[1].h=1.45;c.nodes[2].h=2.5;
  const next=rebuild(c);
  if(next){history.push(JSON.stringify({c,active,material}));c=next;active=1;$('#undo').disabled=false}
}
if(experiment&&launch.get('after')==='1'){
 const next=rebuild(c);
 if(next){history.push(JSON.stringify({c,active,material}));next.change=footprintChange(c,next);c=next;active=1;$('#undo').disabled=false}
}
// Never bootstrap a link from the recipient's project. Build off-thread,
// just like a file import, without auto-fitting a second, different frame.
let sharedFrame;
if(linkedCopy){
 const job={};
 try{
  $('#calculation').textContent=tr('Открываем проект…','Opening project…');
  const saved=await readProjectLink(location.hash);
  sharedFrame=await new Promise((resolve,reject)=>startProjectWorker(job,saved.c,resolve,reject));
  ({c,active,material}=saved);
 }catch{session.state='error'}
 finally{clearTimeout(job.timer);job.worker?.terminate()}
}
const defaultState = JSON.stringify({c, active, material});

try {
  if(!linkedCopy&&!sample&&!example&&!shape)({c,active,material}=restoreScene(JSON.parse(localStorage.getItem(storageKey))));
} catch {}

const node = () => c.nodes.find(n => n.id === active);
const stamp = () => JSON.stringify({c, active, material});
if(intent==='create'&&(example||shape)){
  try{
    if(beginDraft(localStorage,stamp())){
      storageKey=draftKey;
      window.history.replaceState(window.history.state,'',location.pathname+location.hash);
    }
  }catch{}
}
function store() {
  try { session.store(localStorage,storageKey,stamp); } catch {}
}
let refitModel=false, focusedLink=null, editingGlass=false;
// Face numbers are local to a grid. Never apply an old pick to a different subdivision.
function glassLayout(model){
  return JSON.stringify([model.parts.map(p=>[p.id,p.local.meshInfo?.template]),model.faces.length,
    model.strictPanels?.unified?.map(u=>[u.kind,u.template,u.panels])]);
}
function manualGlass(includeSaved=false){
  return (includeSaved||!c.glazing?.paused)&&m&&Array.isArray(c.glazing?.cells)&&c.glazing.layout===glassLayout(m)?new Set(c.glazing.cells):null;
}
function glassControls(){
  showService();
  const visible=!!stage?.filled&&!stage.walk&&!tentActive();
  const cover=$('#coverChoice'),windows=$('#windowChoice');
  cover.value=c.space?.cover??'panels';
  cover.parentElement.hidden=!tentActive()&&m?.parts.length!==1;
  windows.parentElement.hidden=tentActive()||!m||m.system==='hexa'&&m.parts.length>2||m.strictPanels?.complete===false;
  windows.querySelector('[value=manual]').hidden=!manualGlass(true);
  windows.value=manualGlass()?'manual':c.space?.windows??'day';
  $('#windowCount').textContent=spaceUI.busy?'…':'· '+(stage?.glassCells?.size??0);
  if(!visible)editingGlass=false;
  $('#glassTools').hidden=!visible;
  $('#canvas').classList.toggle('glass-edit',editingGlass);
  $('#editGlass').setAttribute('aria-pressed',String(editingGlass));
  $('#editGlass span').textContent=editingGlass?tr('Готово','Done')+' · '+(stage?.glassCells?.size??0):tr('Выбрать стёкла','Choose glass');
  $('#clearGlass').hidden=$('#autoGlass').hidden=!editingGlass;
  $('#autoGlass').title=tr('Вернуть автоматический подбор окон','Restore automatic glazing');
  $('#canvas').setAttribute('aria-label',stage?.walk?tr('Тяните для обзора · WASD для ходьбы · Esc для выхода'):editingGlass?
    tr('Нажмите ячейку, чтобы сменить стекло на графит или обратно.','Tap a cell to switch between glass and graphite.'):
    tr('Тяните, чтобы вращать. Нажмите на рейку, чтобы выбрать.'));
}
function changeGlass(cells){
  if(!editingGlass||pendingFrame()||pendingLayout())return;
  remember();
  if(cells)c.glazing={layout:glassLayout(m),cells:[...cells]};
  else delete c.glazing;
  stage.setGlazing(cells);
  valid=stamp();store();glassControls();
}
$('#editGlass').onclick=()=>{
  editingGlass=!editingGlass;
  if(editingGlass){
    stage.endPortPick();
    if(selectedRail!=null)select(active);
    if(mobile.matches)panel(false);
  }
  glassControls();
};
$('#clearGlass').onclick=()=>changeGlass(new Set());
$('#autoGlass').onclick=()=>changeGlass(null);
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&editingGlass){editingGlass=false;glassControls()}
});
function remember() {
  cancelDock();dockNote=null;fitNote=null;
  $('#resetNote').hidden=true;
  const s = stamp();
  if (history.at(-1) !== s) {
    history.push(s);
    if (history.length > 50) history.shift();
  }
  $('#growTop').setAttribute('aria-label',$('#growTop').title);
  $('#undo').disabled = !history.length;
}
$('#undo').onclick = () => {
  if(positionWorker){cancelPosition();return}
  if (!history.length) return;
  if(!$('#resetNote').hidden){refitModel=true;$('#resetNote').hidden=true}
  const previous=JSON.parse(history.pop());
  if(!pendingFrame()&&stage&&previous.active===active&&JSON.stringify(previous.c)===JSON.stringify(c)
      &&JSON.stringify({...previous.material,finish:undefined})===JSON.stringify({...material,finish:undefined})){
    material=previous.material;
    syncFinish();valid=stamp();store();stage.draw();
    $('#undo').disabled=!history.length;
    return;
  }
  if(!pendingFrame()&&stage&&JSON.stringify({...previous.c,glazing:undefined,space:undefined})===JSON.stringify({...c,glazing:undefined,space:undefined})
      &&previous.active===active&&JSON.stringify(previous.material)===JSON.stringify(material)){
    // Undoing a planting, seed or household edit cannot alter the timber
    // construction. Keep its identity so the fitted solutions stay valid.
    navigation.cancel();stage.exitInterior();
    const before=c,wasTent=tentActive();
    c=previous.c;
    $('#undo').disabled=!history.length;
    if(wasTent!==tentActive())showStudy();
    stage.homeDirty=true;
    if(!tentActive()&&(wasTent||before.space?.windows!==c.space?.windows||
      JSON.stringify(before.glazing)!==JSON.stringify(c.glazing)))stage.setGlazing(manualGlass());
    valid=stamp();store();glassControls();
    spaceUI.restore(before.space);
    if(!spaceUI.active&&tentActive())showTentSummary();
    exportState();
    return;
  }
  ({c, active, material} = previous);
  selectedRail = null;
  update();
  store();
};

// Clearing the model is one undoable edit. Preserve display preferences and
// other saved projects in localStorage. Explicit demo URLs still open their preset.
$('#resetModel').onclick=()=>{
  const base=newProject();
  base.c.stock={...defaults};base.c.strictPanels=true;
  const pristine={c:base.c,active:base.active,material:{...materialDefaults}};
  if(stamp()===JSON.stringify(pristine)){stage?.fit(true);return}
  remember();({c,active,material}=pristine);selectedRail=null;openSeam=false;refitModel=true;
  update();store();$('#resetNote').hidden=false;
};
const more=$('#moreActions'),actions=$('#panelActions');
const shareButton=$('#shareProject'),linkField=$('#projectLinkField'),projectLink=$('#projectLink');
let sharing=false;
function showActions(open,focus=false){
  actions.hidden=!open;
  if(!open){linkField.hidden=true;projectLink.value=''}
  more.setAttribute('aria-expanded',String(open));
  if(focus)more.focus({preventScroll:true});
}
more.onclick=()=>showActions(actions.hidden);
actions.addEventListener('click',e=>{
  if(e.target.closest('button'))showActions(false,true);
});
function closeOutside(e){
  if(!actions.hidden&&!actions.contains(e.target)&&!more.contains(e.target))showActions(false);
}
document.addEventListener('pointerdown',closeOutside);
document.addEventListener('focusin',closeOutside);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!actions.hidden){e.preventDefault();showActions(false,true)}
});
$('#restoreReset').onclick=()=>{$('#undo').click();more.focus()};

let restoreInspector=false;
function panel(open, focus = false) {
  // A deliberate panel choice during a walk takes precedence on exit.
  if(focus)restoreInspector=false;
  showActions(false);
  $('#panel').hidden = !open;
  $('#workspace').classList.toggle('folded', !open);
  $('#showPanel').hidden = open;
  $('#showPanel').setAttribute('aria-expanded', String(open));
  if(focus)(!open&&$('#spaceView:not([hidden]) [data-sidebar]')||$('#'+(open?'hidePanel':'showPanel'))).focus({preventScroll:true});
}
const mobile = matchMedia('(max-width:650px)');
panel(!mobile.matches);
if (['depth','bridge','blend','lantern','rain','catchment','side','twins','unequal','shifted','close','mixed','branch','seat'].includes(demo) || trial) {
  $('#formStage').open = false;
  $('#jointSettings').open = true;
}
// Returning from landscape should not collapse a mobile panel that the
// visitor had opened. A temporary hide during a walk isn't a preference.
const panelBySize=new Map([[false,true],[true,false]]);
mobile.addEventListener('change', () => {
  const narrow=mobile.matches;
  panelBySize.set(!narrow,restoreInspector||!$('#panel').hidden);
  const preferred=panelBySize.get(narrow);
  restoreInspector=!!stage?.walk&&preferred;
  panel(preferred&&!restoreInspector);
});
$('#showPanel').onclick = () => panel(true, true);
$('#hidePanel').onclick = () => panel(false, true);
const stages=[...document.querySelectorAll('details.stage')];
const tabs=[...$('#panelTabs').children],scrollPanel=$('#scrollPanel');
const groups=tabs.map(t=>document.getElementById(t.getAttribute('aria-controls')));
const positions=tabs.map(()=>0);
import {initSpace,prepareInterior,prepareShelter} from './space-ui.js';
import {workspaceVisit,viewTasks} from './editor-flow.js';
import {editorMotion} from './editor-motion.js';
const motion=editorMotion({label:$('#viewLoading'),ghost:$('#viewGhost'),canvas:$('#canvas'),
  read:()=>({config:c,active,model:m}),t:tr});
const displayLoading=motion.update;
const navigation=viewTasks(text=>displayLoading(text,'walk'));
scrollPanel.addEventListener('toggle',event=>{
  if(event.target.matches('details.stage'))motion.section(event.target);
},true);
let setModelView;
const spaceUI=initSpace({tr,read:()=>({model:m,stage,config:c}),initialCamera:example?.camera,initialProject:example&&Number(exampleId),
 manualGlass,
 visit:()=>visit('interior'),
 notify:displayLoading,motion,
 onBusy:value=>{
  if(!m)return;
  exportState();
  if(!value){
   if(tentActive()&&!spaceUI.active)showTentSummary();
   glassControls();
   if(spaceUI.failed&&!spaceUI.active)calculationNotice(()=>tr('Откройте интерьер и повторите расчёт.','Open Interior and retry.'));
  }
 },
 save:(value,windows)=>{
  const wasTent=tentActive();
  remember();c.space=value;
  if(windows&&manualGlass(true))c.glazing.paused=windows!=='manual';
  valid=stamp();store();glassControls();
  if(wasTent!==tentActive())showStudy();
  exportState();
 },
 reshape:(value,skirt)=>edit(()=>{
  c=shapeConfig(c,skirt);c.space=value;selectedRail=null;refitModel=true;
 })
});
for(const [id,key] of [['coverChoice','cover'],['windowChoice','windows']]){
 const field=$('#'+id);
 field.onchange=()=>{
  if(pendingFrame()){glassControls();return}
  navigation.cancel();
  stage?.exitInterior();
  spaceUI.setShell(key,field.value);
  glassControls();
 };
}
let activeTab=0;
const openProjects=$('#openProjects');
const catalogue=setupCatalogue({
 dialog:$('#projectGallery'),trigger:openProjects,t:tr,
 read:()=>{
  const size=m?.dim;
  const dimensions=size?[size.w,size.l,size.h].map(v=>format(v)).join(' × ')+tr(' м',' m'):'';
  return {design:c.design,plan:spaceUI.currentPlan,opt:spaceSettings(c.space),fit:spaceUI.active,
   parts:m?.parts.length??c.nodes.length,dimensions:[m?.system?.toUpperCase(),dimensions].filter(Boolean).join(' · ')};
 },
 prepare(number,signal){
  if(pendingFrame())return {problem:'busy'};
  return spaceUI.preparePlacement(projectExample(String(number)).settings,signal);
 },
 apply(number,placement){
  if(pendingFrame()||!placement.apply())return false;
  navigation.cancel();stage?.exitInterior();
  spaceUI.startProject(projectExample(String(number)).camera,number);
  const tab=$('#tab-space'),index=tabs.indexOf(tab);
  positions[index]=0;
  if(spaceUI.active)spaceUI.refresh();
  else switchTab(index,true);
  scrollPanel.scrollTop=0;
  queueMicrotask(()=>tab.focus({preventScroll:true}));
  return true;
 },
 choose(number){
  const project=projectExample(String(number));
  if(!project)return;
  navigation.cancel();stage?.exitInterior();
  spaceUI.startProject(project.camera,number);
  edit(()=>{
   const design=exampleDesign(project);
   c={...design,space:spaceSettings(project.settings),stock:c.stock,accessories:galleryAccessories(design.accessories,c.accessories)};
   active=c.nodes[0].id;selectedRail=focusedLink=null;refitModel=true;editingGlass=false;
   $('#jointSettings').open=false;$('#gallery').open=false;
  });
  positions.fill(0);
  scrollPanel.scrollTop=0;
  const spaceTab=$('#tab-space');
  switchTab(tabs.indexOf(spaceTab),true);
  spaceTab.focus({preventScroll:true});
 }
});
function switchTab(index, chooseView=false){
  if(index<0||index===activeTab)return;
  navigation.cancel();
  if(stage?.walk)stage.exitInterior();
  const leavingLayout=spaceUI.active;
  positions[activeTab]=scrollPanel.scrollTop;
  const direction=index-activeTab;
  activeTab=index;
  openProjects.hidden=!['tab-form','tab-space'].includes(tabs[index].id);
  $('#panelTabs').style.setProperty('--tab',index);
  tabs.forEach((t,i)=>{
    t.tabIndex=i===index?0:-1;
    t.setAttribute('aria-selected',String(i===index));
    groups[i].hidden=i!==index;
  });
  scrollPanel.scrollTop=positions[index];
  // Only a deliberate tab change chooses a view. Revealing a selected part
  // or expanding a section must preserve the user's camera.
  const planning=tabs[index].id==='tab-space';
  spaceUI.setActive(planning);
  catalogue.label();
  if(tentActive()&&!planning)showTentSummary();
  if(!planning&&stage){
    if(chooseView)setModelView?.(tabs[index].dataset.view==='surfaceView');
    else if(leavingLayout){stage.syncLandscape();stage.draw()}
  }
  motion.panel(groups[index],direction);
  if(!pendingFrame()&&!spaceUI.busy)motion.reveal();
  refreshHelp();
}
function showSection(section){
  switchTab(groups.indexOf(section.closest('[role=tabpanel]')));
  for(let parent=section;parent;parent=parent.parentElement?.closest('details'))parent.open=true;
}
tabs.forEach((t,i)=>{
  t.onclick=()=>switchTab(i,true);
  t.onkeydown=e=>{
    const next={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(next===undefined)return;
    e.preventDefault();switchTab(next,true);tabs[next].focus();
  };
});
function revealAnchor(){
 if(location.hash==='#share'){
  panel(true);showActions(true,true);return;
 }
 if(session.state==='error'){panel(true);return}
 const group=groups.findIndex(g=>linkedCopy?g.id==='group-house':'#'+g.id===location.hash);
 if(group>=0){
  panel(true);switchTab(group,true);
  if(['#group-form','#group-space'].includes(location.hash))scrollPanel.scrollTop=0;
  if(location.hash!=='#group-frame')return;
 }
 const target=location.hash==='#group-frame'?$('#structuralStage'):stages.find(d=>'#'+d.id===location.hash);if(target){panel(true);showSection(target);
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))}}
window.addEventListener('hashchange',()=>{
 // Pasting a different snapshot while already in the editor can be a
 // same-document navigation. A fresh session resets undo and storage.
 if(linkedCopy||isProjectLink(location.hash))location.reload();
 else revealAnchor();
});
revealAnchor();
for(const section of stages)section.addEventListener('toggle',()=>{
  if(!section.open||!section.getClientRects().length)return;
  // Reveal the expanded content with the smallest possible scroll.
  const top=section.getBoundingClientRect().top-scrollPanel.getBoundingClientRect().top;
  const overflow=top+section.offsetHeight-scrollPanel.clientHeight;
  scrollPanel.scrollTop+=Math.min(top,Math.max(0,overflow));
});

const controls = new Map();
// The native range owns pointer and keyboard interaction. Exact input is for
// dimensions and other continuous values, while discrete controls show an output.
function groupCaption(label){
  const caption=document.createElement('span');
  caption.className='slider-caption';
  label.before(caption);
  caption.append(label);
}
function slider(id, parent, label, options) {
  const {min, max, step = 1, unit: unitKey = '', exact = true, read, write, describe, quick, live = false} = options;
  let unit = tr(unitKey);
  const wrap = document.createElement('div');
  wrap.className = 'slider';
  wrap.innerHTML = '<div class="fieldline"><label for="r-' + id + '">' + label + '</label><span class="val">'
    + (exact ? '<input id="n-' + id + '" type="number" step="any"><em>' + unit + '</em>'
      : '<output id="n-' + id + '" for="r-' + id + '"></output>')
    + '</span></div><input id="r-' + id + '" type="range">';
  $(parent).append(wrap);
  const number = wrap.querySelector('#n-' + id), range = wrap.querySelector('input[type=range]');
  const name = wrap.querySelector('label');
  groupCaption(name);
  const help = addHelp(id, name);
  range.step = step;
  let dragging = false, deferred = false, lastPreview = 0;

  function sync() {
    const value = read(), low = Math.round((typeof min === 'function' ? min() : min) * 1e9) / 1e9;
    const upper = typeof max === 'function' ? max() : max;
    // Keep an imported or precisely typed value in view and the range on its step grid.
    const high = Math.round((low + Math.max(1, Math.ceil((Math.max(upper, value) - low) / step - 1e-8)) * step) * 1e9) / 1e9;
    unit = tr(unitKey);
    if (exact) wrap.querySelector('em').textContent = unit;
    const caption = describe ? describe(value) : format(value, 3) + (unit === '°' ? unit : unit ? ' ' + unit : '');
    const currentLabel = tr(typeof options.label === 'function' ? options.label() : label);
    name.textContent = currentLabel;
    help?.();
    range.min = low;
    range.max = high;
    range.value = value;
    range.style.setProperty('--fill', 100 * (Number(range.value) - low) / (high - low) + '%');
    range.setAttribute('aria-valuetext', caption);
    if (exact) {
      number.min = low;
      number.max = options.exactMax?.() ?? high;
      if(options.openRange){number.removeAttribute('min');number.removeAttribute('max')}
      number.setAttribute('aria-label', currentLabel + tr(', точное значение', ', exact value') + (unit ? ', ' + unit : ''));
      number.value = Math.round(value * 1e6) / 1e6;
    } else number.textContent = caption;
  }
  function apply(value) {
    write(value);
    if (quick) { sync(); renderRailDetails(); showStudy(false); if(!pendingFrame())valid=stamp(); }
    else if (dragging && live) {
      const now = performance.now();
      deferred = true;
      sync();
      if (now - lastPreview > 100) {
        lastPreview = now;
        update();
      }
    } else if (dragging && (m?.edges.length > 450 || c.nodes.length > 3)) {
      deferred = true;
      sync();
    } else update();
  }
  if(['cellArea','skirt','lowerCut','serviceHeight'].includes(id)){
    if(id==='cellArea')range.setAttribute('aria-describedby','cellSummary');
    number.step=step;
    // A pointer drag previews the limit immediately. Rebuild complex joints
    // only on release, and keep one undo entry per gesture.
    const commit=value=>{
      if(value!==read()||(id==='cellArea'&&positionWorker?.area))write(value);
      else sync()
    };
    range.oninput=()=>{
      const value=range.valueAsNumber;
      number.value=value;
      range.style.setProperty('--fill',100*(value-range.min)/(range.max-range.min)+'%');
      range.setAttribute('aria-valuetext',format(value)+' '+unit);
    };
    range.onchange=()=>commit(range.valueAsNumber);
    range.onpointercancel=sync;
    number.onchange=()=>{
      if(!number.validity.valid||!Number.isFinite(number.valueAsNumber)){number.reportValidity();sync();return}
      commit(number.valueAsNumber)
    };
    controls.set(id,sync);
    return
  }
  if(id==='spacing' || jointKeys[id]){
    if(id==='spacing')for(const input of [range,number])input.setAttribute('aria-describedby','spacingHint');
    range.onkeydown=e=>{if(e.key==='Escape'){cancelPosition();sync()}};
    number.oninput=()=>{if(positionWorker||queuedPosition){const draft=number.value;cancelPosition();number.value=draft}};
    const preview=()=>{
      const value=range.valueAsNumber;
      cancelPosition();
      range.value=value;
      number.value=value;
      range.setAttribute('aria-valuetext',format(value,3)+' '+unit);
      range.style.setProperty('--fill',100*(value-range.min)/(range.max-range.min)+'%');
    };
    range.oninput=preview;
    range.onchange=()=>checkJointPosition(jointNode(),jointKeys[id],range.valueAsNumber);
    range.onpointercancel=()=>{cancelPosition();sync()};
    number.onchange=()=>{
      if(!Number.isFinite(number.valueAsNumber)||!number.validity.valid){
        number.reportValidity();sync();return;
      }
      const value=number.valueAsNumber;
      cancelPosition();
      number.value=value;
      checkJointPosition(jointNode(),jointKeys[id],value);
    };
    controls.set(id,sync);
    return;
  }
  range.onpointerdown = () => {
    remember();
    dragging = true;
    const cleanup = new AbortController();
    const finish = () => {
      cleanup.abort();
      dragging = false;
      if (deferred) {
        deferred = false;
        update();
        store();
      }
    };
    for (const type of ['pointerup', 'pointercancel'])
      window.addEventListener(type, finish, {signal: cleanup.signal});
  };
  range.onkeydown = e => {
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) remember();
  };
  range.oninput = () => apply(+range.value);
  range.onchange = store;
  if (exact) number.onchange = () => {
    if (!Number.isFinite(number.valueAsNumber) || !number.validity.valid) {
      number.reportValidity();
      sync();
      return;
    }
    remember();
    apply(number.valueAsNumber);
    store();
  };
  controls.set(id, sync);
}

const linkedDiameter=()=>c.nodes.length===1 && node().linkedDiameter===true && node().w===node().l;
const writeNode = k => value => {
  const part=node();
  if(k==='w'&&linkedDiameter())part.l=value;
  part[k]=value;
  delete part.fitGrid;
  if(k!=='h')delete part.fitSeat;
  syncWings(c,part);
};
$('#linkDiameter').onclick=()=>edit(()=>{
  const part=node();
  part.linkedDiameter=!linkedDiameter();
  if(part.linkedDiameter){
    part.l=part.w;
    part.extendMiddle=false;part.systemMiddle=false;
    delete part.fitGrid;
  }
});
const sideNodes = () => c.nodes.filter(n => n.parent);
const jointNode = () => sideNodes().find(n => n.id===focusedLink && (n.parent===active||n.id===active)) ?? sideNodes().find(n => n.id === active)
  ?? sideNodes().find(n => n.parent === active) ?? sideNodes()[0];
const jointPart = () => m?.parts.find(p => p.id === jointNode()?.id);
const travelRange = k => Math.max(6, jointNode()?.w??0, jointNode()?.l??0, Math.abs(jointNode()?.[k]??0));
const bearing = () => jointNode()?.bearing ?? defaultBearing[jointNode()?.dir] ?? 0;
const jointKeys={bearing:'bearing',depthOffset:'depth',shiftX:'shiftX',shiftZ:'shiftZ'};
let positionWorker=null,fitNote=null,queuedPosition=null;
function applyFit(request,adjusted,id){
  const raised=adjusted.nodes.find((n,i)=>n.h!==request.nodes[i].h);
  const read=config=>raised?config.nodes.find(n=>n.id===raised.id).h:
    id==null?spacing(config):config.nodes.find(n=>n.id===id).depth;
  const from=read(request),to=read(adjusted);
  const label=()=>raised?tr('Высота купола '+raised.id,'Dome '+raised.id+' height'):
    id==null?tr('Расстояние','Spacing'):tr('Глубина','Depth');
  c=adjusted;
  fitNote={key:JSON.stringify(c),text:()=>label()+' · '+format(from,3)+' → '+format(to,3)+tr(' м')};
}
const noFit=()=>tr('Рядом стык не найден. Сохранены прежние настройки.','No nearby joint found. Previous settings kept.');
function cancelPosition(){
  if(queuedPosition){queuedPosition=null;sync()}
  if(!positionWorker)return;
  clearTimeout(positionWorker.timer);
  positionWorker.worker?.terminate();
  if(positionWorker.area)$('#cellPending').hidden=true;
  positionWorker=null;
  sync();
  exportState();
}
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelPosition()});
function checkJointPosition(joint,key,value){
  cancelPosition();
  if(seamWorker&&!dockWorker){
    // A size edit may still be fitting the shell. Apply the latest committed
    // distance to its settled result, without discarding either edit.
    queuedPosition={joint,key,value};
    return;
  }
  if(!m || frame || dockWorker){
    sync();calculationNotice('Дождитесь окончания расчёта.');return;
  }
  const candidate=structuredClone(c);
  delete candidate.change;
  const area=key==='maxCellArea';
  if(area)applyCellArea(candidate,value);
  else if(!key)setSpacing(candidate,value);
  else {
    const next=candidate.nodes.find(n=>n.id===joint?.id);
    if(!next){sync();return}
    if(key==='center')next.shiftX=next.shiftZ=next.offset=0;
    else next[key]=value;
    syncWings(candidate,next);
  }
  if(area?gridLimit(c)===value:JSON.stringify(candidate.nodes)===JSON.stringify(c.nodes)){sync();return}
  const base=stamp();
  if(!key||key==='depth'){
    const control=key?'depthOffset':'spacing';
    const slider=$('#r-'+control);
    slider.value=value;
    slider.oninput();
    $('#n-'+control).value=value;
  }
  const job=positionWorker={area};
  if(area){
    $('#cellPending').hidden=false;
    $('#r-cellArea').value=value;
    $('#r-cellArea').oninput();
  }
  $('#undo').disabled=false;
  exportState();
  const id=key==='depth'?joint.id:undefined;
  function finish(result,adjusted,unmatched){
    if(positionWorker!==job)return;
    cancelPosition();
    if(stamp()!==base)return;
    if(!result?.strictPanels || !Array.isArray(result.joints)){
      calculationNotice(area?'Не удалось проверить площадь. Сохранена прежняя сетка.':'Не удалось проверить стык. Положение не изменено.');return;
    }
    if(unmatched){calculationNotice(noFit);return}
    if(area&&(!preservesJoints(m,result)||!panelSizes(result.faces,candidate.maxCellArea).within)){
      calculationNotice('Для этой площади не удалось сохранить стык. Оставлена прежняя сетка.');return
    }
    if(!preservesJoints(m,result)){
      calculationNotice('Здесь стык разомкнётся. Оставлено прежнее положение.');return;
    }
    remember();
    if(adjusted)applyFit(candidate,adjusted,id);
    else c=candidate;
    if(area)selectedRail=null;
    valid=stamp();
    sync();
    showFrame(result,true);
    store();
    checkResult();
    if(adjusted)calculationNotice(fitNote.text);
  }
  job.timer=setTimeout(()=>{
    try{
      const worker=job.worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>finish(data.frame,data.adjusted,data.unmatched);
      worker.onerror=worker.onmessageerror=()=>finish(null);
      job.timer=setTimeout(()=>finish(null),120000);
      worker.postMessage({position:candidate,fit:!key||area||key==='depth',id});
    }catch{finish(null)}
  },100);
}
const writeJoint = k => value => { const n = jointNode(); if (n){n[k] = value;syncWings(c,n)} };

slider('count', '#compositionControls', 'Количество', {
  min: 1, max: 8, unit: '', exact: false, read: () => c.nodes.length,
  write: value => {
    $('#jointSettings').open=false;
    resizeCount(c, value);
    if (!node()) active = c.nodes.at(-1).id;
  }
});
const spacingLimit=()=>Math.ceil(Math.max(6,Math.abs(spacing(c)),...lateral(c).flatMap(n=>[n.w,n.l])));
slider('spacing','#compositionControls','Расстояние',{
  min:()=>-spacingLimit(),max:spacingLimit,step:.05,unit:'м',read:()=>spacing(c)
});
function applyCellArea(config,value){
  if(config.productionGrid){
    value=Math.min(panelLimit,value);
    config.customGrid=value!==panelLimit;
    if(!config.customGrid&&(config.system!=='hexa'||config.nodes.length>1))delete config.maxCellArea;
    else config.maxCellArea=value;
    return;
  }
  if((config.design==='hd6'||config.shellFamily==='hd6')&&config.system==='hexa')config.customGrid=value!==areaControl.initial;
  if(value===areaControl.initial)delete config.maxCellArea;
  else config.maxCellArea=value;
  for(const n of config.nodes){delete n.fitGrid;delete n.hostKey}
}
function setCellArea(value){
  if(c.nodes.length>1)return checkJointPosition(null,'maxCellArea',value);
  edit(()=>{applyCellArea(c,value);selectedRail=null})
}
slider('cellArea','#cellAreaSlider','Макс. площадь ячейки',{
  ...areaControl,max:()=>c.productionGrid?panelLimit:areaControl.max,unit:'м²',read:()=>gridLimit(c),write:setCellArea
});
const sizeRange=$('#r-cellSize'),limitDetails=$('#cellLimitDetails'),limitSlider=$('#cellAreaSlider');
groupCaption($('#cellSize label'));
addHelp('cellSize',$('#cellSize label'));
let gridKey,gridWorker,gridOptions,steps=[],gridTimer,gridDrag=false,gridSaved=false;
function previewSize(step){
  const caption=format(step.mean)+tr(' м²');
  $('#cellMean').textContent=caption;
  $('#cellSummary').textContent=tr('Ячеек ')+step.count;
  sizeRange.style.setProperty('--fill',100*sizeRange.valueAsNumber/sizeRange.max+'%');
  sizeRange.setAttribute('aria-valuetext',caption+' · '+$('#cellSummary').textContent);
}
function syncSizes(part,sizes){
  const single=c.nodes.length===1;
  const spec=single?{production:c.productionGrid,system:c.system,frontBay:part.frontBay,triaProfile:part.triaProfile,firstFloor:!!c.firstFloor,skirtHeight:m.skirtHeight,hd6Family:(c.design==='hd6'||c.shellFamily==='hd6')&&(c.system??'hexa')==='hexa',w:part.w,l:part.l,h:part.h,extendMiddle:!!part[middleKey()],
    shedCrown:part.roofSlope??(c.shedCrown===true),stock:c.stock}:null;
  const key=JSON.stringify(spec);
  if(key!==gridKey){
    gridKey=key;gridOptions=null;gridWorker?.terminate();gridWorker=null;
    clearTimeout(gridTimer);gridDrag=false;
    if(single){
      try{
        const worker=gridWorker=new Worker(new URL('./cell-worker.js',import.meta.url),{type:'module'});
        const finish=options=>{
          if(worker!==gridWorker)return;
          worker.terminate();gridWorker=null;gridOptions=options;
          if(m&&!frame)syncSizes(m.parts[0],panelSizes(m.faces,c.maxCellArea));
        };
        worker.onmessage=e=>finish(e.data);
        worker.onerror=()=>finish([]);
        worker.postMessage(spec);
      }catch{gridOptions=[]}
    }
  }
  const useSteps=single&&gridOptions?.length!==0;
  $('#cellSize').hidden=limitDetails.hidden=!useSteps;
  $('#r-cellArea').hidden=useSteps;
  const limitLabel=$('#cellAreaSlider label');
  limitLabel.htmlFor=useSteps?'n-cellArea':'r-cellArea';
  if(useSteps){
    if(limitSlider.parentElement!==limitDetails)limitDetails.append(limitSlider);
    const current={limit:gridLimit(c),count:m.faces.length,mean:sizes.meanArea};
    steps=orderedSteps(gridOptions??[],current);
    sizeRange.max=Math.max(1,steps.length-1);
    sizeRange.disabled=steps.length<2;
    sizeRange.value=steps.indexOf(current);
    previewSize(current);
    if(!gridOptions)$('#cellSummary').textContent+=tr(' · подбираем сетки…',' · finding grids…');
    else if(sizeRange.disabled)$('#cellSummary').textContent+=tr(' · одна сетка',' · one grid');
  }else{
    if(limitSlider.parentElement===limitDetails)$('#cellSize').after(limitSlider);
    $('#cellSummary').textContent=tr('Ячеек ')+m.faces.length+tr(' · в среднем ')+(m.faces.length?format(sizes.meanArea)+tr(' м²'):'—');
  }
}
function commitSize(){
  clearTimeout(gridTimer);
  const step=steps[sizeRange.valueAsNumber];
  if(!step||c.nodes.length!==1||sizeRange.disabled||step.limit===gridLimit(c))return;
  if(!gridDrag||!gridSaved)remember();
  gridSaved=true;
  delete c.change;applyCellArea(c,step.limit);selectedRail=null;
  update();store();
}
sizeRange.onpointerdown=()=>{gridDrag=true;gridSaved=false};
sizeRange.oninput=()=>{
  previewSize(steps[sizeRange.valueAsNumber]);
  clearTimeout(gridTimer);
  if(gridDrag)gridTimer=setTimeout(commitSize,120);
};
sizeRange.onchange=()=>{commitSize();gridDrag=false};
sizeRange.onpointerup=()=>{if(gridDrag)commitSize();gridDrag=false};
sizeRange.onpointercancel=()=>{gridDrag=false;clearTimeout(gridTimer);render()};
function referenceHint(){
  const referenceLabel=tr('Предел площади по умолчанию ','Default area limit ')+format(c.productionGrid?panelLimit:areaControl.initial)+tr(' м²');
  $('#resetCellArea').title=referenceLabel;
  $('#resetCellArea').setAttribute('aria-label',tr('Вернуть эталонную площадь. ')+referenceLabel);
}
$('#resetCellArea').onclick=()=>{
  const limit=c.productionGrid?panelLimit:areaControl.initial;
  if(positionWorker?.area||gridLimit(c)!==limit)setCellArea(limit)
};
for (const [k, label, max] of [['w', 'Ширина', 18], ['l', 'Длина', 22], ['h', 'Высота', 12]]) {
  slider(k, '#dimensions', label, {
    min: .1, max, exactMax: () => Math.max(1000, node()[k]),
    step: .05, unit: 'м', read: () => node()[k], write: writeNode(k),
    label:()=>k==='h'&&node().dir!=='top'?'Высота купола':k==='w'&&linkedDiameter()?'Диаметр':label
  });
}
slider('lowerCut','#baseDimensions','Срез снизу',{
  min:0,max:()=>Math.max(1,Math.min(1500,...c.nodes.filter(n=>n.dir!=='top').map(n=>Math.floor(n.h*1000)-1))),
  step:1,unit:'мм',read:()=>Math.round((c.cutHeight??0)*1000),
  write:mm=>edit(()=>{c.cutHeight=mm/1000;selectedRail=null;refitModel=true})
});
$('#autoSkirt').onchange=()=>edit(()=>{
  c.autoSkirt=$('#autoSkirt').checked;
  if(!c.autoSkirt&&m?.lowerBelt?.status==='raised')c.skirtHeight=m.skirtHeight;
  selectedRail=null;refitModel=true;
});
$('#firstFloor').onchange=()=>edit(()=>{
 if($('#firstFloor').checked){
  c.savedSkirtHeight=c.skirtHeight??0;
  c.skirtHeight=c.savedFloorHeight??Math.max(2.4,c.savedSkirtHeight);
  c.firstFloor=true;
 }else{
  c.savedFloorHeight=c.skirtHeight;
  c.skirtHeight=c.savedSkirtHeight??.403;
  c.firstFloor=false;
 }
 selectedRail=null;refitModel=true;
});
slider('skirt','#baseDimensions','Высота юбки',{
  label:()=>c.firstFloor?'Высота стен этажа':c.autoSkirt&&lateral(c).length?'Мин. высота юбки':'Высота юбки',
  min:()=>c.firstFloor?1000:0,max:3000,step:1,unit:'мм',read:()=>Math.round((c.skirtHeight??0)*1000),
  write:mm=>edit(()=>{c.skirtHeight=mm/1000;selectedRail=null;refitModel=true})
});
$('#r-skirt').closest('.slider').before($('#firstFloorField'));
slider('serviceHeight','#baseDimensions','Резерв под коммуникации',{
  min:0,max:3000,step:1,unit:'мм',read:()=>Math.round((c.serviceHeight??0)*1000),
  write:mm=>edit(()=>{c.serviceHeight=mm/1000})
});
function showService(){
 const note=$('#serviceInfo'),reserve=m?.lowerBelt?.reserve;
 note.hidden=!reserve;
 if(!reserve)return;
 const skip=new Set([...(stage?.entryPreview?.userData.entryCells??[]),...(stage?.glassCells??[])]);
 const bays=serviceBays(m,skip),count=bays.filter(q=>q.fit).length;
 note.classList.toggle('notice',!count);
 note.textContent=tr('Между рейками помещается в ','Fits between rails in ')+count+tr(' из ',' of ')+bays.length+
   tr(' целых глухих кассет. Максимум по высоте ',' intact opaque panels. Maximum height ')+Math.floor(Math.max(0,...bays.map(q=>q.free))*1000)+tr(' мм. Глубина и трасса не проверены.',' mm. Depth and routing unchecked.');
}
slider('bearing', '#jointAngle', 'Направление', {
  min: -180, max: 180, step: 5, unit: '°', read: bearing, write: writeJoint('bearing')
});
slider('depthOffset', '#jointDepth', 'Глубина', {
  min: () => -travelRange('depth'), max: () => travelRange('depth'), openRange:true,
  step: .05, unit: 'м', read: () => jointNode()?.depth ?? 0, write: writeJoint('depth'), live: true
});
slider('summit', '#jointVertical', 'Высота башни', {
  min:.1,max:12,step:.05,unit:'м',read:()=>jointNode()?.h??1,
  write:value=>{const n=jointNode();if(n?.dir==='top')n.h=value},live:true
});
for(const [axis,label] of [['shiftX','Влево / вправо'],['shiftZ','Вперёд / назад']]){
 slider(axis,'#jointOffset',label,{
  min:()=>-travelRange(axis),max:()=>travelRange(axis),openRange:true,step:.05,unit:'м',
  read:()=>jointNode()?.[axis]??0,write:writeJoint(axis),live:true
 })
}
$('#centerShift').onclick=()=>checkJointPosition(jointNode(),'center',0);
$('#wings').onclick=()=>edit(()=>{
 const wing=addWings(c,active);if(!wing)return;
 active=wing.id;focusedLink=null;selectedRail=null;refitModel=true;$('#jointSettings').open=false
});
for (const [k, label, min] of [['width', 'Ширина рейки', 20], ['depth', 'Глубина рейки', 10]]) {
  slider(k, '#stockControls', label, {
    min, max: 300, step: 1, unit: 'мм', read: () => c.stock[k], write: value => { c.stock[k] = value; c.engineering={...c.engineering,auto:false}; },
    label: k === 'depth' ? () => c.stock.compensate ? 'После скоса' : label : undefined
  });
}
const speciesPicker=$('#woodSpecies');
for(const key of Object.keys(woods))speciesPicker.add(new Option('',key));
speciesPicker.onchange=()=>{
  remember();
  material.species=speciesPicker.value;
  if(material.species!=='custom')material.density=woods[material.species][2];
  controls.get('density')();renderRailDetails();showStudy(false);store();
};
slider('density','#densityControls','Плотность при 12%',{
  min:100,max:1500,step:1,unit:'кг/м³',quick:true,read:()=>material.density,
  write:value=>{material.species=speciesPicker.value='custom';material.density=value}
});
for (const [k, parent, label, min, max, step, unit] of [
  ['from', '#moistureControls', 'При сборке', 5, 30, 1, '%'],
  ['to', '#moistureControls', 'В работе', 5, 30, 1, '%'],
  ['kw', '#coefficientControls', 'По ширине', 0, .8, .005, '%'],
  ['kt', '#coefficientControls', 'По глубине', 0, .8, .005, '%'],
  ['kl', '#coefficientControls', 'По длине', 0, .1, .001, '%']
]) {
  slider(k, parent, label, {min, max, step, unit, quick: true,
    read: () => material[k], write: value => { material[k] = value; }});
}

function edit(action) {
  remember();
  delete c.change;
  action();
  update();
  store();
}
$('#rebuild').onclick=()=>{
  const next=rebuild(c);
  if(!next){calculationNotice('Собрать замкнутую сетку не удалось.');$('#strictResult').textContent=tr('Сетка не замыкается. Форма сохранена.');return}
  next.change=footprintChange(c,next);
  edit(()=>{c=next;active=1;selectedRail=null;focusedLink=null;refitModel=true});
  $('#scrollPanel').scrollTop=0;
};
for(const size of tubeSizes)$('#tubeSize').add(new Option(size,size));
function showProfileComparison(){
  const size=material.tube?.size??tubeSizes[0],kind=material.tube?.kind??'steel';
  $('#tubeKind').value=kind;$('#tubeSize').value=size;
  if(!m)return;
  const p=profileEstimate(m.rails.rails,kind,size);
  const wood=timberStudy(openingModel(),material);
  $('#tubeStats').innerHTML=row(tr('Длина по осям','Axis length'),format(p.length,1)+tr(' м',' m'))
    +row(tr('Масса метра','Mass per metre'),format(p.perMetre,3)+tr(' кг/м',' kg/m'))
    +row(tr('Труба без узлов','Tube excl. joints'),'≈ '+format(p.mass,1)+tr(' кг',' kg'))
    +row(tr('Брус после запилов','Timber after cuts'),wood.missing?'—':'≈ '+format(wood.mass-wood.postMass,1)+tr(' кг',' kg'));
}
$('#tubeKind').onchange=$('#tubeSize').onchange=()=>{
  remember();
  material.tube={kind:$('#tubeKind').value,size:$('#tubeSize').value};
  showProfileComparison();valid=stamp();store();
};
$('#stockPreset').onchange = e => {
  if (e.target.value === 'custom') { $('#n-width').focus(); return; }
  edit(() => { [c.stock.width, c.stock.depth] = e.target.value.split(',').map(Number); c.engineering={...c.engineering,auto:false}; });
};
const middleKey=()=>!c.system||c.system==='hexa'?'extendMiddle':'systemMiddle';
$('#extendMiddle').onchange=e=>edit(()=>{node()[middleKey()]=e.target.checked;syncWings(c,node())});
$('#quarterPosts').onchange=e=>edit(()=>{node().quarterPosts=e.target.checked});
$('#shedCrown').onchange=e=>edit(()=>{c.shedCrown=e.target.checked;for(const n of c.nodes)delete n.roofSlope});
const syncAccessories=initAccessories({
  stage:()=>stage, getConfig:()=>c, slider, tr, glassControls, refreshSlider:id=>controls.get(id)?.(),
  commit:action=>{
    remember();
    action();
    showStudy();if(m)rails(m.parts.find(p=>p.id===active));
    valid=stamp();
    store();
  }
});

const structuralHost=$('#structuralStage');
structuralUI=initStructural({host:structuralHost,getConfig:()=>c,tr,
 commit:action=>{remember();action();store();if(m)structuralUI.update(m)},
 applyDepth:depth=>edit(()=>{c.stock.depth=depth;})});

for(const button of $('#systems').children){
  button.onclick=()=>{
    const system=button.dataset.system;
    if(system===(c.system??'hexa'))return;
    edit(()=>{
      const previous=c.system??'hexa';
      c.glassBySystem={...c.glassBySystem,[previous]:c.glazing};
      const step=seriesStep(c);
      c=step?selectVolumeDesign(system,step):{...switchCollection(c,system),...householdForShape()};
      if(!c.nodes.some(n=>n.id===active))active=c.nodes[0].id;

      c.glazing=c.glassBySystem[system];
      selectedRail=null;
      editingGlass=false;
      refitModel=true;
    });
  };
}
function syncSystems(){
  const system=c.system??'hexa',multiple=c.nodes.length>1;

  for(const button of $('#systems').children){
    button.setAttribute('aria-pressed',String(button.dataset.system===system));

  }
  for(const id of ['compositionControls','jointSettings','domeSelect'])$('#'+id).hidden=!multiple;
  const linked=linkedDiameter(),link=$('#linkDiameter');
  link.hidden=multiple;
  link.setAttribute('aria-pressed',String(linked));
  link.lastChild.textContent=linked?tr('Задать ширину и длину отдельно','Set width and length separately'):tr('Связать ширину и длину');
  $('#r-l').closest('.slider').hidden=linked;
  $('#extendMiddle').closest('label').hidden=linked||((c.design==='hd6'||c.shellFamily==='hd6')&&!multiple&&system==='hexa'&&!c.customGrid);
  $('#postOption').hidden=multiple;
}
function syncWaterView(){
  $('#waterView').checked=waterView;
  $('#waterKey').hidden=!waterView;
  stage?.setWaterView(waterView);
}
$('#waterView').onchange=e=>{waterView=e.target.checked;syncWaterView()};
$('#stockScale').onchange = e => edit(() => { c.stock.proportional = e.target.checked; });
$('#stockCompensate').onchange = e => edit(() => { c.stock.compensate = e.target.checked; });
function hexLengths(part) {
  let min = Infinity, max = 0;
  for (const {kind, p, id} of m.faces) if (id===part.id && kind === 'hex') {
    for (const [i, a] of p.entries()) {
      const length = dist(a, p[(i + 1) % p.length]);
      min = Math.min(min, length);
      max = Math.max(max, length);
    }
  }
  return {min, max};
}
function syncFinish(){
  const key=material.finish??'silver';
  $('#finishName').textContent=tr(finishes[key].label);
  for(const button of document.querySelectorAll('[data-finish]'))
    button.setAttribute('aria-pressed',String(button.dataset.finish===key));
  if(stage){stage.finish=key;applyFinish(stage)}
}
$('#facadeFinishes').onclick=e=>{
  const key=e.target.closest('[data-finish]')?.dataset.finish;
  if(!key||pendingFrame()||!stage)return;
  if(!stage.filled)$('#surfaceView').click();
  if(key===(material.finish??'silver'))return;
  remember();material.finish=key;syncFinish();valid=stamp();store();stage.draw();
};
function sync() {
  syncFinish();
  for(const option of speciesPicker.options)option.textContent=tr(...woods[option.value]);
  speciesPicker.value=material.species;
  for (const refresh of controls.values()) refresh();
  $('#r-spacing').closest('.slider').hidden=$('#spacingHint').hidden=!lateral(c).length;
  $('#autoSkirtField').hidden=!lateral(c).length;
  $('#autoSkirt').checked=!!c.autoSkirt;
  $('#firstFloor').checked=!!c.firstFloor;
  const hint=$('#spacingHint');
  hint.textContent=fitNote?.key===JSON.stringify(c)?fitNote.text():
    '';
  const side = sideNodes(), link = jointNode(), pickerForJoint = $('#jointSelect');
  for (const id of ['jointPicker', 'jointAngle', 'jointDepth', 'jointOffset']) $('#' + id).hidden = !link;
  $('#centerShift').hidden=!link||!(link.shiftX||link.shiftZ||link.offset);
  $('#wings').disabled=c.nodes.length>6;
  const vertical=link?.dir==='top';
  $('#jointVertical').hidden=!vertical;
  if(vertical)for(const id of ['jointAngle','jointDepth'])$('#'+id).hidden=true;
  for(const k of ['w','l'])for(const prefix of ['r-','n-'])$('#'+prefix+k).disabled=!!node().fitSeat;
  const links = side.map(n => [String(n.id), tr('Купола ') + n.parent + tr(' и ') + n.id]);
  if (links.length !== pickerForJoint.options.length || links.some(([id, label], i) =>
    pickerForJoint.options[i]?.value !== id || pickerForJoint.options[i]?.textContent !== label))
    pickerForJoint.replaceChildren(...links.map(([id, label]) => new Option(label, id)));
  if (link) pickerForJoint.value = link.id;
  $('#extendMiddle').checked=node()[middleKey()]===true;
  $('#quarterPosts').checked=node().quarterPosts===true;$('#postOption').hidden=c.nodes.length!==1;
  const crossSection = c.stock.width + ',' + c.stock.depth;
  $('#stockPreset').value = [...$('#stockPreset').options].some(opt => opt.value === crossSection) ? crossSection : 'custom';
  $('#stockScale').checked = c.stock.proportional;
  $('#stockCompensate').checked = c.stock.compensate;
  const occupied = c.nodes.some(n => n.parent === active && n.dir === 'top');
  $('#growLeft').disabled = $('#growRight').disabled = c.nodes.length >= 8;
  $('#growTop').disabled = occupied || c.nodes.length >= 8;
  $('#growTop').title = occupied ? tr('Здесь уже есть верхний купол') : tr('Добавить купол сверху');
  $('#growTop').setAttribute('aria-label',$('#growTop').title);
  $('#undo').disabled = !history.length;
  const selected=c.design==='hd6'&&c.system!=='hexa'?null:findDesign(c.design);
  const original=selected&&(c.productionGrid?catalogDesign:makeDesign)(c.design,c.system,c.nodes[0]);
  const changed=selected&&(['w','l','h'].some(key=>Math.abs(c.nodes[0][key]-original.nodes[0][key])>1e-6)||(c.skirtHeight??0)!==(original.skirtHeight??0)||!!c.cutHeight||!!c.customGrid||(c.design==='hd6'&&(c.nodes.length!==1||c.system!=='hexa')));
  const sizeStep=seriesStep(c);
  const item=collection(c.system).find(([id])=>id===c.design);
  const title=sizeStep?modelCode(c.system??'hexa',sizeStep):item?.[1]??tr(selected?.[1]??'Выбрать форму');
  $('#designName').textContent=title+(!sizeStep&&(changed||item?.[2])?tr(' · изменён',' · modified'):'');
  $('#gallery summary use').setAttribute('href','./assets/shapes.svg#'+(['satva','hd6','vaulted','family68','gallery11'].includes(selected?.[0])?'home':selected?.[0]??'home'));
  syncCatalog();
  syncDomePicker(m,active);
  syncSystems();
  syncAccessories();
}

const row = (label, value) => '<div class="row"><span>' + label + '</span><strong>' + value + '</strong></div>';
const mm = value => format(value, 1) + tr(' мм');
const degrees = value => format(value, 1) + '°';
const stockLabel = (width, depth) => format(width, 1) + ' × ' + format(depth, 1);
const issueLabel = {
  depth: 'скос исчерпал глубину',
  ends: 'зоны торцов встретились',
  'trimmed-section': 'запилы сошлись на верхней кромке',
  fold: 'крайний угол',
  faces: 'нет надёжной пары граней',
  parallel: 'соседние рейки слишком близки к параллельным'
};
function profileDiagram(rail) {
  const section = rail.section;
  if (!rail.solid?.valid || !section?.length) return '';
  const x = section.map(p => p[0]), y = section.map(p => p[1]);
  const scale = Math.min(196 / (Math.max(...x) - Math.min(...x)), 72 / (Math.max(...y) - Math.min(...y)));
  const cx = (Math.max(...x) + Math.min(...x)) / 2, cy = (Math.max(...y) + Math.min(...y)) / 2;
  const point=([a,b])=>[120+(a-cx)*scale,48-(b-cy)*scale].map(v=>v.toFixed(2)).join(',');
  const pts=section.map(point).join(' ');
  const seat=rail.bundle?(rail.loss-rail.bundle.width)/1000:0;
  const seams=rail.bundle?'<path d="M'+point([0,0])+' L'+point([0,seat])+' M'+point([Math.min(...x),seat])+' L'+point([Math.max(...x),seat])+'" stroke="#363636" fill="none"/>':'';
  const labels=rail.bundle?[[Math.min(...x)/2,seat/2],[Math.max(...x)/2,seat/2],[0,(Math.min(...y)+seat)/2]]
    .map((p,i)=>'<text transform="translate('+point(p)+')" y="3" text-anchor="middle" font-size="9">'+(i+1)+'</text>').join(''):'';
  return '<svg class="rail-profile" role="img" aria-label="'+tr('Сечение после скоса','Cross section after bevel')+'" viewBox="0 0 240 96">'
    + '<polygon points="' + pts + '" fill="#d4d4d4" stroke="#363636" stroke-width="1.5"/>'+seams+labels+'</svg>';
}
const auditCache=new WeakMap();
function inspected(model){
  if(!auditCache.has(model)){
    const audit=frameAudit(model);
    audit.byIndex=new Map(audit.rows.map(r=>[r.index,r]));
    auditCache.set(model,audit);
  }
  return auditCache.get(model);
}
function renderRailDetails() {
  const model=m&&openingModel(),rail=model&&frameMembers(model).get(selectedRail);
  $('#boardActions').hidden=!rail?.solid?.valid;
  $('#railDetails').textContent=$('#seasonStats').textContent='';
  if(!rail)return;
  const audit=inspected(model).byIndex.get(rail.index);
  const review=audit?.issues.length?'<small class="notice">'+audit.issues.join(' · ')+'</small>':'';
  const contacts=audit?row(tr('Контакты с деталями','Member contacts'),audit.contacts.length)+(audit.grounded?row(tr('Опирание на пол','Floor contact'),tr('Да','Yes')):''):'';
  if(rail.index<0||rail.original!=null){
    const volume=rail.volume??solidMeasure(rail.solid.surfaces).volume;
    $('#railDetails').innerHTML=review+row(tr('Деталь','Part'),rail.name??(tr('После выреза № ','Cut from #')+(rail.original+1)))
      +row(tr('Длина','Length'),mm(rail.stockLength))
      +row(tr('Габариты сечения','Section bounds'),stockLabel(rail.width,rail.depth)+tr(' мм'))
      +row(tr('Масса при сборке','Assembly mass'),'≈ '+format(volume*woodDensity(material),2)+tr(' кг'))+contacts;
    return;
  }
  const metrics = [
    row(tr('Длина по контуру'), mm(dist(rail.a, rail.b) * 1000)),
    row(tr('Сечение в модели'), stockLabel(rail.width, rail.depth) + tr(' мм')),
    row(tr('Излом граней','Face fold'), Number.isFinite(rail.fold)?degrees(Math.abs(rail.fold)) + (rail.fold < -.01 ? tr(' внутрь') : ''):'—'),
    row(tr('Продольный скос'), degrees(rail.bevel)),
    row(tr('Потеря глубины'), mm(rail.loss)),
    row(tr('Осталось'), mm(rail.remaining))
  ];
  if(rail.solid?.valid){
    const mass=rail.solid.pieces.reduce((total,p)=>total+solidMeasure(p).volume,0)*woodDensity(material);
    metrics.push(row(tr('Масса при сборке','Assembly mass'),'≈ '+format(mass,2)+tr(' кг')));
    const boards=rail.bundle?rail.solid.pieces:[rail.solid.surfaces];
    for(const [i,faces] of boards.entries()){
      const edge=boardEdge(faces,rail.frame.u);
      if(!edge)continue;
      const label=rail.bundle?[tr('Верх 1','Top 1'),tr('Верх 2','Top 2'),tr('Низ','Bottom')][i]:tr('Кромка','Edge');
      metrics.push(row(label+tr(' · PDF, А / Б',' · PDF, A / B'),degrees(edge.a)+' / '+degrees(edge.b)));
    }
  }
  if(rail.bundle){
    const {width,depth}=rail.bundle;
    metrics.splice(1,0,row(tr('Составная арка','Built-up arch'),'3 × ('+stockLabel(width,depth)+tr(' мм')+')'));
    metrics.push(row(tr('Нижняя деталь','Bottom member'),stockLabel(rail.width,depth)+tr(' мм')));
    if(rail.pieceLengths)metrics.push(row(tr('Длины деталей, мм','Piece lengths, mm'),rail.pieceLengths.map(n=>format(n,1)).join(' / ')));
    metrics.push('<small class="notice">'+tr('Крепление трёх деталей и нагрузка на арку не рассчитаны.','Fasteners and arch load capacity have not been calculated.')+'</small>');
  }else if(rail.edgewise)metrics.splice(1,0,row(tr('Брус на ребро','Stock on edge'),stockLabel(rail.depth,rail.width)+tr(' мм')));
  if(rail.solid?.sideContacts?.length){
    const area=rail.solid.sideContacts.reduce((sum,p)=>sum+p.contactArea,0);
    metrics.push(row(tr('Боковой контакт','Side contact'),format(area,0)+tr(' мм²',' mm²')));
  }
  if(rail.solid?.limitedSection)metrics.push(row(tr('Потеря ширины сверху'),mm(rail.solid.sectionWidthLoss)));
  const keys=new Set(rail.signature.split(','));
  const angles=new Map();
  for(const f of m.faces)if(keys.has(f.faceKey))angles.set(f.faceKey,Math.atan2(Math.hypot(f.n[0],f.n[2]),f.n[1])*180/Math.PI);
  if(angles.size)metrics.push(row(tr('Наклон смежных граней'),Array.from(angles.values(),degrees).join(' / ')));
  if (Number.isFinite(rail.stockLength)) metrics.splice(1, 0, row(rail.bundle?tr('Длина сборки','Assembly length'):tr('Длина рейки'), mm(rail.stockLength)));
  for (const [label, planes, contact] of [[tr('Торец А'), rail.solid?.endAPlanes,rail.solid?.endAContact], [tr('Торец Б'), rail.solid?.endBPlanes,rail.solid?.endBContact]]) {
    const cuts = planes?.map(plane => degrees(plane.cut));
    if (cuts?.length) {
      metrics.push(row(label+tr(' · от прямого реза',' · off square'),[...new Set(cuts)].join(' / ')));
      metrics.push(row(tr('К оси рейки','To rail axis'),[...new Set(planes.map(p=>degrees(90-p.cut)))].join(' / ')));
      if(planes.some(p=>p.butt))metrics.push(row(label,tr('В упор','Butt joint')));
    }
    if(Number.isFinite(contact?.contactRatio)) metrics.push(row(tr('Контакт · ')+label.toLowerCase(),format(contact.contactArea,0)+tr(' мм² · ')+format(contact.contactRatio*100,1)+'%'));
  }
  const problems = (rail.issues || []).map(issue => tr(issueLabel[issue])).filter(Boolean);
  if([rail.solid?.endAContact,rail.solid?.endBContact].some(end=>end?.contactArea===0))problems.push(tr('торец без площади контакта'));
  if(rail.noContact)problems.push(tr('граней торца без контакта · ')+rail.noContact);
  if (rail.clashes?.length) problems.push(tr('пересечения с рейками № ') + rail.clashes.slice(0, 5).map(i => i + 1).join(', '));
  if (rail.solid?.valid === false && !problems.length) problems.push(tr('не удалось построить тело рейки'));
  $('#railDetails').innerHTML = review + profileDiagram(rail) + metrics.join('') + contacts
    + ([rail.solid?.endAContact,rail.solid?.endBContact].some(end=>end?.contactArea>0)?tr('<small>Голубым показаны участки контакта выбранной рейки.</small>', '<small>Blue marks contact areas.</small>'):'')
    + (problems.length ? '<small class="notice">' + problems.join(' · ') + '</small>' : '')
    + (rail.solid?.groundCut ? tr('<small>Низ подрезан плоскостью пола.</small>', '<small>Base trimmed at floor level.</small>') : '');
  const delta = (n, k) => {
    const value = season(n, material.from, material.to, material[k]);
    return (value > 0 ? '+' : '') + format(value, 3) + tr(' мм');
  };
  if(rail.bundle){
    $('#seasonStats').textContent=tr('Для составной арки нужен расчёт каждой детали и креплений.','Check moisture movement for each member and its fasteners separately.');
    return;
  }
  $('#seasonStats').innerHTML = row(tr('Ширина'), delta(rail.width, rail.edgewise?'kt':'kw'))
    + row(tr('Глубина'), delta(rail.depth, rail.edgewise?'kw':'kt')) + row(tr('Длина'), delta(rail.stockLength ?? dist(rail.a, rail.b) * 1000, 'kl'));
}
function rails(part) {
  const summary = m.rails.summaries.byOwner[part.id], all = m.rails.rails;
  const model=openingModel(),members=frameMembers(model),audit=inspected(model);
  const visible=[...members.values()].filter(r=>r.owners.includes(part.id));
  const indices=visible.map(r=>r.index);
  if (!indices.includes(selectedRail)) selectedRail = null;
  const picker = $('#railSelect');
  const label=r=>{
    const prefix=audit.byIndex.get(r.index)?.issues.length?'⚠ ':'';
    if(r.index<0)return prefix+r.mark+' · '+r.name;
    const skirt=r.signature.includes('/skirt/');
    return prefix+(r.original!=null?tr('Подрезка № ','Cut #'):skirt?tr('Юбка № ','Skirt #'):r.seam?tr('Стык № '):tr('Ребро № '))+(r.index+1);
  };
  const options = [new Option(tr('Выбрать'), ''), ...visible.map(r=>new Option(label(r),r.index))];
  const issues=visible.filter(r=>audit.byIndex.get(r.index)?.issues.length);
  const next=$('#nextIssue');
  next.hidden=!issues.length;
  next.textContent=tr('Показать замечание','Review issue')+' · '+issues.length;
  next.onclick=()=>{const r=issues[(issues.findIndex(q=>q.index===selectedRail)+1)%issues.length];select(active,r.index);stage?.focusRail(r.index)};
  if (picker.options.length !== options.length || options.some((opt, i) =>
    opt.value !== picker.options[i]?.value || opt.text !== picker.options[i]?.text)) picker.replaceChildren(...options);
  picker.value = selectedRail ?? '';
  $('#worstRail').disabled = indices.length === 0;
  $('#stockValue').textContent = stockLabel(summary.width, summary.depth);
  const validation = m.rails.validation || {};
  const trouble = issues.length || summary.insufficient || validation.invalid || validation.clashes;
  $('#stockValue').classList.toggle('notice', !!trouble);
  const arch=all.find(r=>r.bundle&&r.owners.includes(part.id));
  $('#railChecks').innerHTML = row(tr('Проверено деталей','Members checked'),visible.length)
    +row(tr('С замечаниями','For review'),issues.length)+(arch?row(tr('Арка · три детали','Arch · three pieces'),stockLabel(arch.width,arch.depth)+tr(' мм')):'') + row(tr('Сечение купола'), stockLabel(summary.width, summary.depth) + tr(' мм'))
    + (c.stock.compensate && Number.isFinite(m.rails.effectiveDepth)
      ? row(tr('Глубина заготовки'), mm(m.rails.effectiveDepth)) : '')
    + row(tr('Макс. скос / потеря глубины'), degrees(summary.maxBevel) + ' / ' + mm(summary.maxLoss))
    + row(tr('Мин. остаток'), mm(summary.minRemaining))
    + (summary.insufficient ? tr('<small class="notice">Сечение или зазор у торцов требуют проверки у ', '<small class="notice">Check cross section or end gaps on ')
      + summary.insufficient + tr(' реек купола.</small>', ' rails.</small>') : '')
    + (validation.invalid || validation.clashes ? tr('<small class="notice">Ошибок реек во всей модели · ', '<small class="notice">Rail errors across model · ')
      + (validation.invalid || 0) + tr(', пересечений ') + (validation.clashes || 0) + '.</small>' : '')
    + (validation.noContact ? tr('<small class="notice">Торцы без перекрытия · ', '<small class="notice">Ends without overlap · ') + validation.noContact + '</small>' : '')
    + (validation.affectedSeams ? tr('<small class="notice">Проверьте рёбра стыка · ', '<small class="notice">Joint edges to check · ') + validation.affectedSeams + '</small>' : '');
  renderRailDetails();
}
// The site and household follow a resize. Face IDs and the position
// of a ranked option belong to the old subdivision.
function householdForShape(){
 return c.space?{space:{...c.space,variant:0,supply:'',heat:''}}:{};
}
function selectVolumeDesign(system,step){
 const next=volumeDesign(system,step);
 return {...next,...householdForShape(),accessories:c.accessories??next.accessories,stock:c.stock,glassBySystem:c.glassBySystem,
  serviceHeight:c.serviceHeight,autoSkirt:c.autoSkirt,...(c.firstFloor?{firstFloor:true,skirtHeight:c.skirtHeight,savedSkirtHeight:c.savedSkirtHeight,savedFloorHeight:c.savedFloorHeight}:{})};
}
function setVolumeStep(step){
 if(!volumeSteps.includes(step)||c.nodes.length!==1)return;
 const next=selectVolumeDesign(c.system??'hexa',step);
 edit(()=>{
  c=next;active=c.nodes[0].id;focusedLink=selectedRail=null;editingGlass=false;refitModel=true;
 });
}
$('#volumeStep').onchange=e=>setVolumeStep(Number(e.target.value));
for(const id of ['volumeDown','volumeUp'])$('#'+id).onclick=e=>setVolumeStep(Number(e.currentTarget.dataset.step));
function updateVolume(){
 const info=$('#standingVolume'),button=$('#matchVolume'),p=c.nodes[0],h=c.skirtHeight??0;
 const closed=m.strictPanels?.complete&&Number.isFinite(m.volume);
 const single=c.nodes.length===1;
 button.hidden=true;
 $('#volumeDetail').hidden=$('#volumeReadout').hidden=!closed;
 $('#volumeDetail summary').textContent=tr('Площадь по высоте','Area by headroom');
 $('#volumeChoice').hidden=!closed||!single;
 if(!closed)return;
 const space=standingVolume(m.faces),units=tr(' м³',' m³');
 $('#usableLabel').textContent=tr('Полезный объём','Usable volume');
 $('#grossLabel').textContent=tr('Общий объём','Gross volume');
 $('#usableValue').textContent=format(space.volume,1)+units;
 $('#grossValue').textContent=format(m.volume,1)+units;
 info.textContent=tr('Высота от 2,20 м','Headroom ≥ 2.20 m')+' · '+format(space.area,1)+tr(' м²',' m²')+' · '+format(space.volume/referenceVolume,2)+'× HD6';
 info.title=tr('По оболочке, без вычета каркаса и отделки.','Shell geometry before framing and finishes.');
 const current=seriesStep(c),select=$('#volumeStep');
 $('#highArea').textContent=tr('Высота от 3,80 м','Headroom ≥ 3.80 m')+' · '+format(standingVolume(m.faces,3.8).area,1)+tr(' м²',' m²');
 if(!single)return;
 $('#volumeLabel').textContent=tr('Размер по объёму','Size by volume');
 if(select.dataset.language!==language||select.dataset.family!==c.system||!select.options.length){
  select.dataset.family=c.system;
  select.replaceChildren(new Option(tr('Подобрать размер','Choose size'),''));
  select.options[0].disabled=true;
  for(const step of volumeSteps)select.add(new Option(modelCode(c.system??'hexa',step)+' · '+format(targetVolume(step),1)+units,step));
  select.dataset.language=language;
 }
 select.value=current??'';
 const prev=volumeSteps.findLast(i=>current?i<current:targetVolume(i)<space.volume-.25);
 const next=volumeSteps.find(i=>current?i>current:targetVolume(i)>space.volume+.25);
 for(const [id,value,label] of [['volumeDown',prev,tr('Меньше','Smaller')],['volumeUp',next,tr('Больше','Larger')]]){
  const control=$('#'+id);
  control.disabled=!value;control.dataset.step=value??'';
  control.title=label+(value?' · '+format(targetVolume(value),1)+units:'');
  control.setAttribute('aria-label',control.title);
 }
 if(current)return;
 if(!['tria','zome'].includes(c.system)||c.cutHeight||p.systemMiddle||p.h+h<=2.2)return;
 const matching=size=>['w','l','h'].every(k=>Math.abs(p[k]-size[k])<.00001);
 if(findDesign(c.design)&&matching(makeDesign(c.design,c.system).nodes[0]))return;
 if(c.volumeFit?.system===c.system&&matching(c.volumeFit))return;
 const bay=c.system==='tria'?(c.accessories?.openingWidth??1.04)+.42+2*(c.stock?.width??95)/1000+.02:undefined;
 let d;
 try{d=compensatedDimensions(c.system,{w:p.w,l:p.l,h:p.h+h},h,c.maxCellArea,bay)}catch{return}
 const size={w:d.w,l:d.l,h:d.h-h};
 if(matching(size))return;
 button.hidden=false;
 button.textContent=tr('Объём как у HEXA','Match HEXA volume')+' · '+[d.w,d.l,d.h].map(x=>format(x,2)).join(' × ')+tr(' м',' m');
 button.onclick=()=>edit(()=>{Object.assign(p,size);if(bay)p.frontBay=bay;c.volumeFit={...size,system:c.system};selectedRail=null;refitModel=true});
}
function render() {
  syncDomePicker(m,active);
  const part = m?.parts.find(p => p.id === active);
  if (!part) return;
  exportState();
  updateVolume();
  const sizes=panelSizes(m.faces,c.maxCellArea);
  syncSizes(part,sizes);
  $('#gridValue').textContent=tr('Ячеек ')+m.faces.length;
  const dimension=$('#panelSpan');
  dimension.hidden=sizes.maxSpan<=hd6Limits.maxSpan+1e-7;
  dimension.textContent=tr('Габарит ячейки ','Panel span ')+format(sizes.maxSpan,3)+tr(' м · у HD6 до ',' m · HD6 up to ')+format(hd6Limits.maxSpan,3)+tr(' м',' m');
  const exceeds=sizes.maxArea>hd6Limits.maxArea+1e-8;
  $('#cellWarning').hidden=!exceeds&&(sizes.within||c.productionGrid&&gridLimit(c)===panelLimit);
  $('#cellWarning').textContent=exceeds?tr('Крупнее HD6 · ','Larger than HD6 · ')+format(sizes.maxArea)+tr(' м². Уменьшите ячейки.',' m². Reduce cell size.'):tr('Превышен размер ячейки.','Cell size exceeded.');
  const strict=m.strictPanels,notice=$('#strictResult');
  $('#rebuild').hidden=!strict||strict.complete||m.parts.length<2;
  const reports=[];
  if(m.hd6Scale&&m.drainage?.counts.flatFaces)reports.push(tr('HD6 · Плоская верхняя кассета. Проверьте водоотвод.','HD6 · Flat crown panel. Check roof drainage.'));
  if(c.design==='hd6'&&!m.hd6)reports.push(tr('Изменённая геометрия HD6. Вход и основание пересчитаны.','Modified HD6 geometry. Entrance and base recalculated.'));
  const belt=m.lowerBelt,info=$('#beltInfo');
  info.hidden=!belt?.routes.length;
  if(!info.hidden){
    const reason={
      raised:tr('Подъём проверен по каркасу.','Lift verified against the frame.'),
      low:tr('Для прохода нужно добавить ','Estimated additional lift ')+Math.round(belt.extra*1000)+tr(' мм',' mm'),
      clear:tr('Просвет достаточен.','Headroom is sufficient.'),
      gap:tr('Между куполами разрыв.','Domes are separated.'),
      blocked:tr('Полоса перекрыта или выходит за контур. Измените стык.','Strip obstructed or outside the shell. Adjust the joint.'),
      incomplete:tr('Сначала замкните оболочку.','Close the shell first.'),
      limit:tr('Требуется юбка выше 3 м. Измените стык.','The lift exceeds 3 m. Adjust the joint.'),
      unverified:tr('Подъём не прошёл проверку каркаса. Измените стык.','Lift failed the frame check. Adjust the joint.'),
      unknown:tr('Проверить просвет не удалось.','Headroom could not be verified.')
    };
    info.textContent=tr('Юбка ','Skirt ')+Math.round(belt.actual*1000)+tr(' мм · ',' mm · ')+reason[belt.status];
  }
  const passage=m.joints.map(j=>j.passageClearance).filter(Boolean).sort((a,b)=>(a.height??0)-(b.height??0))[0];
  const passageInfo=$('#passageInfo');
  passageInfo.hidden=!passage;
  if(passage){
    const height=passage.height>0?format(Math.floor((passage.height+1e-8)*100)/100)+tr(' м',' m'):'—';
    passageInfo.classList.toggle('notice',!passage.ok);
    passageInfo.textContent=tr('Мин. высота прохода ','Min. headroom ')+height+tr(' · ширина ',' · width ')+format(passage.width)+tr(' м',' m')+
      (passage.ok?'':tr('. Цель 2,20 м.','. Target 2.20 m.'));
  }
  if(m.system!=='hexa'&&m.rails.validation.invalid)
    reports.push(tr('Не удалось построить реек — ','Unresolved rails — ')+m.rails.validation.invalid+tr('. Измените размеры или сетку.','. Adjust dimensions or grid size.'));
  if(c.nodes[1]?.fitSeat&&strict?.unified?.some(g=>g.kind==='strict-roof'))reports.push(tr('Основание башни ')+format(c.nodes[1].w)+' × '+format(c.nodes[1].l)+tr(' м · глубина рейки ')+format(m.rails.effectiveDepth,1)+tr(' мм.'));
  if(c.change)reports.push(tr('Площадь основания уменьшилась на ≈ ')+format(c.change.lost,1)+tr(' м², добавилось ≈ ')+format(c.change.gained,1)+tr(' м².'));
  if(!$('#rebuild').hidden)reports.push(tr('Общая крыша изменит основание и может убрать башню.'));
  if(strict&&!strict.complete)reports.push(tr('Оболочка открыта. Не закрыто ')+format(strict.missingArea)+tr(' м².'));
  for(const g of strict?.unified??[]){
    const delta=g.volumeChange??g.volumeFraction;
    const err=g.maxDeviation;
    if(g.kind==='strict-roof'){reports.push(tr('Башня на пятиугольном основании · ')+g.panels+tr(' панелей.'));continue}
    reports.push(tr('Общая оболочка ')+g.ids.slice().sort((a,b)=>a-b).join('–')+tr(' · панелей ')+g.panels+'.'+
      (Number.isFinite(delta)?tr(' Объём ')+(delta>=0?'+':'')+format(delta*100,1)+'%.':'')+
      (Number.isFinite(err)?tr(' Отклонение по замерам до ')+format(err)+tr(' м.'):''));
  }
  notice.hidden=!reports.length;notice.textContent=reports.join(' ');notice.classList.toggle('notice',!!strict&&!strict.complete||!!(m.system!=='hexa'&&m.rails.validation.invalid));
  const t = part.template, s = hexLengths(part), grid = part.local.meshInfo;
  const inputs = node();
  const partDim = [inputs.w, inputs.l, inputs.h+(inputs.dir==='top'?0:(m.skirtHeight??0)-(c.cutHeight??0))].map(v => format(v));
  $('#formValue').textContent = (linkedDiameter()?'Ø '+partDim[0]+' × '+partDim[2]:partDim.join(' × ')) + tr(' м');
  const lines = [tr('Шестиугольники ') + t.hex + tr(' · Пятиугольники ') + t.pent + tr(' · Половинки ') + t.half];
  if (part.joint === 'top-preview') lines.push(tr('Верхний ярус стоит отдельно. Переход не рассчитан.'));
  if (part.assembledDimensions && ['w','l','h'].some(k => Math.abs(part.assembledDimensions[k] - inputs[k]) > .01))
    lines.push(tr('Габариты в сцене ') + ['w','l','h'].map(k => format(part.assembledDimensions[k])).join(' × ') + tr(' м'));
  if (Number.isFinite(s.min)) lines.push(tr('Стороны шестиугольников ') + format(s.min * 1000, 0) + '–' + format(s.max * 1000, 0) + tr(' мм')
    + (grid?.target ? tr(' · ориентир ') + format(grid.target * 1000, 0) + tr(' мм') : ''));
  if(part.local.strictLayout?.fallback)lines.push(tr('Выбрана округлая сетка из пяти- и шестиугольников.'));
  const extension=part.local.extension;
  const slope=part.local.crownSlope;
  if(extension?.continuous&&slope?.actualPercent>0&&slope.actualPercent<slope.requestedPercent-.001)lines.push(tr('Уклон вершины уменьшен до ')+format(slope.actualPercent)+' %.');
  if(extension?.added>1e-5){
    const panels=extension.panelSizes;
    lines.push((extension.continuous?tr('Удлинение по габаритам '):tr('Вставка '))+format(extension.added)+tr(' м')+(panels?tr(' · крупнейшая панель вставки ')+format(panels.middle.maxArea)+tr(' м²'):''));
    if(panels&&!panels.within)lines.push(tr('Размеры панели выходят за ориентир исходного купола.'));
  }
  $('#postInfo').hidden=!m.postStudy;
  if(m.postStudy?.type==='tower'){
    const {posts,reason}=m.postStudy;
    $('#postInfo').textContent=tr('Стойки башни · ')+posts.length+tr(' шт. ')+(posts.length?tr('Нужен расчёт стоек и их сечения.'):tr(reason)||tr('Подходящие места опирания не найдены.'));
  }else if(m.postStudy)$('#postInfo').textContent=m.postStudy.posts.length?tr('Четыре стойки. Сдвиг до реек · ')+format(m.postStudy.posts[0].displacement*100,0)+tr(' см. Нужен расчёт стоек и их сечения.'):tr('Нет подходящих мест для четырёх стоек.');
  if(t.cut||t.transition)lines.push(tr('Подрезанные модули ')+(t.cut||0)+tr(' · Доборные панели ')+(t.transition||0));
  if (grid?.atLimit) lines.push(tr('Достигнут предел числа блоков. Диапазон сторон может вырасти.'));
  $('#cellCounts').textContent=tr('Шестиугольников ')+t.hex+tr(' · Пятиугольников ')+t.pent+(t.half?tr(' · Половинок ')+t.half:'');
  if(m.system==='tria'||m.system==='zome'){
    const triangles=t.triangle??0,diamonds=t.diamond??0;
    $('#cellCounts').textContent=tr('Треугольников ','Triangles ')+triangles+
      (diamonds?tr(' · Ромбов ',' · Diamonds ')+diamonds:'')+(t.cut?tr(' · Подрезано ',' · Cut ')+t.cut:'');
    lines.push(tr('Макс. площадь ячейки','Max cell area')+' '+format(sizes.maxArea)+tr(' м²'));
  }
  $('#templateInfo').replaceChildren(...lines.slice(1).flatMap((line, i) => i ? [document.createElement('br'), line] : [line]));

  const link = jointNode();
  const current = link ? jointPart() : part;
  const message = $('#jointInfo'), j=current?.connection;
  message.textContent=({bridge:tr('Грани соединены переходом.'),contained:tr('Купол целиком внутри другого. Видна общая наружная оболочка.'),overlap:tr('Общий объём. Внутренние грани убраны.'),touch:tr('Купола соприкасаются.'),open:tr('Купола стоят отдельно.')})[j?.kind]
    ?? tr('Добавьте второй купол для настройки стыка.');
  if(j?.sideBlend?.kind==='module-band')message.textContent=tr('Общий объём с поясом из целых модулей и доборных панелей.');
  else if(j?.sideBlend)message.textContent=tr('Общий объём. Свод между сечениями · ')+format(j.sideBlend.span)+tr(' м.');
  const button=$('#inspectChord'),same=(a,b)=>dist(a,b)<1e-6;
  // A later fill may bury an earlier edge. Offer only an axis still in this frame.
  const examples=(m.localSeams??[]).filter(p=>p.chord&&j&&p.owners.includes(j.a)&&p.owners.includes(j.b))
    .map(({chord})=>({chord,index:m.edges.findIndex(e=>(same(e.a,chord.a)&&same(e.b,chord.b))||(same(e.b,chord.a)&&same(e.a,chord.b)))}))
    .filter(p=>p.index>=0).sort((a,b)=>Number(m.rails.rails[b.index].fit)-Number(m.rails.rails[a.index].fit)
      ||(b.chord.via-b.chord.length)-(a.chord.via-a.chord.length));
  const {index=-1,chord}=examples[0]??{};
  button.hidden=index<0;
  if(j?.localSeam)message.textContent=tr('Соседние грани соединены плоскими доборными панелями.');
  if(index>=0){
    button.dataset.index=index;
    button.textContent=tr('Показать перемычку · ')+format(chord.length*1000,0)+tr(' мм ↗');
    button.title=tr('По оси напрямую · ')+format(chord.length*1000,0)+tr(' мм. Через прежний узел · ')+format(chord.via*1000,0)+tr(' мм.');
  }
  if(j?.mergedShell)message.textContent=tr('Купола объединены. Отклонение от исходной формы до ')+format(j.mergedShell.shape.maxRay*1000,0)+tr(' мм.');
  const forms=j&&m.transitions.byJoint.get([j.a,j.b].sort((a,b)=>a-b).join('/'));
  if(forms&&current?.dir!=='top')message.textContent+=forms.hex||forms.pent
    ? tr(' В стыке · шестиугольных ')+forms.hex+tr(', пятиугольных ')+forms.pent+tr(', других ')+forms.other+'.'
    : tr(' Доборных панелей · ')+forms.other+'.';
  if(j?.kind==='bridge' && j.roofSeat)message.textContent=j.roofSeat.raised
    ? tr('Обвязка по сечению на ')+format(j.roofSeat.raised,2)+tr(' м выше основания · ')+j.roofSeat.sides+tr(' сторон.')
    : (j.roofSeat.overhang?tr('Наклонная обвязка по всему основанию · '):tr('Обвязка по всему основанию · '))+j.roofSeat.sides+tr(' сторон.');
  else if(j?.roofFallback && j.kind==='bridge')message.textContent=tr('Переход от грани крыши. Обвязка с уклоном наружу здесь не подобрана.');
  if(j?.strictUnified)message.textContent=tr('У куполов общая сетка.');
  if(j?.incomplete)message.textContent=tr('Стык открыт. Измените глубину или смещение.');
  if(j?.passageClearance){
    const v=j.passageClearance,width=Math.round(v.width*100),cm=Math.floor((v.height+1e-8)*100);
    message.textContent+=v.ok?tr(' Проверена ширина ')+width+tr(' см · высота в свету ')+cm+tr(' см.'):cm>0?tr(' На ширине ')+width+tr(' см просвет ')+cm+tr(' см. Нужно 220 см.'):tr('Проход ')+width+tr(' × 220 см между помещениями не подтверждён.');
  }
  if(j?.passageClearance?.floorAllowance)message.textContent+=tr(' На чистый пол заложено 10 см.');
  $('#snapJoint').hidden=!link||current?.dir==='top'||!(j?.kind==='open'||j?.incomplete||j?.passageClearance?.ok===false);
  $('#snapJoint').textContent=j?.kind==='open'?tr('Соединить купола'):j?.incomplete?tr('Подобрать положение'):tr('Подобрать просвет 220 см');
  if(current?.link?.floorLimited)message.textContent+=tr(' Верхний купол дошёл до земли.');
  if(current?.role==='top'&&m.system!=='hexa')message.textContent+=tr(' Опоры не рассчитаны.');
  else if(current?.role==='top')message.textContent=(j?.strictUnified?tr('Башня по центру грани.'):tr('Стык не замкнут. Измените высоту башни.'))+tr(' Опоры не рассчитаны.');
  $('#travelHint').textContent=tr('Минус — зазор, плюс — перекрытие.');
  $('#manualDock').hidden=true;$('#travelHint').hidden=!link||current?.dir==='top';
  if(link&&(link.reflectFrom||c.nodes.some(n=>n.reflectFrom===link.id)))message.textContent+=tr(' Оба крыла меняются зеркально.');
  if(link&&current?.link){
    const selectOptions=(id,data,value)=>{
      const el=$(id);
      if(el.options.length!==data.length||data.some(([v,t],i)=>el.options[i]?.value!==String(v)||el.options[i]?.text!==t))
        el.replaceChildren(...data.map(([v,t])=>new Option(t,v)));
      el.value=String(value??'');
    };
    selectOptions('#dockParent',c.nodes.slice(0,c.nodes.indexOf(link)).map(p=>[p.id,tr('Купол ')+p.id]),link.parent);
    for(const [key,id,p] of [['parentFace','#portA',m.parts.find(p=>p.id===link.parent)],['childFace','#portB',current]]){
      const names={triangle:tr('Треугольник','Triangle'),diamond:tr('Ромб','Diamond'),hex:tr('Шестиугольник'),pent:tr('Пятиугольник'),half:tr('Половина')};
      selectOptions(id,[['',tr('Авто')],...p.local.faces.map((f,i)=>[i,(i+1)+' · '+names[f.kind]])],link[key]);
    }
  }
  const jointValue=$('#jointValue');
  const state=j?.incomplete?tr('Незамкнутый стык','Incomplete joint'):({
    bridge:tr('Переход','Passage'),contained:tr('Вложение','Nested'),
    overlap:tr('Общий объём','Shared volume'),touch:tr('Касание','Touching'),
    open:tr('Разрыв','Gap')
  })[j?.kind];
  jointValue.textContent=j&&state?(m.joints.length>1?[j.b,j.a].join('–')+' · ':'')+state:'';
  jointValue.classList.toggle('notice',!!j&&(j.incomplete||j.kind==='open'||j.passageClearance?.ok===false));
  if(j?.kind==='open'){
    const gap=groundGap(current,m.parts.find(p=>p.id===current.parent));
    if(gap!=null)message.textContent=tr('Купола ')+j.b+tr(' и ')+j.a+tr(' стоят отдельно. Зазор между исходными основаниями ')+format(gap)+tr(' м.');
  }
  if(dockNote?.id===current?.id && dockNote && dockNote.key===JSON.stringify(c))message.textContent+=' '+messageText(dockNote.text);
  let issueJoint=j,conflict=current?.link&&j?.kind!=='open'&&jointConflict(m.rails.rails,current.id,current.parent);
  if(!conflict&&j?.kind==='open')for(const other of m.joints){
    if(other.kind==='open'||other.kind==='contained')continue;
    const r=jointConflict(m.rails.rails,other.a,other.b);if(r){conflict=r;issueJoint=other;break}
  }
  const inspect=$('#inspectConflict');inspect.hidden=!conflict;
  if(conflict){
    inspect.dataset.index=conflict.index;inspect.dataset.link=issueJoint.a;
    inspect.textContent=tr('Стык ')+issueJoint.b+'–'+issueJoint.a+tr(' · проверить рейку № ')+(conflict.index+1)+' ↗';
  }
  const round=linkedDiameter()&&Math.abs(m.dim.w-m.dim.l)<1e-6;
  $('#sizeHud dt').textContent=tr(round?'Диаметр':'Ширина');
  $('#sizeHud').children[1].hidden=round;
  $('#sizeHud').querySelectorAll('dd').forEach((item,i)=>{
    item.textContent=format([m.dim.w,m.dim.l,m.dim.h][i])+tr(' м');
  });
  $('#numbers').innerHTML = row(tr('Площадь основания'),Number.isFinite(m.footprint)?format(m.footprint)+tr(' м²'):tr('Оболочка не замкнута'))
    + row(tr('Площадь панелей'), format(m.area) + tr(' м²'))
    + row(tr('Объём'), Number.isFinite(m.volume)?format(m.volume)+tr(' м³'):tr('Оболочка не замкнута'))
    + row(tr('Длина рёбер'), format(m.length) + tr(' м'))
    + row(tr('Общие контуры · ') + m.joints.length,
      format(m.edges.filter(e => e.seam).reduce((sum, e) => sum + dist(e.a, e.b), 0)) + tr(' м'));
  const analysis=m.drainage,counts=analysis?.counts;
  $('#shedCrown').checked=!!c.shedCrown;
  const actual=part.local.crownSlope?.actualPercent??0;
  $('#crownGrade').textContent=c.shedCrown?tr('Купол ')+part.id+' · '+format(actual,actual>0&&actual<.1?3:2)+' %'
    +(part.local.crownSlope?.status==='limited'?tr(' · предел геометрии'):part.local.crownSlope?.status==='unavailable'?tr(' · без изменения'):''):'';
  if(!counts){$('#waterValue').textContent='';$('#waterStats').textContent=tr('Для проверки стока нужна замкнутая оболочка.')}
  if(counts){
    $('#waterValue').textContent=counts.flatFaces+counts.basins?tr('Проверить'):'';
    const apron=part.connection?.roofSeat?.runoff;
    $('#waterStats').innerHTML=row(tr('Плоские грани'),counts.flatFaces)+row(tr('Низины без стока'),counts.basins)
      +(Number.isFinite(apron?.minPitch)?row(tr('Уклон фартука'),degrees(apron.minPitch)+'–'+degrees(apron.maxPitch)):'');
  }
  if(stage?.model===m||!stage)rails(part);
}

let valid = defaultState, seamWorker=null, dockWorker=null, seamMessage='', dockNote=null;
function cancelDock(){
 if(positionWorker||queuedPosition){cancelPosition();exportState()}
 if(dockWorker){dockWorker.terminate();dockWorker=null;busySeam(seamMessage)}
}

function busySeam(label=''){
  seamMessage=label;
  const text=dockWorker?tr('Подбираем положение купола…'):tr(label);
  $('#seamStatus').textContent=text;$('#seamStatus').hidden=!text;
  $('#snapJoint').disabled=!!dockWorker;
  exportState();
}
let studyLayout={sites:[],upperFraction:0};
function openingModel(){
 return withOpening(m,stage?.model===m?stage.entryPreview:null);
}
function missingOpening(){
 const data=stage?.entryPreview?.userData;
 return c.accessories?.entry&&c.accessories.entry!=='none'&&(!data?.portal||(c.accessories.canopy&&!data.roof));
}
function showTentSummary(){
  const p=spaceUI.canopyStudy(),a=p?.canopy;
  if(!p&&spaceUI.busy){
   for(const node of document.querySelectorAll('[data-tent-summary]')){
    node.hidden=false;node.textContent=tr('Готовлю тент','Preparing shelter');
   }
   return;
  }
  const title=c.space.cover==='film'?tr('Тент из плёнки','Film shelter'):tr('Тканевый тент','Canvas shelter');
  for(const node of document.querySelectorAll('[data-tent-summary]')){
   node.hidden=false;
   const calc=node.parentNode.id==='group-frame';
   const measure=(k,v)=>'<div><span>'+k+'</span><b>'+v+'</b></div>';
   const dim=n=>n.toFixed(2).replace('.',tr(',','.'));
   node.innerHTML='<h3>'+title+'</h3>'+(a?
    (calc?measure(tr('Рёбра и проём','Ribs and portal'),a.bars.length+' · '+dim(a.length)+tr(' м',' m'))+
     measure(tr('Покрытие с дверью','Skin incl. door'),dim(a.area)+tr(' м²',' m²'))+
     measure(tr('Молния','Zip length'),dim(a.seal)+tr(' м',' m'))+
     '<p>'+tr('Геометрия по осям. Устойчивость, крепления и ветровая нагрузка на тент не рассчитаны.','Centreline quantities. Stability, anchorage and wind loading of this tent have not been assessed.')+'</p>':
     '<p>'+tr('Ровный грунт, рёбра и сворачиваемый вход. В прогулке используйте E.','Level ground, ribs and a roll-up flap. Press E during a walk.')+'</p>'):
    '<p role="alert">'+tr('Нужен одиночный купол с достаточным проходом.','Choose a single dome with enough clearance.')+'</p>')+
    '<button type="button" class="linkbtn">'+tr('Открыть план и материалы','Open layout and materials')+'</button>';
   node.querySelector('button').onclick=()=>$('#tab-space').click();
  }
}
function showStudy(redraw=true){
  const info=$('#studyInfo');
  if(!m)return;
  if(tentActive()){
   structuralUI?.invalidate();stage?.showStudy(null);info.hidden=true;showTentSummary();return;
  }
  structuralUI?.update(m);
  const visible=$('#studyView').checked;
  info.hidden=false;
  showProfileComparison();
  const model=openingModel();
  if(missingOpening()){
    info.textContent=tr('Не удалось построить вход или козырёк. Измените размеры или положение.','Entrance or canopy unavailable. Adjust dimensions or position.');
    $('#timberStats').textContent=info.textContent;stage?.showStudy(null);return;
  }
  const study=redraw?frameStudy(model,material):timberStudy(model,material);
  if(redraw)studyLayout={sites:study.sites,detached:study.detached,upperFraction:study.mass?study.upperMass/study.mass:0};
  const kg=n=>'≈ '+format(n,1)+tr(' кг');
  $('#timberStats').innerHTML=row(tr('После запилов','Cut volume'),format(study.volume,4)+tr(' м³',' m³'))
    +row(tr('При сборке','At assembly'),kg(study.mass))
    +row(tr('В работе','In service'),kg(study.serviceMass))
    +(study.entryMass?row(tr('В том числе каркас входа','Entry frame included'),kg(study.entryMass)):'')
    +(study.postMass?row(tr('В том числе стойки','Posts included'),kg(study.postMass)):'')
    +(study.missing?'<small class="notice">'+tr('Не учтены рёбра без тела · ','Excluded unbuilt rails · ')+study.missing+'</small>':'');
  if (redraw) stage?.showStudy(visible?study:null);
  const lines=[tr('Древесина ≈ ','Timber ≈ ')+format(study.mass,0)+tr(' кг')];
  if(study.missing)lines.push(tr('Не учтено рёбер · ','Excluded rails · ')+study.missing);
  if(studyLayout.upperFraction)lines.push(tr('верх ≈ ')+format(studyLayout.upperFraction*study.mass,0)+tr(' кг'));
  if(studyLayout.detached)lines.push(tr('Ярус без опоры. Проверьте стык'));
  else if(m.strictPanels?.complete===false)lines.push(tr('Стык открыт'));
  else if(studyLayout.sites.length)lines.push(tr('мест для проверки ')+studyLayout.sites.length);
  else if(!m.postStudy?.posts.length)lines.push(tr('Жёсткость не оценена'));
  lines.push(tr('Прочность не проверена'));
  info.textContent=lines.join(' · ');
}
$('#studyView').onchange=showStudy;
function showFrame(current,keepView=false){
  $('#sizeHud').hidden=false;
  const focusSill=openSill&&(keepView||current.strictPanels?.complete);
  selectedRail=remapRail(m,current,selectedRail);m=current;
  catalogue.label();
  if(focusSill){
    openSill=false;
    const seam=m.edges.filter(e=>[1,2].every(id=>e.owners.includes(id)));
    const near=p=>seam.some(e=>dist(p,e.a)<1e-6||dist(p,e.b)<1e-6);
    const r=m.rails.rails.filter(r=>Math.max(Math.abs(r.a[1]),Math.abs(r.b[1]))<1e-6&&(near(r.a)||near(r.b)))
      .sort((a,b)=>dist(a.a,a.b)-dist(b.a,b.b))[0];
    if(r){active=r.owners.includes(2)?2:r.owners[0];focusedLink=2;selectedRail=r.index;sync()}
  }
  if(openSeam){openSeam=false;
    const score=r=>Math.min(...[r.solid.endAContact,r.solid.endBContact].map(end=>end?.contactRatio??1));
    selectedRail=m.rails.rails.filter(r=>r.seam&&r.solid.valid&&r.owners.includes(active))
      .sort((a,b)=>score(a)-score(b))[0]?.index??null;
  }
  render();
  const summary=$('#gallery summary');
  summary.querySelector('.liveShape')?.remove();
  summary.prepend(liveThumbnail(m));
  stage?.show(m,active,refitModel,keepView,manualGlass());refitModel=false;
  syncAccessories();
  spaceUI.refresh();
  rails(m.parts.find(p=>p.id===active));
  glassControls();
  showStudy();
  stage?.selectRail(selectedRail);if(focusSill&&selectedRail!=null)stage?.focusRail(selectedRail);
}
let noticeTimer,noticeMessage;
const messageText=message=>typeof message==='function'?message():tr(message);
function calculationNotice(message){
  const indicator=$('#calculation');
  clearTimeout(noticeTimer);
  indicator.classList.add('notice');
  noticeMessage=message;
  indicator.textContent=messageText(message);
  indicator.hidden=false;
  noticeTimer=setTimeout(()=>{
    indicator.hidden=true;
    indicator.classList.remove('notice');
  },5000);
}
function checkResult(){
  if(m?.strictPanels?.complete===false){
    calculationNotice(m.parts.length>1?'Стык остался открытым. Измените глубину или смещение.':'Оболочка разомкнута. Измените размеры купола.');
  }
}
function refineSeams(previous,preview){
  let worker;
  const finish=(message='')=>{worker?.terminate();seamWorker=null;busySeam(message);if(message)calculationNotice(message)};
  try{
    worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
    seamWorker=worker;busySeam('Подбираем модули…');
    worker.onmessage=({data})=>{
      if(worker!==seamWorker)return;
      finish();
      const queued=queuedPosition;
      queuedPosition=null;
      if(queued)queueMicrotask(()=>checkJointPosition(queued.joint,queued.key,queued.value));
      if(previous&&(data.error||data.unmatched||!preservesJoints(m,data.frame))){
        c=previous;
        sync();store();render();calculationNotice(noFit);return;
      }
      if(data.adjusted){applyFit(c,data.adjusted);sync();store()}
      showFrame(data.frame??preview,!!m);
      valid=stamp();
      if(data.adjusted)calculationNotice(fitNote.text);
      else if(data.error)calculationNotice('Подбор недоступен · исходный стык');
      else checkResult();
    };
    worker.onerror=worker.onmessageerror=()=>worker.onmessage({data:{error:true}});
    worker.postMessage({position:c,fit:!sample});
  }catch{
    if(previous){c=previous;sync();store();render()}
    else showFrame(preview);
    finish('Подбор недоступен · исходный стык')
  }
}
function remapRail(old, current, index){
  const before=old?.edges[index];if(!before)return null;
  if(before.owners.some(id=>old.parts.find(p=>p.id===id)?.local.faces.length!==current.parts.find(p=>p.id===id)?.local.faces.length))return null;
  const matches=current.edges.filter(e=>e.signature===before.signature);
  return matches.length===1?current.edges.indexOf(matches[0]):null;
}
import {frameJobs,previewFrame} from './frame-jobs.js';
const frameQueue=frameJobs();
function update() {
  structuralUI?.invalidate();
  c.strictPanels=true;
  const settled=frame?.settled??valid;
  frame=frameQueue.request(()=>({
    config:c,tower:!!(c.design||(!experiment&&!trial)||c.nodes[1]?.autoTop)
  }),calculateFrame);
  frame.settled=settled;
  cancelDock();
  stage?.endPortPick();
  sync();
  seamWorker?.terminate();seamWorker=null;
  busySeam();
}
function calculateFrame(job,input,reply) {
    if(frame!==job)return;
    let failure;
    try {
      if(reply?.range!=null)throw new RangeError(reply.range);
      if(reply?.error)throw new Error(reply.error);
      const {frame:current,preview,adjusted}=reply??previewFrame(input,buildFrame,autoTower);
      if(adjusted){c=adjusted;sync();store()}
      busySeam();
      const refining=preview && !current.strictPanels?.complete;
      // Keep the last assembled frame during edits to the same set of domes.
      const prior=refining&&m?.strictPanels?.complete&&!sample?JSON.parse(job.settled).c:null;
      const previous=prior&&prior.nodes.length===c.nodes.length&&
        prior.nodes.every((n,i)=>n.id===c.nodes[i].id&&n.parent===c.nodes[i].parent&&n.dir===c.nodes[i].dir)
        &&prior.design===c.design?prior:null;
      if(!refining)showFrame(current);
      if(frame!==job)return;
      if(refining&&!previous){
        $('#sizeHud').hidden=true;
        $('#strictResult').hidden=true;
        $('#rebuild').hidden=true;
        $('#cellSummary').textContent=tr('Соединяем купола…');
      }
      if(refining)refineSeams(previous,current);
      else valid=stamp();
      $('#sizeError').hidden = true;
    } catch (error) {
      failure='Расчёт прерван. Попробуйте изменить размеры.';
      if (!(error instanceof RangeError)) {console.error(error);return}
      $('#sizeError').dataset.reason=error.message;
      failure=()=>tr(error.message)+tr('. Сохранён предыдущий размер.');
      cancelDock();valid=job.settled;
      ({c, active, material} = JSON.parse(valid));
      if (!m) m = buildFrame(c);
      sync();
      store();
      showSection($('#formStage'));
      $('#sizeError').textContent = failure();
      $('#sizeError').hidden = false;
      busySeam();showFrame(m);
    } finally {
      if(frame===job){
        frame=0;
        exportState();
        if(failure)calculationNotice(failure);
        else if(!seamWorker)checkResult();
      }
    }
}
function select(id, edge = null, link = null) {
  cancelDock();focusedLink=link;
  stage?.endPortPick();
  if (!c.nodes.some(n => n.id === id)) return;
  active = id;
  selectedRail = edge;
  sync();
  render();
  stage?.selectDome(active);
  stage?.selectRail(selectedRail);
  store();
}
$('#railSelect').onchange = e => select(active, e.target.value === '' ? null : +e.target.value);
for(const id of ['#inspectConflict','#inspectChord'])$(id).onclick=e=>{
 const r=m.rails.rails[+e.currentTarget.dataset.index];if(!r)return;
 const linkId=+e.currentTarget.dataset.link||jointNode()?.id;
 select(r.owners.includes(linkId)?linkId:r.owners.includes(active)?active:r.owners[0],r.index,linkId);
 showSection($('#railsStage'));$('#railDetails').scrollIntoView({block:'center'});
};
$('#worstRail').onclick = () => {
  const worst = openingModel().rails.rails.filter(r => r.owners.includes(active))
    .reduce((a, b) => !a || b.bevel > a.bevel ? b : a, null);
  if (worst) select(active, worst.index);
};
for(const [id,key] of [['#dockParent','parent'],['#portA','parentFace'],['#portB','childFace']])
  $(id).onchange=e=>{const n=jointNode();if(n)edit(()=>{
    if(e.target.value==='')delete n[key];else n[key]=+e.target.value;
    if(key==='parent')delete n.parentFace
  })};
for(const [id,key] of [['#pickPortA','parentFace'],['#pickPortB','childFace']])
  $(id).onclick=()=>{const n=jointNode();if(!stage||!n)return;
    const target=key==='parentFace'?n.parent:n.id;
    editingGlass=false;glassControls();
    stage.beginPortPick(target,index=>{edit(()=>{n[key]=index});if(mobile.matches)panel(true)},()=>{portTarget=null;$('#portHint').textContent=''});
    portTarget=target;
    renderPortHint();
    if(mobile.matches)panel(false)
  };
window.addEventListener('keydown',e=>{if(e.key==='Escape')stage?.endPortPick()});
$('#manualDock').addEventListener('toggle',()=>{if(!$('#manualDock').open)stage?.endPortPick()});
// Keep the camera and sliders interactive. Manual edits invalidate the pending
// choice even if the worker has already queued its result.
function snap(n,growing=false){
 cancelDock();dockNote=null;fitNote=null;
 const id=n.id,key=JSON.stringify(c);let worker;
 function finish(){worker?.terminate();dockWorker=null;busySeam(seamMessage)}
 function note(text){dockNote={id,key:JSON.stringify(c),text};render();calculationNotice(text)}
 try{
  worker=new Worker(new URL('./dock-worker.js',import.meta.url),{type:'module'});
  dockWorker=worker;busySeam(seamMessage);
  const oldPassages=new Set((m?.joints??[]).filter(j=>j.a!==id&&j.passageClearance?.ok).map(j=>j.a));
  worker.onmessage=({data})=>{
    if(worker!==dockWorker)return;finish();
    if(JSON.stringify(c)!==key)return;
    const fit=data.fit;if(!fit){note(data.error?'Подбор недоступен.':'Подходящее положение не найдено.');return}
    if(!growing)remember();
    n.depth=fit.depth;syncWings(c,n);delete n.parentFace;delete n.childFace;
    const notes=[];
    if(fit.quality?.issues)notes.push(()=>tr('Рейки с замечаниями в этом стыке · ')+fit.quality.issues+'.');
    for(const j of fit.neighbours??[])if(oldPassages.has(j.a)&&!j.clearance?.ok)
      notes.push(()=>tr('В стыке ')+j.b+'–'+j.a+tr(' больше не подтверждён проход 220 см.'));
    if(notes.length)dockNote={id,key:JSON.stringify(c),text:()=>notes.map(read=>read()).join(' ')};
    update();store();
  };
  worker.onerror=()=>{if(worker===dockWorker){finish();note('Подбор недоступен.')}};
  worker.postMessage({config:c,id});
 }catch{finish();note('Подбор недоступен.')}
}
$('#snapJoint').onclick=()=>{const n=jointNode();if(n)snap(n)};
const syncDomePicker=domePicker($('#domeSelect'),select);
$('#jointSelect').onchange = e => select(+e.target.value);

function syncCatalog(){
  const system=c.system??'hexa',menu=$('#presets');
  const rows=collection(system);
  if(menu.dataset.family!==system){
    menu.replaceChildren(...rows.map(([id])=>catalogButton(id)));
    menu.dataset.family=system;
  }
  for(const [index,button] of [...menu.children].entries()){
    const [id,code,step]=rows[index],program=programs[step];
    button.querySelector('span').textContent=code;
    button.querySelector('small').textContent=program?tr(program[0],program[1]):id==='twins'?tr('Два купола','Twin domes'):tr('Вытянутый','Elongated');
    button.setAttribute('aria-pressed',String(step?step===seriesStep(c):id===c.design));
    if(!$('#gallery').open||button.dataset.mesh===system)continue;
    const design=catalogDesign(id,system);
    const faces=layout(design).flatMap(d=>d.local.faces.map(f=>({...f,p:f.p.map(([x,y,z])=>[x+d.x,y+d.y,z+d.z])})));
    button.firstElementChild.replaceWith(liveThumbnail({faces}));
    button.dataset.mesh=system;
  }
  referenceHint();
}
$('#gallery').addEventListener('toggle',syncCatalog);
const shapeMenus=[...document.querySelectorAll('.shape-picker')];
for(const menu of shapeMenus){
  const summary=menu.querySelector('summary'),grid=menu.querySelector('.presets');
  menu.addEventListener('toggle',()=>{
    if(!menu.open)return;
    for(const other of shapeMenus)if(other!==menu)other.open=false;
    const active=grid.querySelector('[aria-pressed=true]');
    if(active)grid.scrollTop=active.offsetTop-grid.offsetTop-(grid.clientHeight-active.clientHeight)/2;
  });
  menu.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'&&menu.open){
      e.preventDefault();e.stopPropagation();menu.open=false;summary.focus({preventScroll:true});return;
    }
    const items=[...grid.querySelectorAll('button:enabled')];
    if(!items.length)return;
    const i=items.indexOf(e.target.closest('button'));
    if(i<0){
      if(e.key!=='ArrowDown')return;
      e.preventDefault();menu.open=true;
      requestAnimationFrame(()=>{if(menu.open)(grid.querySelector('[aria-pressed=true]')??items[0]).focus()});
      return;
    }
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const next={Home:0,End:items.length-1,ArrowDown:i+columns,ArrowUp:i-columns,ArrowLeft:i-1,ArrowRight:i+1}[e.key];
    if(next===undefined)return;
    e.preventDefault();items[Math.max(0,Math.min(items.length-1,next))].focus();
  });
}
document.addEventListener('click',e=>{
  for(const menu of shapeMenus)if(menu.open&&!menu.contains(e.target))menu.open=false;
});
function catalogButton(id){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.design=id;
  button.innerHTML='<svg aria-hidden="true"></svg><span></span><small></small>';
  button.onclick=()=>{
    edit(()=>{
      const design=catalogDesign(id,c.system);
      c={...design,...householdForShape(),stock:c.stock,accessories:galleryAccessories(design.accessories,c.accessories)};
      active=c.nodes[0].id;
      selectedRail=focusedLink=null;
      refitModel=true;
      $('#jointSettings').open=false;
    });
    $('#gallery').open=false;
    $('#gallery summary').focus({preventScroll:true});
    $('#scrollPanel').scrollTop=0;
  };
  return button;
}
for (const [id, dir] of [['growLeft', 'left'], ['growRight', 'right'], ['growTop', 'top']])
  $('#' + id).onclick = () => {
    let added;
    edit(()=>{
      added=append(c,dir,active);if(dir==='top'){added.autoTop=true;added.offset=added.bearing=0}active=added.id;focusedLink=null;
      $('#jointSettings').open=false;selectedRail=null;
    });
    if(dir!=='top'&&(c.system??'hexa')==='hexa')snap(added,true);
  };

// A finished frame can have missing panels or failed cuts. Only transient
// previews are excluded, so all three files describe the same settled frame.
function pendingFrame(){return !m||!!positionWorker||!!frame||!!seamWorker||!!dockWorker}
function pendingLayout(){return spaceUI.busy||spaceUI.failed}
function exportState(){
  const pending=pendingFrame();
  spaceUI.setFramePending(pending);
  if(!pending&&opening){
   const request=opening;opening=null;
   queueMicrotask(()=>{
    if(pendingFrame()||$('#projectGallery').open)return;
    const target=request.fit?'space':'form';
    switchTab(tabs.indexOf($('#tab-'+target)),true);
    panel(true);
    window.history.replaceState(window.history.state,'',location.pathname+'#group-'+target);
    catalogue.present(request);
   });
  }
  for(const button of document.querySelectorAll('#glassTools button'))button.disabled=pending||pendingLayout();
  $('#coverChoice').disabled=$('#windowChoice').disabled=pending;
  for(const button of document.querySelectorAll('[data-finish]'))button.disabled=pending;
  $('#insideView').disabled=pending&&!stage?.walk;
  $('#hd6Room').hidden=tentActive()||!stage||!acceptsInterior(c,m);
  $('#panel').classList.toggle('has-tent',tentActive());
  if(!tentActive())for(const item of document.querySelectorAll('[data-tent-summary]'))item.hidden=true;
  renderExport();
  $('#hd6Room').disabled=pending;
  $('#openProjectFile').disabled=$('#saveProject').disabled=$('#loadProject').disabled=pending;
  shareButton.disabled=pending||sharing;
  $('#rebuild').disabled=pending;
  for(const field of document.querySelectorAll('#accessoryControls input,#accessoryControls select,#profileComparison select'))field.disabled=pending;
  $('#boardPdf').disabled=$('#sheetsPdf').disabled=$('#saveModel').disabled=exporting||pending||pendingLayout();
  $('#saveEdges').disabled=pending;
  const indicator=$('#calculation');
  const label=positionWorker?.loading?tr('Открываем проект…','Opening project…'):positionWorker?tr('Подбираем стык…','Finding a joint…'):dockWorker?tr('Подбираем положение…'):seamWorker?tr('Соединяем купола…'):tr('Рассчитываем каркас…');
  const running=!!(positionWorker||frame||seamWorker||dockWorker);
  $('#canvas').setAttribute('aria-busy',String(running));
  displayLoading(running?label:null,'model');
  if(!running && indicator.classList.contains('notice'))return;
  clearTimeout(noticeTimer);
  indicator.classList.remove('notice');
  indicator.hidden=true;
  if(indicator.textContent!==label)indicator.textContent=label;
}
function download(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);link.click();link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
$('#saveProject').onclick=()=>{
  if(pendingFrame())return;
  const file=projectFile({c,active,material});
  download(new Blob([file],{type:'application/json'}),'gran-project.json');
};
function copyLabel(){
  const note=$('#projectCopyNote');
  note.hidden=!session.state;
  if(!session.state)return;
  note.querySelector('span').textContent=session.state==='error'?
   tr('Ссылка не открылась. Показан пример без автосохранения.','Could not open this link. Showing a sample without autosave.'):
   tr('Это копия. Сохраните изменения в файл через меню «Ещё».','This is a copy. Save changes to a file from More.');
}
projectLink.onclick=()=>projectLink.select();
shareButton.onclick=async()=>{
  if(pendingFrame()||sharing)return;
  sharing=shareButton.disabled=true;
  try{
    const {url,file,reason}=await createProjectShare({c,active,material},location.href);
    if(file){
      download(new Blob([file],{type:'application/json'}),'gran-project-copy.json');
      calculationNotice(()=>reason==='size'?
       tr('Ссылка слишком длинная. Скачивается копия в JSON.','The link is too long. Downloading a JSON copy.'):
       tr('Ссылка недоступна в этом браузере. Скачивается копия в JSON.','Links are unavailable in this browser. Downloading a JSON copy.'));
      return;
    }
    try{
      await navigator.clipboard.writeText(url);
      calculationNotice(()=>tr('Ссылка на копию проекта скопирована.','Project copy link copied.'));
    }catch{
      // Some browsers deny clipboard access after async compression.
      panel(true);showActions(true);
      projectLink.value=url;linkField.hidden=false;
      projectLink.focus();projectLink.select();
    }
  }catch{
    calculationNotice(()=>tr('Ссылку создать не удалось. Выберите «Сохранить проект».','Could not create a link. Choose Save project.'));
  }finally{
    sharing=false;shareButton.disabled=pendingFrame();
  }
};
function startProjectWorker(job,position,ready,fail){
  const worker=job.worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
  worker.onerror=worker.onmessageerror=fail;
  job.timer=setTimeout(fail,120000);
  worker.onmessage=({data})=>data?.frame?.strictPanels?ready(data.frame):fail();
  worker.postMessage({position});
}
const fileInput=$('#projectFile');
$('#loadProject').onclick=()=>fileInput.click();
$('#openProjectFile').onclick=()=>{
  if(pendingFrame())return;
  $('#projectGallery').close();
  fileInput.click();
};
fileInput.onchange=async()=>{
  const file=fileInput.files[0];
  fileInput.value='';
  if(!file||pendingFrame())return;
  const job=positionWorker={loading:true};
  exportState();
  const fail=()=>{
    if(positionWorker!==job)return;
    cancelPosition();
    calculationNotice(()=>tr('Не удалось открыть проект. Проверьте файл JSON.','Could not open project. Check the JSON file.'));
  };
  try{
    if(file.size>1024*1024)return fail();
    const {project:saved,copy}=readProjectDocument(await file.text());
    if(positionWorker!==job)return;
    // Build the imported frame before replacing the current scene or its autosave.
    startProjectWorker(job,saved.c,current=>{
      if(positionWorker!==job)return;
      cancelPosition();
      remember();
      navigation.cancel();stage?.exitInterior();
      session.openFile(copy);copyLabel();
      ({c,active,material}=saved);
      spaceUI.startProject(tentActive()?'outside':'orbit');
      selectedRail=focusedLink=null;
      stage?.endPortPick();
      refitModel=true;
      $('#gallery').open=$('#jointSettings').open=false;
      $('#sizeError').hidden=true;
      $('#scrollPanel').scrollTop=0;
      valid=stamp();
      sync();showFrame(current);store();
      if(current.strictPanels.complete)calculationNotice(()=>session.state?tr('Открыта копия проекта.','Project copy opened.'):tr('Проект открыт','Project opened'));
      else checkResult();
    },fail);
  }catch{fail()}
};
$('#saveEdges').onclick = () => {
  if (pendingFrame()) return;
  if(missingOpening()){exportMessage=()=>tr("Не удалось построить вход или козырёк. Измените размеры или положение.","Entrance or canopy unavailable. Adjust dimensions or position.");renderExport();return;}
  const lines = openingModel().edges.map((e, i) => [i + 1, e.owners.join('/'), e.seam ? tr('Стык') : tr('Ребро'),
    format(dist(e.a, e.b) * 1000, 1).replace(/\s/g, '')].join(';'));
  const csv = tr('\uFEFF№;Купола;Тип;Длина по контуру, мм\r\n', '\uFEFFNo.;Domes;Type;Edge length, mm\r\n') + lines.join('\r\n');
  download(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'gran-contours.csv');
};
function renderExport(){
  $('#pdfStatus').textContent=exportMessage?.()??(tentActive()?tr('Тент · рёбра, покрытие и вход','Tent · ribs, skin and entry'):'');
}
async function exportTent(kind){
  const plan=spaceUI.canopyStudy();
  if(!plan?.canopy){
   exportMessage=()=>tr('Не удалось построить тент. Проверьте проект во вкладке «Интерьер».','No tent could be fitted. Check the Interior tab.');
   renderExport();return;
  }
  const pdf=kind==='pdf',en=document.documentElement.lang==='en';
  exporting=true;
  exportMessage=()=>pdf?tr('Готовим PDF тента…','Preparing tent PDF…'):tr('Готовим модель тента…','Preparing tent model…');
  exportState();
  try{
   if(pdf){
    const {canopyReport}=await retryAsset(()=>import('./space-canopy-report.js'));
    download(await canopyReport(plan,{en}),'GeoSatva-'+plan.canopy.cover+'.pdf');
   }else{
    const [{canopySKP},writer]=await retryAsset(()=>Promise.all([import('./space-canopy-skp.js'),import('openskp')]));
    const data=await canopySKP(plan,writer);
    download(data instanceof Blob?data:new Blob([data],{type:'application/vnd.sketchup.skp'}),'GeoSatva-'+plan.canopy.cover+'.skp');
   }
   exportMessage=null;
  }catch(error){
   console.error(error);
   exportMessage=()=>tr('Не удалось выгрузить тент. Повторите скачивание.','Tent export failed. Try again.');
  }finally{exporting=false;exportState()}
}
async function exportFrame(kind){
  if(pendingFrame()||pendingLayout()||exporting)return;
  if(tentActive())return exportTent(kind);
  // Capture before the first await. Camera, selection and frame may change while fonts load.
  if(missingOpening()){
    exportMessage=()=>tr('Не удалось построить вход или козырёк. Измените размеры или положение.','Entrance or canopy unavailable. Adjust dimensions or position.');renderExport();return;
  }
  const snapshot={...openingModel(),facadeFinish:material.finish,glassCells:new Set(stage?.glassCells??manualGlass()??[])},edgeIndex=selectedRail,pdf=kind!=='skp',detailOnly=kind==='detail',wood={...material};
  const accessories=normalizeAccessories(c.accessories),analysis=pdf&&!detailOnly?structuralUI?.report():null;
  exporting=true;exportState();exportMessage=()=>pdf?tr('Готовим PDF…'):tr('Готовим модель…');renderExport();
  try{
    if(pdf){
      let sceneImage=null;try{if(!detailOnly)sceneImage=stage?.capture(snapshot.source??m)}catch{}
      if(analysis instanceof Promise){
        exportMessage=()=>tr('PDF · ждём расчёт каркаса…','PDF · waiting for frame analysis…');renderExport();
      }
      const [{makeReport},engineering]=await Promise.all([retryAsset(()=>import('./report.js')),analysis]);
      exportMessage=()=>tr('Готовим PDF…');renderExport();
      download(await makeReport(snapshot,{edgeIndex,sceneImage,material:wood,detailOnly,accessories,engineering}),
        detailOnly?(edgeIndex<0?tr('Деталь ','Part ')+frameMembers(snapshot).get(edgeIndex).mark:tr('Ребро № ','Rail ')+(edgeIndex+1))+'.pdf':tr('Геосатва — чертежи.pdf'));
    }else{
      const [{modelSKP},writer]=await retryAsset(()=>Promise.all([import('./model-skp.js'),import('openskp')]));
      const bytes=await modelSKP(snapshot,writer,accessories);
      download(bytes instanceof Blob?bytes:new Blob([bytes],{type:'application/vnd.sketchup.skp'}),tr('Геосатва — модель.skp'));
    }
    exportMessage=null;
  }catch(error){console.error(error);exportMessage=()=>(pdf?tr('Ошибка PDF. '):tr('Ошибка экспорта SKP. '))+tr('Повторите скачивание.')}
  finally{exporting=false;renderExport();exportState()}
}
$('#viewBoard').onclick=()=>inspectBoard(frameMembers(openingModel()).get(selectedRail),woodDensity(material),format);
$('#boardPdf').onclick=()=>exportFrame('detail');
$('#sheetsPdf').onclick=()=>exportFrame('pdf');
$('#saveModel').onclick=()=>exportFrame('skp');

try {
  const {ExteriorStage} = await retryAsset(()=>import('./exterior-stage.js'));
  stage = new ExteriorStage($('#canvas'), (id, edge = null, cell) => {
    if(editingGlass){
      if(cell==null||pendingFrame())return;
      if(stage.entryCells.has(cell)){
        calculationNotice(()=>tr('Здесь обвязка входа. Выберите целую ячейку.','Entry frame here. Choose a whole panel.'));
        return;
      }
      const cells=new Set(stage.requestedGlassCells);
      if(!cells.delete(cell))cells.add(cell);
      changeGlass(cells);
      return;
    }
    const ownerPair=edge==null?null:m.joints.find(j=>j.kind!=='open'&&[j.a,j.b].every(k=>m.rails.rails[edge]?.owners.includes(k)));
    select(ownerPair?.a??id,edge,ownerPair?.a);
    if (mobile.matches) panel(true);
    if (edge != null) {
      showSection($('#railsStage'));
      $('#railSelect').scrollIntoView({block:'center'});
    }
  });
} catch (error) {
  console.warn(error);
  $('.viewer').insertAdjacentHTML('beforeend', '<small class="fallback"></small>');
}
const lightPicker=$('#lightPicker'),sceneLight=$('#sceneLight');
if(stage){
  const graphics=$('#graphicsQuality');
  graphics.value=stage.graphics.mode;
  graphics.onchange=()=>stage.setGraphics(graphics.value);
  stage.fillForRoom=()=>setModelView?.(true,false);
  stage.planning=spaceUI.active;
  stage.spaceGlazing=()=>spaceUI.glazing(stage);
  stage.syncGenerated=()=>spaceUI.syncHome(stage);
  const loader=$('#worldProgress'),bar=loader.querySelector('progress');
  stage.onWorldProgress=value=>{
    const probe=stage.qualityMode?.reflectionProgress();
    const reflecting=value>=1&&probe!=null&&probe<1;
    loader.hidden=!stage.filled||stage.planning&&!stage.previewingSite||value>=1&&!reflecting;
    if(loader.hidden)return;
    const label=reflecting?tr('Отражения','Reflections'):tr('Окружение','Environment');
    if(loader.firstElementChild.textContent!==label){
      loader.firstElementChild.textContent=label;bar.setAttribute('aria-label',label);
    }
    const next=Math.round(reflecting?92+7*probe:value*100);
    if(bar.value!==next)bar.value=next;
  };
  stage.onLighting=(state,key)=>{
    if(state==='loading')stage.onWorldProgress(.04);
    if(state==='error')stage.onWorldProgress(1);
    lightPicker.setAttribute('aria-busy',String(state==='loading'));
    lightPicker.dataset.ready=stage.clearingKey??'';
    sceneLight.value=lightPicker.dataset.time=key;
    if(state==='ready')try{localStorage.setItem('gran-light',key)}catch{}
    if(state==='error')calculationNotice(()=>tr('Не удалось загрузить фон. Выберите освещение ещё раз.','Background unavailable. Try selecting the lighting again.'));
  };
  const siteChoice=$('#siteChoice');
  try{
    const saved=localStorage.getItem('gran-setting');
    if(['forest','estate','camp'].includes(saved))siteChoice.value=saved;
  }catch{}
  stage.settingKind=siteChoice.value;
  siteChoice.onchange=()=>{
    if(!stage.filled)$('#surfaceView').click();
    stage.exitInterior();
    stage.settingKind=siteChoice.value;
    try{localStorage.setItem('gran-setting',stage.settingKind)}catch{}
    if(!stage.model)return;
    if(stage.settingKind==='forest')stage.fit(true);
    else stage.overview();
  };
  let savedLight;
  try{savedLight=localStorage.getItem('gran-light')}catch{}
  stage.setTime(savedLight);
  sceneLight.value=lightPicker.dataset.time=stage.timeOfDay;
  sceneLight.onchange=()=>stage.setTime(sceneLight.value);
}
const inside=$('#insideView'),pad=$('#walkControls');
function walkLabels(){
  const kind=stage?.walk?.kind,viewer=$('.viewer');
  viewer.classList.toggle('walking',!!kind);
  viewer.dataset.walk=kind??'';
  const names={frame:tr('Каркас'),dome:tr('Купол'),interior:tr('Интерьер'),reference:tr('Эталон HD6')};
  inside.querySelector('span').textContent=kind?
    (kind==='interior'?tr('К интерьеру','Back to interior'):tr('Выйти','Exit')):tr('Прогулка');
  inside.setAttribute('aria-label',kind?tr('Выйти','Exit')+' · '+names[kind]:
    tr('Прогулка')+' · '+names[workspaceVisit(stage?.filled,spaceUI.active)]);
  $('#hd6Room').setAttribute('aria-pressed',String(kind==='reference'));
  inside.setAttribute('aria-pressed',String(!!kind));
  pad.hidden=!kind;
  $('#fit').title=kind?tr('Вернуться в начало','Reset position'):tr('Уместить в кадр','Fit to view');
  $('#fit').setAttribute('aria-label',$('#fit').title);
}
function finishWalk(){
  if(restoreInspector)panel(true);
  restoreInspector=false;
}
async function visit(kind){
  if(!stage?.model||pendingFrame()||kind==='reference'&&!acceptsInterior(c,stage.model))return;
  if(stage.walk){stage.exitInterior();return}
  const interior=kind==='interior',model=stage.model;
  const task=navigation.start(kind==='reference'?tr('Подгружаю эталон HD6','Loading HD6 reference'):tr('Готовлю прогулку','Preparing walk'));
  try{
    const room=kind==='reference'?(await Promise.all([import('./hd6-actions.js'),
      import('./hd6-surfaces.js').then(module=>module.prepareTile())]))[0]:null;
    if(interior)await prepareInterior();
    else if(tentActive())await prepareShelter();
    if(kind!=='frame'||tentActive())await spaceUI.ready();
    if(!await task.paint()||model!==stage.model||pendingFrame()||((kind!=='frame'||tentActive())&&pendingLayout()))return;
    if(kind!=='frame'&&stage.clearingKey!==stage.timeOfDay){
      if(!await task.paint(tr('Готовлю окружение','Preparing site')))return;
      await stage.prepareSite();
      if(!task.current()||model!==stage.model||pendingFrame()||pendingLayout())return;
    }
    if(interior){
      if(!spaceUI.suspend())return;
      // Build the hidden shell before releasing the planning canvas. A walk
      // must not render an intermediate unfurnished exterior at orbit scale.
      if(!stage.filled)setModelView(true,false);
      stage.planning=false;
    }
    if(stage.placeEntry)$('#placeEntry').click();
    restoreInspector=mobile.matches&&!$('#panel').hidden;
    if(restoreInspector)panel(false);
    if(kind!=='frame'&&!stage.filled)setModelView(true,false);
    else if(kind!=='frame')stage.syncLandscape();
    stage.startInterior(pad,kind,room?.roomWalk);
    if(!stage.walk)finishWalk();
    motion.reveal();
  }catch(error){
    if(!task.current())return;
    console.error(error);
    stage.exitInterior();
    finishWalk();
    if(interior)spaceUI.resume(stage);
    calculationNotice(()=>tr('Не удалось начать прогулку','Walk unavailable'));
  }finally{task.done()}
}
if(stage){
  stage.onInterior=(active,kind)=>{
    if(!active)finishWalk();
    if(!active&&kind==='interior')spaceUI.resume(stage);
    walkLabels();glassControls();
    if(!active&&kind==='interior')$('#spaceView [data-visit]')?.focus({preventScroll:true});
  };
  inside.onclick=()=>stage.walk?stage.exitInterior():visit(workspaceVisit(stage.filled,spaceUI.active));
  $('#hd6Room').onclick=()=>visit('reference');
}
let refreshScale;
for (const [id, key, method, initial=false] of [
  ['surfaceView', 'gran-play-faces', 'setFilled', sample],
  ['cutawayView', 'gran-play-cutaway', 'setCutaway'],
  ['scaleView', 'gran-play-scale', 'setScaleVisible', false]
]) {
  const button = $('#' + id);
  let on;
  const preference=()=>id==='scaleView'&&stage?.filled?'gran-play-scale-filled':key;
  function restore(){
    on=initial&&!(id==='scaleView'&&stage?.filled);
    try { const saved=localStorage.getItem(preference()); if(saved!==null)on=saved==='1'; } catch {}
  }
  restore();
  if(id==='surfaceView'&&(linkedCopy||location.hash==='#group-'+tabs[activeTab].id.slice(4)))on=tabs[activeTab].id==='tab-house';
  if(id==='scaleView')refreshScale=()=>{restore();apply()};
  function apply() {
    stage?.[method](on);
    if(id==='surfaceView'){
      inside.hidden=!stage;
      lightPicker.hidden=!on||!stage;
      $('#frameView').setAttribute('aria-pressed',String(!on));
      if(!on)$('#worldProgress').hidden=true;
      walkLabels();glassControls();syncAccessories();refreshScale?.();
    }
    button.setAttribute('aria-pressed', String(on));
  }
  apply();
  if(id==='surfaceView'){
    setModelView=(next,persist=true)=>{
      if(on!==next)change(next,persist);
      else if(stage?.walk)stage.exitInterior();
      else if(stage?.model){stage.syncLandscape();stage.draw()}
    };
    $('#frameView').onclick=()=>{navigation.cancel();setModelView(false)};
    button.onclick=()=>{navigation.cancel();setModelView(true)};
  }else button.onclick=()=>change(!on);
  function change(next,persist=true){
    on=next;
    apply();
    if(persist)try { localStorage.setItem(preference(), on ? '1' : '0'); } catch {}
  };
}
$('#fit').onclick = () => stage?.fit(true);
let portTarget;
function renderPortHint(){
  if(portTarget!=null)$('#portHint').textContent=tr('Нажмите грань купола ')+portTarget+tr(' в сцене. Esc отменяет выбор.');
}
function localizePanel(){
  copyLabel();
  catalogue.label();
  walkLabels();
  structuralUI?.localize();
  $('#panelTabs').setAttribute('aria-label',tr('Настройки','Settings'));
  glassControls();
  syncCatalog();
  const fallback=$('.fallback');
  if(fallback)fallback.textContent=tr('Для 3D нужен WebGL 2. Настройки доступны.','3D requires WebGL 2. Settings are still available.');
  const error=$('#sizeError');
  if(error.dataset.reason)error.textContent=tr(error.dataset.reason)+tr('. Сохранён предыдущий размер.');
  referenceHint();
  sync();
  refreshHelp();
  render();
  showStudy(false);
  spaceUI.refresh();
  renderPortHint();
  renderExport();
  busySeam(seamMessage);
  if($('#calculation').classList.contains('notice'))$('#calculation').textContent=messageText(noticeMessage);
  stage?.scaleGuide?.localize();
}
for(const button of document.querySelectorAll('[data-lang]'))button.onclick=()=>{
  const next=button.dataset.lang;
  if(next===language)return;
  setLanguage(next);
  try{localStorage.setItem('gran-language',next)}catch{}
  localizePanel();
};
localizePanel();
syncWaterView();
if(sharedFrame){
  showFrame(sharedFrame);sharedFrame=null;
  exportState();checkResult();
}else update();
