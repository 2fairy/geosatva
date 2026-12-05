import {preset, layout, append, resizeCount, fitNeighbour} from './composition.js';
import {MAX_BAYS, totalLength} from './section-shell.js';
import {defaultBearing} from './docking.js';
import {dist, season} from './geometry.js';
import {buildFrame} from './model.js';
import './ui-icons.js';

const $ = selector => document.querySelector(selector);
const format = (n, digits = 2) => Number.isFinite(n)
  ? n.toLocaleString('ru-RU', {maximumFractionDigits: digits}) : '—';
const defaults = {width: 95, depth: 45, proportional: false, compensate: false};
const materialDefaults = {from: 12, to: 17, kw: .25, kt: .12, kl: .006};
const demo = new URLSearchParams(location.search).get('demo');
const sample = ['triple', 'joints'].includes(demo);
const storageKey = sample ? 'gran-demo-' + demo : 'gran-composition-v1';

let c = demo === 'joints' ? preset('court', 4) : preset('row', 1);
let active = demo === 'joints' ? 4 : 1;
let material = {...materialDefaults};
let m, stage, frame = 0, selectedRail = null;
const history = [];
c.nodes[0].size = demo === 'triple' ? 3 : 1;
c.stock = {...defaults, compensate: demo === 'joints'};
const defaultState = JSON.stringify({c, active, material});

try {
  const saved = sample ? null : JSON.parse(localStorage.getItem(storageKey));
  const composition = saved?.c;
  if (composition && ['row', 'court', 'temple'].includes(composition.type)
      && composition.nodes?.length >= 1 && composition.nodes.length <= 8
      && composition.nodes.every((n, i) => Number.isInteger(n.id)
        && (n.size == null || [1, 2, 3].includes(n.size))
        && (n.bays == null || Number.isInteger(n.bays) && n.bays >= 1 && n.bays <= MAX_BAYS)
        && (n.bearing == null || Number.isFinite(n.bearing) && Math.abs(n.bearing) <= 180)
        && ['w', 'l', 'h'].every(k => Number.isFinite(n[k]) && n[k] >= .1 && n[k] <= 1000)
        && (i === 0 || ['left', 'right', 'top', 'back', 'front'].includes(n.dir)
          && composition.nodes.slice(0, i).some(p => p.id === n.parent)))) {
    c = composition;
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
function remember() {
  const s = stamp();
  if (history.at(-1) !== s) {
    history.push(s);
    if (history.length > 50) history.shift();
  }
  $('#undo').disabled = !history.length;
}
$('#undo').onclick = () => {
  if (!history.length) return;
  ({c, active, material} = JSON.parse(history.pop()));
  selectedRail = null;
  update();
  store();
};

function panel(open, focus = false) {
  $('#panel').hidden = !open;
  $('#workspace').classList.toggle('folded', !open);
  $('#showPanel').hidden = open;
  $('#showPanel').setAttribute('aria-expanded', String(open));
  if (focus) $('#' + (open ? 'hidePanel' : 'showPanel')).focus({preventScroll: true});
}
const mobile = matchMedia('(max-width:650px)');
panel(!mobile.matches);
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
  const {min, max, step = 1, unit = '', exact = true, read, write, describe, quick} = options;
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
  let dragging = false, deferred = false;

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
      number.setAttribute('aria-label', currentLabel + ', точное значение');
      number.value = Math.round(value * 1e6) / 1e6;
    } else number.textContent = caption;
  }
  function apply(value) {
    write(value);
    if (quick) { sync(); renderRailDetails(); }
    else if (dragging && (m?.edges.length > 450 || c.nodes.length > 3)) {
      deferred = true;
      sync();
    } else update();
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

const size = () => node().size || 1;
const bearing = () => node().bearing ?? defaultBearing[node().dir] ?? 0;
const bayFactor = () => totalLength(node()) / node().l;
const writeNode = k => value => { node()[k] = value; };

slider('count', '#compositionControls', 'Количество куполов', {
  min: 1, max: 8, unit: 'шт.', exact: false, read: () => c.nodes.length,
  write: value => {
    resizeCount(c, value);
    if (!node()) active = c.nodes.at(-1).id;
  }
});
slider('size', '#dimensions', 'Масштаб', {
  min: 1, max: 3, exact: false, read: size, write: writeNode('size'), describe: n => '×' + n
});
for (const [k, label, max] of [['w', 'Ширина', 12], ['l', 'Длина основы', 16], ['h', 'Высота', 9]]) {
  slider(k, '#dimensions', label, {
    min: () => .1 * size(), max: () => max * size(), exactMax: () => 1000 * size(),
    step: .05, unit: 'м', read: () => node()[k] * size(), write: value => { node()[k] = Math.max(.1, value / size()); }
  });
}
slider('lengthStep', '#dimensions', 'Растянуть по длине', {
  min: 1, max: MAX_BAYS, exact: false, read: () => node().bays || 1, write: writeNode('bays'),
  describe: bays => format(totalLength({...node(), bays}) * size(), 3) + ' м'
});
slider('bearing', '#jointAngle', 'Направление стыка', {
  min: -180, max: 180, step: 5, unit: '°', read: bearing, write: writeNode('bearing')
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
  action();
  update();
  store();
}
$('#growthMode').onchange = e => edit(() => { node().growth = e.target.value; });
$('#stockPreset').onchange = e => {
  if (e.target.value === 'custom') { $('#n-width').focus(); return; }
  edit(() => { [c.stock.width, c.stock.depth] = e.target.value.split(',').map(Number); });
};
$('#stockScale').onchange = e => edit(() => { c.stock.proportional = e.target.checked; });
$('#stockCompensate').onchange = e => edit(() => { c.stock.compensate = e.target.checked; });
function hexLengths(part) {
  const sides = part.local.faces.filter(f => f.kind === 'hex')
    .flatMap(f => f.p.map((p, i) => dist(p, f.p[(i + 1) % f.p.length]))).sort((a, b) => a - b);
  return {min: sides[0], max: sides.at(-1), median: (sides[(sides.length - 1) >> 1] + sides[sides.length >> 1]) / 2};
}
function referenceRatio(part) {
  const ratio = .837 / hexLengths(part).median;
  return ['w', 'h', 'l'].every(k => node()[k] * ratio >= .1 && node()[k] * ratio <= 1000) ? ratio : null;
}
$('#matchReference').onclick = () => {
  const part = layout(c).find(p => p.id === active), ratio = referenceRatio(part);
  if (ratio) edit(() => { for (const k of ['w', 'h', 'l']) node()[k] *= ratio; });
};

function sync() {
  for (const refresh of controls.values()) refresh();
  $('#jointAngle').hidden = !node().parent || node().dir === 'top';
  $('#growthMode').value = node().growth === 'scale' ? 'scale' : 'blocks';
  const crossSection = c.stock.width + ',' + c.stock.depth;
  $('#stockPreset').value = [...$('#stockPreset').options].some(opt => opt.value === crossSection) ? crossSection : 'custom';
  $('#stockScale').checked = c.stock.proportional;
  $('#stockCompensate').checked = c.stock.compensate;
  const occupied = c.nodes.some(n => n.parent === active && n.dir === 'top');
  $('#growLeft').disabled = $('#growRight').disabled = c.nodes.length >= 8;
  $('#growTop').disabled = occupied || c.nodes.length >= 8;
  $('#growTop').title = occupied ? 'Здесь уже есть верхний купол' : 'Добавить купол сверху';
  $('#undo').disabled = !history.length;
  for (const el of document.querySelectorAll('#presets button'))
    el.setAttribute('aria-pressed', String(el.dataset.form === c.type));
  const picker = $('#domeSelect');
  const choices = c.nodes.map(n => [n.id, (n.dir === 'top' ? 'Верхний' : 'Купол') + ' ' + n.id]);
  if (choices.some(([id, name], i) => picker.options[i]?.value !== String(id)
    || picker.options[i]?.textContent !== name) || choices.length !== picker.options.length)
    picker.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
  picker.value = active;
}

const row = (label, value) => '<div class="row"><span>' + label + '</span><strong>' + value + '</strong></div>';
const mm = value => format(value, 1) + ' мм';
const degrees = value => format(value, 1) + '°';
const stockLabel = (width, depth) => format(width, 1) + ' × ' + format(depth, 1);
const issueLabel = {
  depth: 'скос исчерпал глубину',
  ends: 'зоны торцов встретились',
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
  if (Number.isFinite(rail.stockLength)) metrics.splice(1, 0, row('Длина тела рейки', mm(rail.stockLength)));
  const overlap = [];
  for (const [label, planes] of [['Торец А', rail.solid?.endAPlanes], ['Торец Б', rail.solid?.endBPlanes]]) {
    const cuts = planes?.map(plane => degrees(plane.cut));
    if (cuts?.length) metrics.push(row(label, [...new Set(cuts)].join(' / ')));
    if (planes) overlap.push(...planes.filter(plane => Number.isFinite(plane.contactArea) && plane.area > 0)
      .map(plane => 100 * plane.contactArea / plane.area));
  }
  if (overlap.length) metrics.push(row('Перекрытие торца, мин.', format(Math.min(...overlap), 1) + '%'));
  const problems = (rail.issues || []).map(issue => issueLabel[issue]).filter(Boolean);
  if (rail.clashes?.length) problems.push('пересечения с рейками № ' + rail.clashes.slice(0, 5).map(i => i + 1).join(', '));
  if (rail.solid?.valid === false && !problems.length) problems.push('не удалось построить тело рейки');
  $('#railDetails').innerHTML = profileDiagram(rail) + metrics.join('')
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
  const part = m?.parts.find(p => p.id === active);
  if (!part) return;
  const t = part.template, s = hexLengths(part);
  const partDim = [node().w, totalLength(node()), node().h].map(v => format(v * size()));
  $('#formValue').textContent = partDim.join(' × ') + ' м';
  $('#templateInfo').textContent = 'Шестиугольники ' + t.hex + ' · Пятиугольники ' + t.pent + ' · Половинки ' + t.half;
  $('#templateInfo').append(document.createElement('br'), 'Рёбра шестиугольников ' + format(s.min * 1000, 0) + '–' + format(s.max * 1000, 0) + ' мм');
  $('#matchReference').disabled = !referenceRatio(part);
  const joints = m.joints.filter(j => j.a === part.id || j.b === part.id);
  const joint = joints.find(j => j.a === part.parent || j.b === part.parent);
  const message = $('#jointInfo');
  message.textContent = part.joint === 'top-preview' ? 'Верхний ярус отдельно. Переход не рассчитан.'
    : part.joint === 'blocked' ? 'Подходящее место занято. Поверните направление.'
    : part.joint === 'mismatch' ? 'Контуры различаются. Оба купола сохранены целиком.'
    : joint ? 'Стык с куполом ' + part.parent + ' · контур ' + format(joint.width) + ' × ' + format(joint.height) + ' м'
    : m.parts.length === 1 ? 'Добавьте соседний купол, чтобы подобрать стык.' : 'Стыков выбранного купола · ' + joints.length;
  if (joint && Math.abs(Math.sin((bearing() - part.actualBearing) * Math.PI / 360)) > .01)
    message.textContent += ' · грань ' + format(part.actualBearing, 0) + '°';
  $('#jointValue').textContent = m.parts.length > 1 ? joints.length : '';
  $('#fitJoint').hidden = part.joint !== 'mismatch';
  message.classList.toggle('notice', part.joint !== 'joined' && part.joint !== 'root');
  $('#sizeHud').textContent = [m.dim.w, m.dim.l, m.dim.h].map(v => format(v)).join(' × ') + ' м';
  $('#numbers').innerHTML = row('Основание на земле', format(m.footprint) + ' м²')
    + row('Площадь блоков', format(m.area) + ' м²')
    + row('Объём огибающей', format(m.volume) + ' м³')
    + row('Длина рёбер', format(m.length) + ' м')
    + row('Общие контуры · ' + m.joints.length,
      format(m.edges.filter(e => e.seam).reduce((sum, e) => sum + dist(e.a, e.b), 0)) + ' м');
  rails(part);
}

let valid = defaultState;
function remapRail(old, current, index){
  const before=old?.edges[index];if(!before)return null;
  if(before.owners.some(id=>old.parts.find(p=>p.id===id)?.local.faces.length!==current.parts.find(p=>p.id===id)?.local.faces.length))return null;
  const matches=current.edges.filter(e=>e.signature===before.signature);
  return matches.length===1?current.edges.indexOf(matches[0]):null;
}
function update() {
  sync();
  if (frame) cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    frame = 0;
    try {
      const current=buildFrame(c);
      selectedRail=remapRail(m,current,selectedRail);m=current;
      valid = stamp();
      $('#sizeError').hidden = true;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      ({c, active, material} = JSON.parse(valid));
      if (!m) m = buildFrame(c);
      sync();
      store();
      $('#formStage').open = true;
      $('#sizeError').textContent = error.message + '. Сохранён предыдущий размер.';
      $('#sizeError').hidden = false;
    }
    render();
    stage?.show(m, active);
    stage?.selectRail(selectedRail);
  });
}
function select(id, edge = null) {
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
$('#worstRail').onclick = () => {
  const worst = m?.rails.rails.filter(r => r.owners.includes(active))
    .reduce((a, b) => !a || b.bevel > a.bevel ? b : a, null);
  if (worst) select(active, worst.index);
};
$('#fitJoint').onclick = () => {
  const fitted = fitNeighbour(c, active);
  if (fitted) edit(() => { Object.assign(node(), fitted); });
  else $('#jointInfo').textContent = 'Подобрать размеры здесь не удалось. Измените направление стыка.';
};
$('#domeSelect').onchange = e => select(+e.target.value);
for (const el of $('#presets').children) el.onclick = () => edit(() => {
  const stock = c.stock;
  c = {...preset(el.dataset.form), stock};
  active = c.type === 'temple' ? c.nodes[1].id : c.nodes[0].id;
  selectedRail = null;
});
for (const [id, dir] of [['growLeft', 'left'], ['growRight', 'right'], ['growTop', 'top']])
  $('#' + id).onclick = () => edit(() => {
    active = append(c, dir, active).id;
    selectedRail = null;
  });

function download(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
$('#saveEdges').onclick = () => {
  if (!m) return;
  const lines = m.edges.map((e, i) => [i + 1, e.owners.join('/'), e.seam ? 'Стык' : 'Ребро',
    format(dist(e.a, e.b) * 1000, 1).replace(/\s/g, '')].join(';'));
  const csv = '\uFEFF№;Купола;Тип;Длина по контуру, мм\r\n' + lines.join('\r\n');
  download(new Blob([csv], {type:'text/csv;charset=utf-8'}), 'gran-contours.csv');
};
$('#sheetsPdf').onclick = async () => {
  const button = $('#sheetsPdf'), status = $('#pdfStatus');
  button.disabled = true;
  status.textContent = 'Готовим листы…';
  try {
    const snapshot = buildFrame(c), {makeReport} = await import('./report.js');
    download(await makeReport(snapshot, {edgeIndex: selectedRail}), 'Грань — чертежи.pdf');
    status.textContent = '';
  } catch (error) {
    console.error(error);
    status.textContent = 'Не удалось создать PDF. Попробуйте ещё раз.';
  } finally { button.disabled = false; }
};

try {
  const {ExteriorStage} = await import('./exterior-stage.js');
  stage = new ExteriorStage($('#canvas'), (id, edge = null) => {
    select(id, edge);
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
for (const [id, key, method] of [['surfaceView', 'gran-play-faces', 'setFilled'], ['cutawayView', 'gran-play-cutaway', 'setCutaway']]) {
  const button = $('#' + id);
  let on = false;
  try { on = localStorage.getItem(key) === '1'; } catch {}
  function apply() {
    stage?.[method](on);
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
update();
