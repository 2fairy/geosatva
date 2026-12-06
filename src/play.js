import {materialDefaults,woods,timberStudy,solidMeasure,woodDensity,boardEdge} from './timber.js';
import {bindLanguage, language, setLanguage, tr} from './locale.js';
import {domePicker} from './dome-picker.js';
import {orderedSteps} from './cell-steps.js';
import {areaControl,areaSetting,cellLimits,panelSizes} from './modular-shell.js';
import {lateral,spacing,setSpacing,preservesJoints} from './joint-position.js';
import {inspectBoard} from './board-inspector.js';
import {frameStudy} from './frame-study.js';
import {designs,findDesign,makeDesign} from './gallery.js';
import {append, resizeCount, addWings, syncWings} from './composition.js';
import {groundGap} from './joint-focus.js';
import {makeDemo} from './design-state.js';
import {defaults,projectFile,readProject,restoreScene} from './project-file.js';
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
const demo = new URLSearchParams(location.search).get('demo');
const trial=findTrial(new URLSearchParams(location.search).get('trial'));
let openSeam=!!trial && new URLSearchParams(location.search).get('inspect')==='seam';
let openSill=demo==='branch'&&new URLSearchParams(location.search).get('inspect')==='sill';
const caseId=Number(new URLSearchParams(location.search).get("case"))-1;
const experiment=Number.isInteger(caseId)&&caseId>=0&&caseId<10;
const sample = experiment || !!trial || ['tower', 'pair', 'long', 'triple', 'joints', 'depth','bridge','blend','lantern','rain','catchment','side','twins','unequal','shifted','extend','rounded','low','close','mixed','branch','seat'].includes(demo);
const storageKey = sample ? 'gran-demo-' + demo : 'gran-composition-v1';

let {c, active} = makeDemo(demo);
if(experiment){c=scene(caseId);active=1}
if(trial){c=trialConfig(trial);active=c.nodes.find(n=>n.parent)?.id??1}
c.strictPanels=true;
let material = {...materialDefaults};
let exporting=false;
let m, stage, frame = 0, selectedRail = null;
let waterView=['rain','catchment'].includes(demo);
const history = [];
c.stock = {...defaults, compensate: ['joints','depth','bridge','blend'].includes(demo), ...c.stock};
if(demo==='mixed'&&new URLSearchParams(location.search).get('roof')==='1'){
  c.nodes[0].h=3.2;c.nodes[1].depth=1;c.nodes[1].h=1.45;c.nodes[2].h=2.5;
  const next=rebuild(c);
  if(next){history.push(JSON.stringify({c,active,material}));c=next;active=1;$('#undo').disabled=false}
}
if(experiment&&new URLSearchParams(location.search).get('after')==='1'){
 const next=rebuild(c);
 if(next){history.push(JSON.stringify({c,active,material}));next.change=footprintChange(c,next);c=next;active=1;$('#undo').disabled=false}
}
const defaultState = JSON.stringify({c, active, material});

try {
  if(!sample)({c,active,material}=restoreScene(JSON.parse(localStorage.getItem(storageKey))));
} catch {}

const node = () => c.nodes.find(n => n.id === active);
const stamp = () => JSON.stringify({c, active, material});
function store() {
  try { localStorage.setItem(storageKey, stamp()); } catch {}
}
let refitModel=false, focusedLink=null, editingGlass=false;
// Face numbers are local to a grid. Never apply an old pick to a different subdivision.
function glassLayout(model){
  return JSON.stringify([model.parts.map(p=>[p.id,p.local.meshInfo?.template]),model.faces.length,
    model.strictPanels?.unified?.map(u=>[u.kind,u.template,u.panels])]);
}
function manualGlass(){
  return m&&Array.isArray(c.glazing?.cells)&&c.glazing.layout===glassLayout(m)?new Set(c.glazing.cells):null;
}
function glassControls(){
  const visible=!!stage?.filled;
  if(!visible)editingGlass=false;
  $('#glassTools').hidden=!visible;
  $('#canvas').classList.toggle('glass-edit',editingGlass);
  $('#editGlass').setAttribute('aria-pressed',String(editingGlass));
  $('#editGlass span').textContent=editingGlass?tr('Готово','Done')+' · '+(stage?.glassCells?.size??0):tr('Выбрать стёкла','Choose glass');
  $('#clearGlass').hidden=$('#autoGlass').hidden=!editingGlass;
  $('#autoGlass').title=tr('Вернуть исходное остекление','Restore default glazing');
  $('#canvas').setAttribute('aria-label',editingGlass?
    tr('Нажмите ячейку, чтобы сменить стекло на графит или обратно.','Tap a cell to switch between glass and graphite.'):
    tr('Тяните, чтобы вращать. Нажмите на рейку, чтобы выбрать.'));
}
function changeGlass(cells){
  if(!editingGlass||pendingFrame())return;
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
  if(!pendingFrame()&&stage&&JSON.stringify({...previous.c,glazing:undefined})===JSON.stringify({...c,glazing:undefined})
      &&previous.active===active&&JSON.stringify(previous.material)===JSON.stringify(material)){
    c=previous.c;
    stage.setGlazing(manualGlass());
    valid=stamp();store();glassControls();
    $('#undo').disabled=!history.length;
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
  const base=makeDemo(null);
  base.c.stock={...defaults};base.c.strictPanels=true;
  const pristine={c:base.c,active:base.active,material:{...materialDefaults}};
  if(stamp()===JSON.stringify(pristine)){stage?.fit(true);return}
  remember();({c,active,material}=pristine);selectedRail=null;openSeam=false;refitModel=true;
  update();store();$('#resetNote').hidden=false;
};
const more=$('#moreActions'),actions=$('#panelActions');
function showActions(open,focus=false){
  actions.hidden=!open;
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

function panel(open, focus = false) {
  showActions(false);
  $('#panel').hidden = !open;
  $('#workspace').classList.toggle('folded', !open);
  $('#showPanel').hidden = open;
  $('#showPanel').setAttribute('aria-expanded', String(open));
  if (focus) $('#' + (open ? 'hidePanel' : 'showPanel')).focus({preventScroll: true});
}
const mobile = matchMedia('(max-width:650px)');
panel(!mobile.matches);
if (['depth','bridge','blend','lantern','rain','catchment','side','twins','unequal','shifted','close','mixed','branch','seat'].includes(demo) || trial) {
  $('#formStage').open = false;
  $('#jointSettings').open = true;
}
mobile.addEventListener('change', () => panel(!mobile.matches));
$('#showPanel').onclick = () => panel(true, true);
$('#hidePanel').onclick = () => panel(false, true);
const stages=[...document.querySelectorAll('details.stage')];
function stageState(){
  const all=stages.every(d=>d.open),b=$('#allStages');
  b.querySelector('span').textContent=all?tr('Свернуть все разделы'):tr('Развернуть все разделы');
  b.setAttribute('aria-expanded',String(all));
}
for(const d of stages)d.addEventListener('toggle',stageState);
$('#allStages').onclick=()=>{const open=!stages.every(d=>d.open);for(const d of stages)d.open=open;stageState()};
function revealAnchor(){const target=stages.find(d=>'#'+d.id===location.hash);if(target){panel(true);target.open=true;
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))}}
window.addEventListener('hashchange',revealAnchor);revealAnchor();

const controls = new Map();
// The native range owns pointer and keyboard interaction. Exact input is for
// dimensions and other continuous values, while discrete controls show an output.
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
    if (quick) { sync(); renderRailDetails(); showStudy(false); }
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
  if(id==='cellArea'){
    range.setAttribute('aria-describedby','cellSummary');
    number.step=step;
    // A pointer drag previews the limit immediately. Rebuild complex joints
    // only on release, and keep one undo entry per gesture.
    const commit=value=>{
      if(value!==read()||positionWorker?.area)write(value);
      else sync()
    };
    range.oninput=()=>{
      const value=range.valueAsNumber;
      number.value=value;
      range.style.setProperty('--fill',100*(value-min)/(max-min)+'%');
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

const writeNode = k => value => { node()[k] = value; delete node().fitGrid;if(k!=='h')delete node().fitSeat;syncWings(c,node()); };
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
  if(area?areaSetting(c.maxCellArea)===value:JSON.stringify(candidate.nodes)===JSON.stringify(c.nodes)){sync();return}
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
  if(value===areaControl.initial)delete config.maxCellArea;
  else config.maxCellArea=value;
  for(const n of config.nodes){delete n.fitGrid;delete n.hostKey}
}
function setCellArea(value){
  if(c.nodes.length>1)return checkJointPosition(null,'maxCellArea',value);
  edit(()=>{applyCellArea(c,value);selectedRail=null})
}
slider('cellArea','#cellAreaSlider','Макс. площадь ячейки',{
  ...areaControl,unit:'м²',read:()=>areaSetting(c.maxCellArea),write:setCellArea
});
const sizeRange=$('#r-cellSize'),limitDetails=$('#cellLimitDetails'),limitSlider=$('#cellAreaSlider');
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
  const spec=single?{w:part.w,l:part.l,h:part.h,extendMiddle:!!part.extendMiddle,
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
    const current={limit:areaSetting(c.maxCellArea),count:m.faces.length,mean:sizes.meanArea};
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
  if(!step||c.nodes.length!==1||sizeRange.disabled||step.limit===areaSetting(c.maxCellArea))return;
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
  const referenceLabel=tr('Исходный дом 6 × 6 × 3,2 м · максимум ')+format(cellLimits.maxArea)+tr(' м² · средняя ')+format(cellLimits.meanArea)+tr(' м²');
  $('#resetCellArea').title=referenceLabel;
  $('#resetCellArea').setAttribute('aria-label',tr('Вернуть эталонную площадь. ')+referenceLabel);
}
$('#resetCellArea').onclick=()=>{
  if(positionWorker?.area||areaSetting(c.maxCellArea)!==areaControl.initial)setCellArea(areaControl.initial)
};
for (const [k, label, max] of [['w', 'Ширина', 18], ['l', 'Длина', 22], ['h', 'Высота', 12]]) {
  slider(k, '#dimensions', label, {
    min: .1, max, exactMax: () => Math.max(1000, node()[k]),
    step: .05, unit: 'м', read: () => node()[k], write: writeNode(k)
  });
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
    min, max: 300, step: 1, unit: 'мм', read: () => c.stock[k], write: value => { c.stock[k] = value; },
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
$('#stockPreset').onchange = e => {
  if (e.target.value === 'custom') { $('#n-width').focus(); return; }
  edit(() => { [c.stock.width, c.stock.depth] = e.target.value.split(',').map(Number); });
};
$('#extendMiddle').onchange=e=>edit(()=>{node().extendMiddle=e.target.checked;syncWings(c,node())});
$('#quarterPosts').onchange=e=>edit(()=>{node().quarterPosts=e.target.checked});
$('#shedCrown').onchange=e=>edit(()=>{c.shedCrown=e.target.checked;for(const n of c.nodes)delete n.roofSlope});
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
function sync() {
  for(const option of speciesPicker.options)option.textContent=tr(...woods[option.value]);
  speciesPicker.value=material.species;
  for (const refresh of controls.values()) refresh();
  $('#r-spacing').closest('.slider').hidden=$('#spacingHint').hidden=!lateral(c).length;
  const hint=$('#spacingHint');
  hint.textContent=fitNote?.key===JSON.stringify(c)?fitNote.text():
    tr('При перекрытии подберём ближайший стык.','Overlapping domes snap to the nearest joint.');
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
  $('#extendMiddle').checked=node().extendMiddle===true;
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
  const selected=findDesign(c.design);
  describeDesign(selected);
  $('#designName').textContent=tr(selected?.[1]??'Выбрать форму');
  $('#gallery summary use').setAttribute('href','./assets/shapes.svg#'+(selected?.[0]??'home'));
  for(const button of $('#presets').children)
    button.setAttribute('aria-pressed',String(button.dataset.design===c.design));
  syncDomePicker(m,active);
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
function renderRailDetails() {
  const rail = m?.rails.rails[selectedRail];
  $('#boardActions').hidden=!rail?.solid?.valid;
  if (!rail) {
    $('#railDetails').textContent = tr('Выберите рейку в 3D или в списке.');
    $('#seasonStats').textContent = tr('Выберите рейку в разделе «Рейки».');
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
  $('#railDetails').innerHTML = profileDiagram(rail) + metrics.join('')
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
  const indices = all.filter(r => r.owners.includes(part.id)).map(r => r.index);
  if (!indices.includes(selectedRail)) selectedRail = null;
  const picker = $('#railSelect');
  const options = [new Option(tr('Выбрать'), ''), ...indices.map(index =>
    new Option((all[index].seam ? tr('Стык № ') : tr('Ребро № ')) + (index + 1), index))];
  if (picker.options.length !== options.length || options.some((opt, i) =>
    opt.value !== picker.options[i]?.value || opt.text !== picker.options[i]?.text)) picker.replaceChildren(...options);
  picker.value = selectedRail ?? '';
  $('#worstRail').disabled = indices.length === 0;
  $('#stockValue').textContent = stockLabel(summary.width, summary.depth);
  const validation = m.rails.validation || {};
  const trouble = summary.insufficient || validation.invalid || validation.clashes;
  $('#stockValue').classList.toggle('notice', !!trouble);
  const arch=all.find(r=>r.bundle&&r.owners.includes(part.id));
  $('#railChecks').innerHTML = (arch?row(tr('Арка · три детали','Arch · three pieces'),stockLabel(arch.width,arch.depth)+tr(' мм')):'') + row(tr('Сечение купола'), stockLabel(summary.width, summary.depth) + tr(' мм'))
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
function render() {
  syncDomePicker(m,active);
  const part = m?.parts.find(p => p.id === active);
  if (!part) return;
  exportState();
  const sizes=panelSizes(m.faces,c.maxCellArea);
  syncSizes(part,sizes);
  $('#cellWarning').hidden=sizes.within;
  $('#cellWarning').textContent=sizes.within?'':tr('Стык больше ячейки. Макс. площадь ')+format(sizes.maxArea)+tr(' м².');
  const strict=m.strictPanels,notice=$('#strictResult');
  $('#rebuild').hidden=!strict||strict.complete||m.parts.length<2;
  const reports=[];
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
  notice.hidden=!reports.length;notice.textContent=reports.join(' ');notice.classList.toggle('notice',!!strict&&!strict.complete);
  const t = part.template, s = hexLengths(part), grid = part.local.meshInfo;
  const inputs = node();
  const partDim = [inputs.w, inputs.l, inputs.h].map(v => format(v));
  $('#formValue').textContent = partDim.join(' × ') + tr(' м');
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
  if(current?.role==='top')message.textContent=(j?.strictUnified?tr('Башня по центру грани.'):tr('Стык не замкнут. Измените высоту башни.'))+tr(' Опоры не рассчитаны.');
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
      const names={hex:tr('Шестиугольник'),pent:tr('Пятиугольник'),half:tr('Половина')};
      selectOptions(id,[['',tr('Авто')],...p.local.faces.map((f,i)=>[i,(i+1)+' · '+names[f.kind]])],link[key]);
    }
  }
  $('#jointValue').textContent = m.joints.length ? String(m.joints.length) : '';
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
  $('#sizeHud').textContent = [m.dim.w, m.dim.l, m.dim.h].map(v => format(v)).join(' × ') + tr(' м');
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
  rails(part);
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
function showStudy(redraw=true){
  const info=$('#studyInfo');
  if(!m)return;
  const visible=$('#studyView').checked;
  info.hidden=false;
  const study=redraw?frameStudy(m,material):timberStudy(m,material);
  if(redraw)studyLayout={sites:study.sites,detached:study.detached,upperFraction:study.mass?study.upperMass/study.mass:0};
  const kg=n=>'≈ '+format(n,1)+tr(' кг');
  $('#timberStats').innerHTML=row(tr('После запилов','Cut volume'),format(study.volume,4)+tr(' м³',' m³'))
    +row(tr('При сборке','At assembly'),kg(study.mass))
    +row(tr('В работе','In service'),kg(study.serviceMass))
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
  const focusSill=openSill&&(keepView||current.strictPanels?.complete);
  selectedRail=remapRail(m,current,selectedRail);m=current;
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
  stage?.show(m,active,refitModel,keepView,manualGlass());refitModel=false;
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
function refineSeams(previous){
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
      if(data.frame)showFrame(data.frame,!!m);
      valid=stamp();
      if(data.adjusted)calculationNotice(fitNote.text);
      else if(data.error)calculationNotice('Подбор недоступен · исходный стык');
      else checkResult();
    };
    worker.onerror=worker.onmessageerror=()=>worker.onmessage({data:{error:true}});
    worker.postMessage({position:c,fit:!sample});
  }catch{
    if(previous){c=previous;sync();store();render()}
    finish('Подбор недоступен · исходный стык')
  }
}
function remapRail(old, current, index){
  const before=old?.edges[index];if(!before)return null;
  if(before.owners.some(id=>old.parts.find(p=>p.id===id)?.local.faces.length!==current.parts.find(p=>p.id===id)?.local.faces.length))return null;
  const matches=current.edges.filter(e=>e.signature===before.signature);
  return matches.length===1?current.edges.indexOf(matches[0]):null;
}
function update() {
  c.strictPanels=true;cancelDock();

  stage?.endPortPick();
  sync();
  if (frame) cancelAnimationFrame(frame);
  seamWorker?.terminate();seamWorker=null;
  // Give the overlay a paint before synchronous geometry work starts.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(calculateFrame);
  });
  busySeam();
}
function calculateFrame() {
    let failure;
    try {
      if(c.design||(!experiment&&!trial)||c.nodes[1]?.autoTop){
        const fitted=autoTower(c);
        if(fitted!==c){c=fitted;sync();store()}
      }
      const preview=c.freePlacement && c.nodes.length>=2 && c.nodes.filter(n=>n.dir!=='top').length>=2;
      const current=buildFrame(c,{preview});
      busySeam();
      const refining=preview && !current.strictPanels?.complete;
      // Keep the last assembled frame during edits to the same set of domes.
      const prior=refining&&m?.strictPanels?.complete&&!sample?JSON.parse(valid).c:null;
      const previous=prior&&prior.nodes.length===c.nodes.length&&
        prior.nodes.every((n,i)=>n.id===c.nodes[i].id&&n.parent===c.nodes[i].parent&&n.dir===c.nodes[i].dir)
        &&prior.design===c.design?prior:null;
      if(!previous)showFrame(current);
      if(refining)refineSeams(previous);
      else valid=stamp();
      $('#sizeError').hidden = true;
    } catch (error) {
      failure='Расчёт прерван. Попробуйте изменить размеры.';
      if (!(error instanceof RangeError)) {console.error(error);return}
      $('#sizeError').dataset.reason=error.message;
      failure=()=>tr(error.message)+tr('. Сохранён предыдущий размер.');
      ({c, active, material} = JSON.parse(valid));
      if (!m) m = buildFrame(c);
      sync();
      store();
      $('#formStage').open = true;
      $('#sizeError').textContent = failure();
      $('#sizeError').hidden = false;
      busySeam();showFrame(m);
    } finally {
      frame=0;
      exportState();
      if(failure)calculationNotice(failure);
      else if(!seamWorker)checkResult();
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
 $('#railsStage').open=true;$('#railDetails').scrollIntoView({block:'center'});
};
$('#worstRail').onclick = () => {
  const worst = m?.rails.rails.filter(r => r.owners.includes(active))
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
function describeDesign(design){
  $('#designHint').textContent=design?.[5]?tr(design[5]):'';
}
for(const design of designs){
  const [id,title]=design;
  const button=document.createElement('button');
  button.type='button';
  button.dataset.design=id;
  button.onpointerenter=()=>describeDesign(design);
  button.onfocus=()=>describeDesign(design);
  button.onpointerleave=button.onblur=()=>describeDesign(findDesign(c.design));
  button.innerHTML='<svg aria-hidden="true"><use href="./assets/shapes.svg#'+id+'"/></svg><span>'+title+'</span>';
  button.onclick=()=>{
    edit(()=>{
      c={...makeDesign(id),stock:c.stock};
      active=c.nodes[0].id;
      selectedRail=focusedLink=null;
      refitModel=true;
      $('#jointSettings').open=false;
    });
    $('#gallery').open=false;
    $('#gallery summary').focus({preventScroll:true});
    $('#scrollPanel').scrollTop=0;
  };
  $('#presets').append(button);
}
for (const [id, dir] of [['growLeft', 'left'], ['growRight', 'right'], ['growTop', 'top']])
  $('#' + id).onclick = () => {
    let added;
    edit(()=>{
      added=append(c,dir,active);if(dir==='top'){added.autoTop=true;added.offset=added.bearing=0}active=added.id;focusedLink=null;
      $('#jointSettings').open=false;selectedRail=null;
    });
    if(dir!=='top')snap(added,true);
  };

// A finished frame can have missing panels or failed cuts. Only transient
// previews are excluded, so all three files describe the same settled frame.
function pendingFrame(){return !m||!!positionWorker||!!frame||!!seamWorker||!!dockWorker}
function exportState(){
  const pending=pendingFrame();
  for(const button of $('#glassTools').querySelectorAll('button'))button.disabled=pending;
  $('#saveProject').disabled=$('#loadProject').disabled=pending;
  $('#rebuild').disabled=pending;
  $('#boardPdf').disabled=$('#sheetsPdf').disabled=$('#saveModel').disabled=exporting||pending;
  $('#saveEdges').disabled=pending;
  const indicator=$('#calculation');
  const label=positionWorker?.loading?tr('Открываем проект…','Opening project…'):positionWorker?tr('Подбираем стык…','Finding a joint…'):dockWorker?tr('Подбираем положение…'):seamWorker?tr('Соединяем купола…'):tr('Рассчитываем каркас…');
  const running=!!(positionWorker||frame||seamWorker||dockWorker);
  $('#canvas').setAttribute('aria-busy',String(running));
  if(!running && indicator.classList.contains('notice'))return;
  clearTimeout(noticeTimer);
  indicator.classList.remove('notice');
  indicator.hidden=!running;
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
const fileInput=$('#projectFile');
$('#loadProject').onclick=()=>fileInput.click();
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
    const saved=readProject(await file.text());
    if(positionWorker!==job)return;
    // Build the imported frame before replacing the current scene or its autosave.
    const worker=job.worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
    worker.onerror=worker.onmessageerror=fail;
    job.timer=setTimeout(fail,120000);
    worker.onmessage=({data})=>{
      if(positionWorker!==job)return;
      if(!data.frame?.strictPanels)return fail();
      cancelPosition();
      remember();
      ({c,active,material}=saved);
      selectedRail=focusedLink=null;
      stage?.endPortPick();
      refitModel=true;
      $('#gallery').open=$('#jointSettings').open=false;
      $('#sizeError').hidden=true;
      $('#scrollPanel').scrollTop=0;
      valid=stamp();
      sync();showFrame(data.frame);store();
      if(data.frame.strictPanels.complete)calculationNotice(()=>tr('Проект открыт','Project opened'));
      else checkResult();
    };
    worker.postMessage({position:saved.c});
  }catch{fail()}
};
$('#saveEdges').onclick = () => {
  if (pendingFrame()) return;
  const lines = m.edges.map((e, i) => [i + 1, e.owners.join('/'), e.seam ? tr('Стык') : tr('Ребро'),
    format(dist(e.a, e.b) * 1000, 1).replace(/\s/g, '')].join(';'));
  const csv = tr('\uFEFF№;Купола;Тип;Длина по контуру, мм\r\n', '\uFEFFNo.;Domes;Type;Edge length, mm\r\n') + lines.join('\r\n');
  download(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'gran-contours.csv');
};
let exportMessage;
function renderExport(){
  $('#pdfStatus').textContent=exportMessage?.()??'';
}
async function exportFrame(kind){
  if(pendingFrame()||exporting)return;
  // Capture before the first await. Camera, selection and frame may change while fonts load.
  const snapshot=m,edgeIndex=selectedRail,pdf=kind!=='skp',detailOnly=kind==='detail',wood={...material};
  exporting=true;exportState();exportMessage=()=>pdf?tr('Готовим PDF…'):tr('Готовим модель…');renderExport();
  try{
    if(pdf){
      let sceneImage=null;try{if(!detailOnly)sceneImage=stage?.capture(snapshot)}catch{}
      const {makeReport}=await import('./report.js');
      download(await makeReport(snapshot,{edgeIndex,sceneImage,material:wood,detailOnly}),
        detailOnly?tr('Ребро № ','Rail ')+(edgeIndex+1)+'.pdf':tr('Грань — чертежи.pdf'));
    }else{
      const [{modelSKP},writer]=await Promise.all([import('./model-skp.js'),import('openskp')]);
      const bytes=await modelSKP(snapshot,writer);
      download(bytes instanceof Blob?bytes:new Blob([bytes],{type:'application/vnd.sketchup.skp'}),tr('Грань — модель.skp'));
    }
    exportMessage=null;
  }catch(error){console.error(error);exportMessage=()=>(pdf?tr('Ошибка PDF. '):tr('Ошибка экспорта SKP. '))+tr('Повторите скачивание.')}
  finally{exporting=false;renderExport();exportState()}
}
$('#viewBoard').onclick=()=>inspectBoard(m.rails.rails[selectedRail],woodDensity(material),format);
$('#boardPdf').onclick=()=>exportFrame('detail');
$('#sheetsPdf').onclick=()=>exportFrame('pdf');
$('#saveModel').onclick=()=>exportFrame('skp');

try {
  const {ExteriorStage} = await import('./exterior-stage.js');
  stage = new ExteriorStage($('#canvas'), (id, edge = null, cell) => {
    if(editingGlass){
      if(cell==null||pendingFrame())return;
      const cells=new Set(stage.glassCells);
      if(!cells.delete(cell))cells.add(cell);
      changeGlass(cells);
      return;
    }
    const ownerPair=edge==null?null:m.joints.find(j=>j.kind!=='open'&&[j.a,j.b].every(k=>m.rails.rails[edge]?.owners.includes(k)));
    select(ownerPair?.a??id,edge,ownerPair?.a);
    if (mobile.matches) panel(true);
    if (edge != null) {
      $('#railsStage').open = true;
      const scroll = $('#scrollPanel');
      scroll.scrollTop = $('#railsStage').offsetTop - $('#compositionStage').offsetTop;
    }
  });
} catch (error) {
  console.warn(error);
  $('.viewer').insertAdjacentHTML('beforeend', '<small class="fallback"></small>');
}
let refreshScale;
for (const [id, key, method, initial=false] of [
  ['surfaceView', 'gran-play-faces', 'setFilled'],
  ['cutawayView', 'gran-play-cutaway', 'setCutaway'],
  ['scaleView', 'gran-play-scale', 'setScaleVisible', true]
]) {
  const button = $('#' + id);
  let on;
  const preference=()=>id==='scaleView'&&stage?.filled?'gran-play-scale-filled':key;
  function restore(){
    on=initial&&!(id==='scaleView'&&stage?.filled);
    try { const saved=localStorage.getItem(preference()); if(saved!==null)on=saved==='1'; } catch {}
  }
  restore();
  if(id==='scaleView')refreshScale=()=>{restore();apply()};
  function apply() {
    stage?.[method](on);
    if(id==='surfaceView'){glassControls();refreshScale?.()}
    viewLabel(button,on);
    button.setAttribute('aria-pressed', String(on));
  }
  apply();
  button.onclick = () => {
    on = !on;
    apply();
    try { localStorage.setItem(preference(), on ? '1' : '0'); } catch {}
  };
}
$('#fit').onclick = () => stage?.fit(true);
let portTarget;
function renderPortHint(){
  if(portTarget!=null)$('#portHint').textContent=tr('Нажмите грань купола ')+portTarget+tr(' в сцене. Esc отменяет выбор.');
}
function viewLabel(button,on){
  const key = button.id==='surfaceView' ? (on?'Показать каркас':'Заполнить грани')
    : button.id==='cutawayView' ? (on?'Скрыть разрез':'Показать разрез') : null;
  button.title=key?tr(key):(on?tr('Скрыть'):tr('Показать'))+tr(' блоки 2 × 2 м');
  button.setAttribute('aria-label',button.title);
}
function localizePanel(){
  glassControls();
  for(const button of $('#presets').children){
    const [,title,,,,hint]=findDesign(button.dataset.design);
    button.querySelector('span').textContent=tr(title);
    button.setAttribute('aria-description',tr(hint));
  }
  for(const id of ['surfaceView','cutawayView','scaleView']){
    const button=$('#'+id);
    viewLabel(button,button.getAttribute('aria-pressed')==='true');
  }
  const fallback=$('.fallback');
  if(fallback)fallback.textContent=tr('Для 3D нужен WebGL 2. Настройки доступны.','3D requires WebGL 2. Settings are still available.');
  const error=$('#sizeError');
  if(error.dataset.reason)error.textContent=tr(error.dataset.reason)+tr('. Сохранён предыдущий размер.');
  referenceHint();
  stageState();
  sync();
  refreshHelp();
  render();
  showStudy(false);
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
syncWaterView();update();
