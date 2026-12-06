import {domePicker} from './dome-picker.js';
import {areaControl,areaSetting,cellLimits,panelSizes} from './modular-shell.js';
import {lateral,spacing,setSpacing,preservesJoints} from './joint-position.js';
import {frameStudy} from './frame-study.js';
import {designs,makeDesign} from './gallery.js';
import {append, resizeCount, addWings, syncWings} from './composition.js';
import {groundGap} from './joint-focus.js';
import {makeDemo, migrateComposition} from './design-state.js';
import {defaultBearing} from './docking.js';
import {dist, season} from './geometry.js';
import {buildFrame,jointConflict} from './model.js';
import {findTrial,trialConfig} from './joint-trials.js';
import './ui-icons.js';
import './panel-help.js';
import {scene} from './ten-scenes.js';
import {footprintChange} from './footprint-change.js';
import {rebuild,autoTower} from './rebuild.js';

const $ = selector => document.querySelector(selector);
const format = (n, digits = 2) => Number.isFinite(n)
  ? n.toLocaleString('ru-RU', {maximumFractionDigits: digits}) : '—';
const defaults = {width: 95, depth: 45, proportional: false, compensate: false};
const materialDefaults = {from: 12, to: 17, kw: .25, kt: .12, kl: .006};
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
  const saved = sample ? null : JSON.parse(localStorage.getItem(storageKey));
  const composition = saved?.c && migrateComposition(saved.c);
  if (composition && ['row', 'court', 'temple'].includes(composition.type)
      && composition.nodes?.length >= 1 && composition.nodes.length <= 8
      && composition.nodes.every((n, i) => Number.isInteger(n.id)
        && (n.bearing == null || Number.isFinite(n.bearing) && Math.abs(n.bearing) <= 180)
        && (n.depth == null || Number.isFinite(n.depth))
        && (n.offset == null || Number.isFinite(n.offset))
        && ['w', 'l', 'h'].every(k => Number.isFinite(n[k]) && n[k] >= .1)
        && (i === 0 || ['left', 'right', 'top', 'back', 'front'].includes(n.dir)
          && composition.nodes.slice(0, i).some(p => p.id === n.parent)))) {
    c = {...composition,freePlacement:true,strictPanels:true};
    if(c.maxCellArea!=null)c.maxCellArea=areaSetting(c.maxCellArea);
    c.serial = Math.max(Number.isInteger(c.serial) ? c.serial : 1, ...c.nodes.map(n => n.id));
    const valid = (value, min, max, fallback) => Number.isFinite(value) && value >= min && value <= max ? value : fallback;
    c.stock = {
      width: valid(c.stock?.width, 20, 300, defaults.width),
      depth: valid(c.stock?.depth, 10, 300, defaults.depth),
      proportional: c.stock?.proportional === true,
      compensate: c.stock?.compensate === true
    };
    for (const [k, hi] of Object.entries({from: 30, to: 30, kw: .8, kt: .8, kl: .1}))
      material[k] = valid(saved.material?.[k], k === 'from' || k === 'to' ? 5 : 0, hi, materialDefaults[k]);
    active = c.nodes.some(n => n.id === saved.active) ? saved.active : c.nodes[0].id;
  }
} catch {}

const node = () => c.nodes.find(n => n.id === active);
const stamp = () => JSON.stringify({c, active, material});
function store() {
  try { localStorage.setItem(storageKey, stamp()); } catch {}
}
let refitModel=false, focusedLink=null;
function remember() {
  cancelDock();dockNote=null;
  $('#resetNote').hidden=true;
  const s = stamp();
  if (history.at(-1) !== s) {
    history.push(s);
    if (history.length > 50) history.shift();
  }
  $('#undo').disabled = !history.length;
}
$('#undo').onclick = () => {
  if(positionWorker){cancelPosition();return}
  if (!history.length) return;
  if(!$('#resetNote').hidden){refitModel=true;$('#resetNote').hidden=true}
  ({c, active, material} = JSON.parse(history.pop()));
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
$('#restoreReset').onclick=()=>{$('#undo').click();$('#resetModel').focus()};

function panel(open, focus = false) {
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
  b.title=all?'Свернуть все разделы':'Развернуть все разделы';
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',String(all));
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
  const {min, max, step = 1, unit = '', exact = true, read, write, describe, quick, live = false} = options;
  const wrap = document.createElement('div');
  wrap.className = 'slider';
  wrap.innerHTML = '<div class="fieldline"><label for="r-' + id + '">' + label + '</label><span class="val">'
    + (exact ? '<input id="n-' + id + '" type="number" step="any" aria-label="' + label + ', точное значение"><em>' + unit + '</em>'
      : '<output id="n-' + id + '" for="r-' + id + '"></output>')
    + '</span></div><input id="r-' + id + '" type="range">';
  $(parent).append(wrap);
  const number = wrap.querySelector('#n-' + id), range = wrap.querySelector('input[type=range]');
  const name = wrap.querySelector('label');
  range.step = step;
  let dragging = false, deferred = false, lastPreview = 0;

  function sync() {
    const value = read(), low = Math.round((typeof min === 'function' ? min() : min) * 1e9) / 1e9;
    const upper = typeof max === 'function' ? max() : max;
    // Keep an imported or precisely typed value in view and the range on its step grid.
    const high = Math.round((low + Math.max(1, Math.ceil((Math.max(upper, value) - low) / step - 1e-8)) * step) * 1e9) / 1e9;
    const caption = describe ? describe(value) : format(value, 3) + (unit === '°' ? unit : unit ? ' ' + unit : '');
    const currentLabel = typeof options.label === 'function' ? options.label() : label;
    name.textContent = currentLabel;
    range.min = low;
    range.max = high;
    range.value = value;
    range.style.setProperty('--fill', 100 * (Number(range.value) - low) / (high - low) + '%');
    range.setAttribute('aria-valuetext', caption);
    if (exact) {
      number.min = low;
      number.max = options.exactMax?.() ?? high;
      if(options.openRange){number.removeAttribute('min');number.removeAttribute('max')}
      number.setAttribute('aria-label', currentLabel + ', точное значение' + (unit ? ', ' + unit : ''));
      number.value = Math.round(value * 1e6) / 1e6;
    } else number.textContent = caption;
  }
  function apply(value) {
    write(value);
    if (quick) { sync(); renderRailDetails(); }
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
    if(id==='spacing')range.setAttribute('aria-describedby','spacingHint');
    range.onkeydown=e=>{if(e.key==='Escape'){cancelPosition();sync()}};
    number.oninput=()=>{if(positionWorker){const draft=number.value;cancelPosition();number.value=draft}};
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
let positionWorker=null;
function cancelPosition(){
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
  if(!m || frame || seamWorker || dockWorker){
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
  const job=positionWorker={area};
  if(area){
    $('#cellPending').hidden=false;
    $('#r-cellArea').value=value;
    $('#r-cellArea').oninput();
  }
  $('#undo').disabled=false;
  exportState();
  function finish(result){
    if(positionWorker!==job)return;
    cancelPosition();
    if(stamp()!==base)return;
    if(!result?.strictPanels || !Array.isArray(result.joints)){
      calculationNotice(area?'Не удалось проверить площадь. Сохранена прежняя сетка.':'Не удалось проверить стык. Положение не изменено.');return;
    }
    if(area&&(!preservesJoints(m,result)||!panelSizes(result.faces,candidate.maxCellArea).within)){
      calculationNotice('Для этой площади не удалось сохранить стык. Оставлена прежняя сетка.');return
    }
    if(!preservesJoints(m,result)){
      calculationNotice('Здесь стык разомкнётся. Оставлено прежнее положение.');return;
    }
    remember();
    c=candidate;
    if(area)selectedRail=null;
    valid=stamp();
    sync();
    showFrame(result,true);
    store();
    checkResult();
  }
  job.timer=setTimeout(()=>{
    try{
      const worker=job.worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=event=>finish(event.data?.frame);
      worker.onerror=worker.onmessageerror=()=>finish(null);
      job.timer=setTimeout(()=>finish(null),60000);
      worker.postMessage({position:candidate});
    }catch{finish(null)}
  },100);
}
const writeJoint = k => value => { const n = jointNode(); if (n){n[k] = value;syncWings(c,n)} };

slider('count', '#compositionControls', 'Количество куполов', {
  min: 1, max: 8, unit: 'шт.', exact: false, read: () => c.nodes.length,
  write: value => {
    $('#jointSettings').open=false;
    resizeCount(c, value);
    if (!node()) active = c.nodes.at(-1).id;
  }
});
const spacingLimit=()=>Math.ceil(Math.max(6,Math.abs(spacing(c)),...lateral(c).flatMap(n=>[n.w,n.l])));
slider('spacing','#compositionControls','Ближе / дальше',{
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
const referenceLabel='Исходный дом 6 × 6 × 3,2 м · максимум '+format(cellLimits.maxArea)+' м² · средняя '+format(cellLimits.meanArea)+' м²';
$('#resetCellArea').title=referenceLabel;
$('#resetCellArea').setAttribute('aria-label','Вернуть эталонную площадь. '+referenceLabel);
$('#resetCellArea').onclick=()=>{
  if(positionWorker?.area||areaSetting(c.maxCellArea)!==areaControl.initial)setCellArea(areaControl.initial)
};
for (const [k, label, max] of [['w', 'Ширина', 18], ['l', 'Длина основания', 22], ['h', 'Высота', 12]]) {
  slider(k, '#dimensions', label, {
    min: .1, max, exactMax: () => Math.max(1000, node()[k]),
    step: .05, unit: 'м', read: () => node()[k], write: writeNode(k)
  });
}
slider('bearing', '#jointAngle', 'Направление стыка', {
  min: -180, max: 180, step: 5, unit: '°', read: bearing, write: writeJoint('bearing')
});
slider('depthOffset', '#jointDepth', 'Глубина стыка', {
  min: () => -travelRange('depth'), max: () => travelRange('depth'), openRange:true,
  step: .05, unit: 'м', read: () => jointNode()?.depth ?? 0, write: writeJoint('depth'), live: true
});
slider('summit', '#jointVertical', 'Вверх / вниз · высота башни', {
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
for (const [k, label, min] of [['width', 'Ширина поперёк шва', 20], ['depth', 'Глубина по нормали', 10]]) {
  slider(k, '#stockControls', label, {
    min, max: 300, step: 1, unit: 'мм', read: () => c.stock[k], write: value => { c.stock[k] = value; },
    label: k === 'depth' ? () => c.stock.compensate ? 'Остаток после скоса' : label : undefined
  });
}
for (const [k, parent, label, min, max, step, unit] of [
  ['from', '#moistureControls', 'При сборке', 5, 30, 1, '%'],
  ['to', '#moistureControls', 'При эксплуатации', 5, 30, 1, '%'],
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
  if(!next){calculationNotice('Собрать замкнутую сетку не удалось.');$('#strictResult').textContent='Замкнутая сетка для этих размеров не найдена. Исходная форма сохранена.';return}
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
  for (const refresh of controls.values()) refresh();
  $('#r-spacing').closest('.slider').hidden=$('#spacingHint').hidden=!lateral(c).length;
  const side = sideNodes(), link = jointNode(), pickerForJoint = $('#jointSelect');
  for (const id of ['jointPicker', 'jointAngle', 'jointDepth', 'jointOffset']) $('#' + id).hidden = !link;
  $('#centerShift').hidden=!link||!(link.shiftX||link.shiftZ||link.offset);
  $('#wings').disabled=c.nodes.length>6;
  const vertical=link?.dir==='top';
  $('#jointVertical').hidden=!vertical;
  if(vertical)for(const id of ['jointAngle','jointDepth'])$('#'+id).hidden=true;
  for(const k of ['w','l'])for(const prefix of ['r-','n-'])$('#'+prefix+k).disabled=!!node().fitSeat;
  const links = side.map(n => [String(n.id), 'Купола ' + n.parent + ' и ' + n.id]);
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
  $('#growTop').title = occupied ? 'Здесь уже есть верхний купол' : 'Добавить купол сверху';
  $('#undo').disabled = !history.length;
  const selected=designs.find(([id])=>id===c.design);
  $('#designName').textContent=selected?.[1]??'Выбрать форму';
  $('#gallery summary use').setAttribute('href','./assets/shapes.svg#'+(selected?.[0]??'home'));
  for(const button of $('#presets').children)
    button.setAttribute('aria-pressed',String(button.dataset.design===c.design));
  syncDomePicker(m,active);
}

const row = (label, value) => '<div class="row"><span>' + label + '</span><strong>' + value + '</strong></div>';
const mm = value => format(value, 1) + ' мм';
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
  const pts = section.map(([a,b]) => [120 + (a - cx) * scale, 48 - (b - cy) * scale].map(v => v.toFixed(2)).join(',')).join(' ');
  return '<svg class="rail-profile" role="img" aria-label="Поперечное сечение после продольного скоса" viewBox="0 0 240 96">'
    + '<polygon points="' + pts + '" fill="#dfb17a" stroke="#48301c" stroke-width="1.5"/></svg>';
}
function renderRailDetails() {
  const rail = m?.rails.rails[selectedRail];
  if (!rail) {
    $('#railDetails').textContent = 'Выберите ребро в сцене или в списке.';
    $('#seasonStats').textContent = 'Выберите рейку в предыдущем разделе.';
    return;
  }
  const metrics = [
    row('Длина по контуру', mm(dist(rail.a, rail.b) * 1000)),
    row('Сечение в модели', stockLabel(rail.width, rail.depth) + ' мм'),
    row('Поворот между гранями', Number.isFinite(rail.fold)?degrees(Math.abs(rail.fold)) + (rail.fold < -.01 ? ' внутрь' : ''):'—'),
    row('Продольный скос', degrees(rail.bevel)),
    row('Потеря глубины', mm(rail.loss)),
    row('Остаток глубины', mm(rail.remaining))
  ];
  if(rail.solid?.limitedSection)metrics.push(row('Потеря ширины у верхней кромки',mm(rail.solid.sectionWidthLoss)));
  const keys=new Set(rail.signature.split(','));
  const angles=new Map();
  for(const f of m.faces)if(keys.has(f.faceKey))angles.set(f.faceKey,Math.atan2(Math.hypot(f.n[0],f.n[2]),f.n[1])*180/Math.PI);
  if(angles.size)metrics.push(row('Наклон смежных граней',Array.from(angles.values(),degrees).join(' / ')));
  if (Number.isFinite(rail.stockLength)) metrics.splice(1, 0, row('Длина тела рейки', mm(rail.stockLength)));
  for (const [label, planes, contact] of [['Торец А', rail.solid?.endAPlanes,rail.solid?.endAContact], ['Торец Б', rail.solid?.endBPlanes,rail.solid?.endBContact]]) {
    const cuts = planes?.map(plane => degrees(plane.cut));
    if (cuts?.length) metrics.push(row(label, [...new Set(cuts)].join(' / ')));
    if(Number.isFinite(contact?.contactRatio)) metrics.push(row('Контакт · '+label.toLowerCase(),format(contact.contactArea,0)+' мм² · '+format(contact.contactRatio*100,1)+'%'));
  }
  const problems = (rail.issues || []).map(issue => issueLabel[issue]).filter(Boolean);
  if([rail.solid?.endAContact,rail.solid?.endBContact].some(end=>end?.contactArea===0))problems.push('торец без площади контакта');
  if(rail.noContact)problems.push('граней торца без контакта · '+rail.noContact);
  if (rail.clashes?.length) problems.push('пересечения с рейками № ' + rail.clashes.slice(0, 5).map(i => i + 1).join(', '));
  if (rail.solid?.valid === false && !problems.length) problems.push('не удалось построить тело рейки');
  $('#railDetails').innerHTML = profileDiagram(rail) + metrics.join('')
    + ([rail.solid?.endAContact,rail.solid?.endBContact].some(end=>end?.contactArea>0)?'<small>Голубым показаны участки контакта выбранной рейки.</small>':'')
    + (problems.length ? '<small class="notice">' + problems.join(' · ') + '</small>' : '')
    + (rail.solid?.groundCut ? '<small>Низ подрезан плоскостью пола.</small>' : '');
  const delta = (n, k) => {
    const value = season(n, material.from, material.to, material[k]);
    return (value > 0 ? '+' : '') + format(value, 3) + ' мм';
  };
  $('#seasonStats').innerHTML = row('Ширина', delta(rail.width, 'kw'))
    + row('Глубина', delta(rail.depth, 'kt')) + row('Длина', delta(rail.stockLength ?? dist(rail.a, rail.b) * 1000, 'kl'));
}
function rails(part) {
  const summary = m.rails.summaries.byOwner[part.id], all = m.rails.rails;
  const indices = all.filter(r => r.owners.includes(part.id)).map(r => r.index);
  if (!indices.includes(selectedRail)) selectedRail = null;
  const picker = $('#railSelect');
  const options = [new Option('Выбрать', ''), ...indices.map(index =>
    new Option((all[index].seam ? 'Стык № ' : 'Ребро № ') + (index + 1), index))];
  if (picker.options.length !== options.length || options.some((opt, i) =>
    opt.value !== picker.options[i]?.value || opt.text !== picker.options[i]?.text)) picker.replaceChildren(...options);
  picker.value = selectedRail ?? '';
  $('#worstRail').disabled = indices.length === 0;
  $('#stockValue').textContent = stockLabel(summary.width, summary.depth);
  const validation = m.rails.validation || {};
  const trouble = summary.insufficient || validation.invalid || validation.clashes;
  $('#stockValue').classList.toggle('notice', !!trouble);
  $('#railChecks').innerHTML = row('Сечение выбранного купола', stockLabel(summary.width, summary.depth) + ' мм')
    + (c.stock.compensate && Number.isFinite(m.rails.effectiveDepth)
      ? row('Глубина заготовки · база', mm(m.rails.effectiveDepth)) : '')
    + row('Макс. скос / потеря глубины', degrees(summary.maxBevel) + ' / ' + mm(summary.maxLoss))
    + row('Наименьший остаток глубины', mm(summary.minRemaining))
    + (summary.insufficient ? '<small class="notice">Сечение или зазор у торцов требуют проверки у '
      + summary.insufficient + ' реек купола.</small>' : '')
    + (validation.invalid || validation.clashes ? '<small class="notice">По композиции · реек с ошибками '
      + (validation.invalid || 0) + ', пересечений ' + (validation.clashes || 0) + '.</small>' : '')
    + (validation.noContact ? '<small class="notice">Торцы без перекрытия · ' + validation.noContact + '</small>' : '')
    + (validation.affectedSeams ? '<small class="notice">Рёбер соединения с замечаниями · ' + validation.affectedSeams + '</small>' : '');
  renderRailDetails();
}
function render() {
  syncDomePicker(m,active);
  const part = m?.parts.find(p => p.id === active);
  if (!part) return;
  exportState();
  const sizes=panelSizes(m.faces,c.maxCellArea);
  $('#cellSummary').textContent='Ячеек '+m.faces.length+' · в среднем '+(m.faces.length?format(sizes.meanArea)+' м²':'—');
  $('#cellWarning').hidden=sizes.within;
  $('#cellWarning').textContent=sizes.within?'':'Стык выходит за пределы ячейки. Макс. площадь '+format(sizes.maxArea)+' м².';
  const strict=m.strictPanels,notice=$('#strictResult');
  $('#rebuild').hidden=!strict||strict.complete||m.parts.length<2;
  const reports=[];
  if(c.nodes[1]?.fitSeat&&strict?.unified?.some(g=>g.kind==='strict-roof'))reports.push('Основание башни '+format(c.nodes[1].w)+' × '+format(c.nodes[1].l)+' м · глубина рейки '+format(m.rails.effectiveDepth,1)+' мм.');
  if(c.change)reports.push('После сборки из исходного основания выбыло ≈ '+format(c.change.lost,1)+' м², добавилось ≈ '+format(c.change.gained,1)+' м².');
  if(!$('#rebuild').hidden)reports.push('Общая крыша изменит основание и может убрать башню.');
  if(strict&&!strict.complete)reports.push('Оболочка не замкнута. Без модулей осталось '+format(strict.missingArea)+' м².');
  for(const g of strict?.unified??[]){
    const delta=g.volumeChange??g.volumeFraction;
    const err=g.maxDeviation;
    if(g.kind==='strict-roof'){reports.push('Башня на пятиугольном основании · '+g.panels+' панелей.');continue}
    reports.push('Общая оболочка '+g.ids.slice().sort((a,b)=>a-b).join('–')+' · панелей '+g.panels+'.'+
      (Number.isFinite(delta)?' Объём '+(delta>=0?'+':'')+format(delta*100,1)+'%.':'')+
      (Number.isFinite(err)?' Отклонение по замерам до '+format(err)+' м.':''));
  }
  notice.hidden=!reports.length;notice.textContent=reports.join(' ');notice.classList.toggle('notice',!!strict&&!strict.complete);
  const t = part.template, s = hexLengths(part), grid = part.local.meshInfo;
  const inputs = node();
  const partDim = [inputs.w, inputs.l, inputs.h].map(v => format(v));
  $('#formValue').textContent = partDim.join(' × ') + ' м';
  const lines = ['Шестиугольники ' + t.hex + ' · Пятиугольники ' + t.pent + ' · Половинки ' + t.half];
  if (part.joint === 'top-preview') lines.push('Верхний ярус стоит отдельно. Переход не рассчитан.');
  if (part.assembledDimensions && ['w','l','h'].some(k => Math.abs(part.assembledDimensions[k] - inputs[k]) > .01))
    lines.push('Габариты в сцене ' + ['w','l','h'].map(k => format(part.assembledDimensions[k])).join(' × ') + ' м');
  if (Number.isFinite(s.min)) lines.push('Стороны шестиугольников ' + format(s.min * 1000, 0) + '–' + format(s.max * 1000, 0) + ' мм'
    + (grid?.target ? ' · ориентир ' + format(grid.target * 1000, 0) + ' мм' : ''));
  if(part.local.strictLayout?.fallback)lines.push('При этих габаритах выбрана округлая раскладка из пяти- и шестиугольников.');
  const extension=part.local.extension;
  const slope=part.local.crownSlope;
  if(extension?.continuous&&slope?.actualPercent>0&&slope.actualPercent<slope.requestedPercent-.001)lines.push('Уклон вершины уменьшен до '+format(slope.actualPercent)+' %.');
  if(extension?.added>1e-5){
    const panels=extension.panelSizes;
    lines.push((extension.continuous?'Удлинение по габаритам ':'Вставка ')+format(extension.added)+' м'+(panels?' · крупнейшая панель вставки '+format(panels.middle.maxArea)+' м²':''));
    if(panels&&!panels.within)lines.push('Размеры панели выходят за ориентир исходного купола.');
  }
  $('#postInfo').hidden=!m.postStudy;
  if(m.postStudy?.type==='tower'){
    const {posts,reason}=m.postStudy;
    $('#postInfo').textContent='Стойки башни · '+posts.length+' шт. '+(posts.length?'Необходимость и сечение требуют расчёта.':reason||'Подходящие места опирания не найдены.');
  }else if(m.postStudy)$('#postInfo').textContent=m.postStudy.posts.length?'Четыре стойки у четвертей плана. Сдвиг до реек · '+format(m.postStudy.posts[0].displacement*100,0)+' см. Необходимость и сечение требуют расчёта.':'Для этой формы четыре подходящих места опирания не найдены.';
  if(t.cut||t.transition)lines.push('Подрезанные модули '+(t.cut||0)+' · Доборные панели '+(t.transition||0));
  if (grid?.atLimit) lines.push('Достигнут предел числа блоков. Диапазон сторон может вырасти.');
  $('#cellCounts').textContent='Шестиугольников '+t.hex+' · Пятиугольников '+t.pent+(t.half?' · Половинок '+t.half:'');
  $('#templateInfo').replaceChildren(...lines.slice(1).flatMap((line, i) => i ? [document.createElement('br'), line] : [line]));

  const link = jointNode();
  const current = link ? jointPart() : part;
  const message = $('#jointInfo'), j=current?.connection;
  message.textContent=({bridge:'Построен переход между выбранными гранями.',contained:'Купол целиком внутри другого. Видна общая наружная оболочка.',overlap:'Общий объём. Внутренние грани убраны.',touch:'Купола соприкасаются.',open:'Купола стоят отдельно.'})[j?.kind]
    ?? 'Добавьте соседний купол, чтобы настроить стык.';
  if(j?.sideBlend?.kind==='module-band')message.textContent='Общий объём с поясом из целых модулей и доборных панелей.';
  else if(j?.sideBlend)message.textContent='Общий объём. Свод между сечениями · '+format(j.sideBlend.span)+' м.';
  const button=$('#inspectChord'),same=(a,b)=>dist(a,b)<1e-6;
  // A later fill may bury an earlier edge. Offer only an axis still in this frame.
  const examples=(m.localSeams??[]).filter(p=>p.chord&&j&&p.owners.includes(j.a)&&p.owners.includes(j.b))
    .map(({chord})=>({chord,index:m.edges.findIndex(e=>(same(e.a,chord.a)&&same(e.b,chord.b))||(same(e.b,chord.a)&&same(e.a,chord.b)))}))
    .filter(p=>p.index>=0).sort((a,b)=>Number(m.rails.rails[b.index].fit)-Number(m.rails.rails[a.index].fit)
      ||(b.chord.via-b.chord.length)-(a.chord.via-a.chord.length));
  const {index=-1,chord}=examples[0]??{};
  button.hidden=index<0;
  if(j?.localSeam)message.textContent='Соседние грани соединены плоскими доборными панелями.';
  if(index>=0){
    button.dataset.index=index;
    button.textContent='Показать перемычку · '+format(chord.length*1000,0)+' мм ↗';
    button.title='По оси напрямую · '+format(chord.length*1000,0)+' мм. Через прежний узел · '+format(chord.via*1000,0)+' мм.';
  }
  if(j?.mergedShell)message.textContent='Единый купол по общим габаритам. Сетка перестроена. Отклонение от двух исходных поверхностей по лучам до '+format(j.mergedShell.shape.maxRay*1000,0)+' мм.';
  const forms=j&&m.transitions.byJoint.get([j.a,j.b].sort((a,b)=>a-b).join('/'));
  if(forms&&current?.dir!=='top')message.textContent+=forms.hex||forms.pent
    ? ' В стыке · шестиугольных '+forms.hex+', пятиугольных '+forms.pent+', других '+forms.other+'.'
    : ' Доборных панелей · '+forms.other+'.';
  if(j?.kind==='bridge' && j.roofSeat)message.textContent=j.roofSeat.raised
    ? 'Обвязка по сечению на '+format(j.roofSeat.raised,2)+' м выше основания · '+j.roofSeat.sides+' сторон.'
    : (j.roofSeat.overhang?'Наклонная обвязка по всему основанию · ':'Обвязка по всему основанию · ')+j.roofSeat.sides+' сторон.';
  else if(j?.roofFallback && j.kind==='bridge')message.textContent='Переход от грани крыши. Обвязка с уклоном наружу здесь не подобрана.';
  if(j?.strictUnified)message.textContent='Купола объединены общей сеткой из пяти- и шестиугольников.';
  if(j?.incomplete)message.textContent='Стык не закрыт допустимыми модулями. Измените глубину или смещение.';
  if(j?.passageClearance){
    const v=j.passageClearance,width=Math.round(v.width*100),cm=Math.floor((v.height+1e-8)*100);
    message.textContent+=v.ok?' Проверена ширина '+width+' см · высота в свету '+cm+' см.':cm>0?' На ширине '+width+' см просвет '+cm+' см. Нужно 220 см.':'Проход '+width+' × 220 см между помещениями не подтверждён.';
  }
  if(j?.passageClearance?.floorAllowance)message.textContent+=' На чистый пол заложено 10 см.';
  $('#snapJoint').hidden=!link||current?.dir==='top'||!(j?.kind==='open'||j?.incomplete||j?.passageClearance?.ok===false);
  $('#snapJoint').textContent=j?.kind==='open'?'Состыковать купола':j?.incomplete?'Подобрать положение':'Подобрать просвет 220 см';
  if(current?.link?.floorLimited)message.textContent+=' Верхний купол дошёл до земли.';
  if(current?.role==='top')message.textContent=(j?.strictUnified?'Башня по центру грани.':'Стык не замкнут. Измените высоту башни.')+' Опоры не рассчитаны.';
  $('#travelHint').textContent='Глубина ниже нуля раздвигает купола, выше нуля заводит один в другой.';
  $('#manualDock').hidden=true;$('#travelHint').hidden=!link||current?.dir==='top';
  if(link&&(link.reflectFrom||c.nodes.some(n=>n.reflectFrom===link.id)))message.textContent+=' Оба крыла меняются зеркально.';
  if(link&&current?.link){
    const selectOptions=(id,data,value)=>{
      const el=$(id);
      if(el.options.length!==data.length||data.some(([v,t],i)=>el.options[i]?.value!==String(v)||el.options[i]?.text!==t))
        el.replaceChildren(...data.map(([v,t])=>new Option(t,v)));
      el.value=String(value??'');
    };
    selectOptions('#dockParent',c.nodes.slice(0,c.nodes.indexOf(link)).map(p=>[p.id,'Купол '+p.id]),link.parent);
    for(const [key,id,p] of [['parentFace','#portA',m.parts.find(p=>p.id===link.parent)],['childFace','#portB',current]]){
      const names={hex:'Шестиугольник',pent:'Пятиугольник',half:'Половина'};
      selectOptions(id,[['','Авто'],...p.local.faces.map((f,i)=>[i,(i+1)+' · '+names[f.kind]])],link[key]);
    }
  }
  $('#jointValue').textContent = m.joints.length ? String(m.joints.length) : '';
  if(j?.kind==='open'){
    const gap=groundGap(current,m.parts.find(p=>p.id===current.parent));
    if(gap!=null)message.textContent='Купола '+j.b+' и '+j.a+' стоят отдельно. Зазор между исходными основаниями '+format(gap)+' м.';
  }
  if(dockNote?.id===current?.id && dockNote && dockNote.key===JSON.stringify(c))message.textContent+=' '+dockNote.text;
  let issueJoint=j,conflict=current?.link&&j?.kind!=='open'&&jointConflict(m.rails.rails,current.id,current.parent);
  if(!conflict&&j?.kind==='open')for(const other of m.joints){
    if(other.kind==='open'||other.kind==='contained')continue;
    const r=jointConflict(m.rails.rails,other.a,other.b);if(r){conflict=r;issueJoint=other;break}
  }
  const inspect=$('#inspectConflict');inspect.hidden=!conflict;
  if(conflict){
    inspect.dataset.index=conflict.index;inspect.dataset.link=issueJoint.a;
    inspect.textContent='Стык '+issueJoint.b+'–'+issueJoint.a+' · проверить рейку № '+(conflict.index+1)+' ↗';
  }
  $('#sizeHud').textContent = [m.dim.w, m.dim.l, m.dim.h].map(v => format(v)).join(' × ') + ' м';
  $('#numbers').innerHTML = row('Основание на земле',Number.isFinite(m.footprint)?format(m.footprint)+' м²':'Оболочка не замкнута')
    + row('Площадь блоков', format(m.area) + ' м²')
    + row('Объём огибающей', Number.isFinite(m.volume)?format(m.volume)+' м³':'Оболочка не замкнута')
    + row('Длина рёбер', format(m.length) + ' м')
    + row('Общие контуры · ' + m.joints.length,
      format(m.edges.filter(e => e.seam).reduce((sum, e) => sum + dist(e.a, e.b), 0)) + ' м');
  const analysis=m.drainage,counts=analysis?.counts;
  $('#shedCrown').checked=!!c.shedCrown;
  const actual=part.local.crownSlope?.actualPercent??0;
  $('#crownGrade').textContent=c.shedCrown?'Купол '+part.id+' · '+format(actual,actual>0&&actual<.1?3:2)+' %'
    +(part.local.crownSlope?.status==='limited'?' · предел геометрии':part.local.crownSlope?.status==='unavailable'?' · без изменения':''):'';
  if(!counts){$('#waterValue').textContent='';$('#waterStats').textContent='Для проверки стока нужна замкнутая оболочка.'}
  if(counts){
    $('#waterValue').textContent=counts.flatFaces+counts.basins?'Требует внимания':'';
    const apron=part.connection?.roofSeat?.runoff;
    $('#waterStats').innerHTML=row('Горизонтальные грани',counts.flatFaces)+row('Низины без выхода',counts.basins)
      +(Number.isFinite(apron?.minPitch)?row('Уклон фартука',degrees(apron.minPitch)+'–'+degrees(apron.maxPitch)):'');
  }
  rails(part);
}

let valid = defaultState, seamWorker=null, dockWorker=null, seamMessage='', dockNote=null;
function cancelDock(){
 if(positionWorker){cancelPosition();exportState()}
 if(dockWorker){dockWorker.terminate();dockWorker=null;busySeam(seamMessage)}
}

function busySeam(label=''){
  seamMessage=label;
  const text=dockWorker?'Подбираем положение купола…':label;
  $('#seamStatus').textContent=text;$('#seamStatus').hidden=!text;
  $('#snapJoint').disabled=!!dockWorker;
  exportState();
}
function showStudy(){
  const info=$('#studyInfo');
  if(!m)return;
  const visible=$('#studyView').checked;
  info.hidden=false;
  const study=frameStudy(m);
  stage?.showStudy(visible?study:null);
  const lines=['Рейки ≈ '+format(study.mass,0)+' кг'];
  if(study.upperMass)lines.push('верх ≈ '+format(study.upperMass,0)+' кг');
  if(study.detached)lines.push('Ярус без опоры. Проверьте стык');
  else if(m.strictPanels?.complete===false)lines.push('Стык открыт');
  else if(study.sites.length)lines.push('мест для проверки '+study.sites.length);
  else if(!m.postStudy?.posts.length)lines.push('Жёсткость не оценена');
  lines.push('Прочность не проверена');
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
  stage?.show(m,active,refitModel,keepView);refitModel=false;
  showStudy();
  stage?.selectRail(selectedRail);if(focusSill&&selectedRail!=null)stage?.focusRail(selectedRail);
}
let noticeTimer;
function calculationNotice(message){
  const indicator=$('#calculation');
  clearTimeout(noticeTimer);
  indicator.classList.add('notice');
  indicator.textContent=message;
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
function refineSeams(){
  let worker;
  const finish=(message='')=>{worker?.terminate();seamWorker=null;busySeam(message);if(message)calculationNotice(message)};
  try{
    worker=new Worker(new URL('./frame-worker.js',import.meta.url),{type:'module'});
    seamWorker=worker;busySeam('Подбираем модули…');
    worker.onmessage=({data})=>{
      if(worker!==seamWorker)return;
      finish(data.error?'Подбор недоступен · исходный стык':'');
      if(data.frame)showFrame(data.frame,true);
      if(!data.error)checkResult();
    };
    worker.onerror=()=>{if(worker===seamWorker)finish('Подбор недоступен · исходный стык')};
    worker.postMessage(c);
  }catch{finish('Подбор недоступен · исходный стык')}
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
      busySeam();showFrame(current);
      if(preview &&
        (current.strictPanels?!current.strictPanels.complete:(current.rails.validation.invalid || current.rails.validation.clashes)))refineSeams();
      valid = stamp();
      $('#sizeError').hidden = true;
    } catch (error) {
      failure='Расчёт прерван. Попробуйте изменить размеры.';
      if (!(error instanceof RangeError)) {console.error(error);return}
      failure=error.message+'. Сохранён предыдущий размер.';
      ({c, active, material} = JSON.parse(valid));
      if (!m) m = buildFrame(c);
      sync();
      store();
      $('#formStage').open = true;
      $('#sizeError').textContent = error.message + '. Сохранён предыдущий размер.';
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
    stage.beginPortPick(target,index=>{edit(()=>{n[key]=index});if(mobile.matches)panel(true)},()=>{$('#portHint').textContent=''});
    $('#portHint').textContent='Нажмите грань купола '+target+' в сцене. Esc отменяет выбор.';
    if(mobile.matches)panel(false)
  };
window.addEventListener('keydown',e=>{if(e.key==='Escape')stage?.endPortPick()});
$('#manualDock').addEventListener('toggle',()=>{if(!$('#manualDock').open)stage?.endPortPick()});
// Keep the camera and sliders interactive. Manual edits invalidate the pending
// choice even if the worker has already queued its result.
function snap(n,growing=false){
 cancelDock();dockNote=null;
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
    if(fit.quality?.issues)notes.push('Рейки с замечаниями в этом стыке · '+fit.quality.issues+'.');
    for(const j of fit.neighbours??[])if(oldPassages.has(j.a)&&!j.clearance?.ok)
      notes.push('В стыке '+j.b+'–'+j.a+' больше не подтверждён проход 220 см.');
    if(notes.length)dockNote={id,key:JSON.stringify(c),text:notes.join(' ')};
    update();store();
  };
  worker.onerror=()=>{if(worker===dockWorker){finish();note('Подбор недоступен.')}};
  worker.postMessage({config:c,id});
 }catch{finish();note('Подбор недоступен.')}
}
$('#snapJoint').onclick=()=>{const n=jointNode();if(n)snap(n)};
const syncDomePicker=domePicker($('#domeSelect'),select);
$('#jointSelect').onchange = e => select(+e.target.value);
for(const [id,title] of designs){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.design=id;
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
  $('#rebuild').disabled=pending;
  $('#sheetsPdf').disabled=$('#saveModel').disabled=exporting||pending;
  $('#saveEdges').disabled=pending;
  const indicator=$('#calculation');
  const label=positionWorker?'Проверяем стык…':dockWorker?'Подбираем положение…':seamWorker?'Соединяем купола…':'Рассчитываем каркас…';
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
$('#saveEdges').onclick = () => {
  if (pendingFrame()) return;
  const lines = m.edges.map((e, i) => [i + 1, e.owners.join('/'), e.seam ? 'Стык' : 'Ребро',
    format(dist(e.a, e.b) * 1000, 1).replace(/\s/g, '')].join(';'));
  const csv = '\uFEFF№;Купола;Тип;Длина по контуру, мм\r\n' + lines.join('\r\n');
  download(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'gran-contours.csv');
};
async function exportFrame(kind){
  if(pendingFrame()||exporting)return;
  // Capture before the first await. Camera, selection and frame may change while fonts load.
  const snapshot=m,edgeIndex=selectedRail,status=$('#pdfStatus'),pdf=kind==='pdf';
  exporting=true;exportState();status.textContent=pdf?'Готовим PDF…':'Готовим модель…';
  try{
    if(pdf){
      let sceneImage=null;try{sceneImage=stage?.capture(snapshot)}catch{}
      const {makeReport}=await import('./report.js');
      download(await makeReport(snapshot,{edgeIndex,sceneImage}),'Грань — чертежи.pdf');
    }else{
      const [{modelSKP},writer]=await Promise.all([import('./model-skp.js'),import('openskp')]);
      const bytes=await modelSKP(snapshot,writer);
      download(bytes instanceof Blob?bytes:new Blob([bytes],{type:'application/vnd.sketchup.skp'}),'Грань — модель.skp');
    }
    status.textContent='';
  }catch(error){console.error(error);status.textContent=(pdf?'Ошибка PDF. ':'Ошибка экспорта SKP. ')+(error.message||'Повторите скачивание.')}
  finally{exporting=false;exportState()}
}
$('#sheetsPdf').onclick=()=>exportFrame('pdf');
$('#saveModel').onclick=()=>exportFrame('skp');

try {
  const {ExteriorStage} = await import('./exterior-stage.js');
  stage = new ExteriorStage($('#canvas'), (id, edge = null) => {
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
  $('.viewer').insertAdjacentHTML('beforeend', '<small class="fallback">Для 3D нужен WebGL 2. Панель расчёта доступна справа.</small>');
}
for (const [id, key, method, initial=false] of [
  ['surfaceView', 'gran-play-faces', 'setFilled'],
  ['cutawayView', 'gran-play-cutaway', 'setCutaway'],
  ['scaleView', 'gran-play-scale', 'setScaleVisible', true]
]) {
  const button = $('#' + id);
  let on = initial;
  try { const saved=localStorage.getItem(key); if(saved!==null)on=saved==='1'; } catch {}
  function apply() {
    stage?.[method](on);
    if(id==='scaleView')button.title=(on?'Скрыть':'Показать')+' блоки 2 × 2 м';
    button.setAttribute('aria-pressed', String(on));
  }
  apply();
  button.onclick = () => {
    on = !on;
    apply();
    try { localStorage.setItem(key, on ? '1' : '0'); } catch {}
  };
}
$('#fit').onclick = () => stage?.fit(true);
syncWaterView();update();
