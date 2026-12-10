import {tr} from './locale.js';

const hints = {
  canopyRun:['От наружной плоскости двери до края козырька.','Measured from the door face to the canopy edge.'],
  porchDepth:['Стены тамбура продолжаются до козырька. На наклонном фасаде глубина может увеличиться.','Vestibule walls meet the canopy. A sloping facade may require more depth.'],
  position:['Перемещает вход вдоль основания. Можно выбрать место прямо на доме.','Moves the entrance around the base. You can also pick a spot on the house.'],
  deck:['Расстояние от основания дома до края настила.','Distance from the house base to the deck edge.'],
  rampLength:['Длина по горизонтали. Чем длиннее пандус, тем меньше уклон.','Horizontal distance. A longer ramp reduces the slope.'],
  studyView:['Голубая точка — центр тяжести древесины. Пунктир — где проверить опоры. Учитываются готовые рейки и стойки.','Blue marks the centre of mass. Dashed lines show where to check supports. Includes cut rails and posts.'],
  extendMiddle:['При удлинении добавляет ряды ячеек между торцами, если форма позволяет.','Adds rows between the ends as the dome gets longer, if the shape allows.'],
  quarterPosts:['Ищет четыре места, где стойки от пола упрутся в рейки без пересечений.','Finds four places where posts can reach the rails from the floor without crossing other rails.'],
  shedCrown:['Наклоняет верхнюю грань для стока воды. Соседние грани могут ограничить уклон.','Tilts the top face to drain water. Adjacent faces may limit the slope.'],
  waterView:['Показывает, где вода может задержаться на крыше.','Highlights roof areas where water may collect.'],
  stockScale:['Длиннее ребро — толще рейка. Прочность нужно проверить отдельно.','Longer edges use thicker rails. Check strength separately.'],
  stockCompensate:['Добавляет древесину, чтобы после скоса осталась заданная глубина.','Adds extra wood so the rail keeps the specified depth after cutting.'],
  spacing:['Минус сближает купола, плюс раздвигает. Ищем стык с шагом 5 см. Если не получится, попробуем поднять нижний купол.','Negative values bring domes closer. We try spacing in 5 cm steps, then try raising the lower dome.'],
  cellSize:['Вправо — крупнее ячейки, влево — мельче. Каждый шаг меняет число ячеек при тех же размерах дома.','Move right for larger cells and left for smaller ones. Each step changes the cell count while keeping the house dimensions.'],
  cellArea:['Ни одна ячейка не должна превышать этот предел. Разные пределы могут дать одинаковую сетку.','No cell may exceed this limit. Different limits can produce the same grid.'],
  bearing:['Меняет направление от первого купола ко второму в плане.','Changes the direction from the first dome to the second in plan view.'],
  depthOffset:['Отсчёт от касания. При 0 купола только соприкасаются.','Measured from first contact. At zero the domes just touch.'],
  shiftX:['Сдвигает соседний купол влево или вправо в плане.','Moves the adjacent dome left or right in plan view.'],
  shiftZ:['Сдвигает соседний купол вперёд или назад в плане.','Moves the adjacent dome forward or back in plan view.'],
  summit:['Меняет высоту верхнего купола. Проверьте, замкнулся ли стык.','Changes the upper dome height. Check that the joint closes.'],
  width:['Ширина рейки поперёк шва между гранями.','Rail width across the seam between faces.'],
  depth:['Толщина рейки от наружной стороны к внутренней. С запасом укажите размер после скоса.','Thickness from outside to inside. With bevel allowance, enter the finished depth.'],
  density:['Средняя плотность при влажности 12%. Для своей партии введите значение при той же влажности.','Average density at 12% moisture. Enter your batch density at the same moisture level.'],
  from:['Влажность дерева в момент сборки.','Wood moisture when the frame is assembled.'],
  to:['Ожидаемая влажность дерева в готовом доме.','Expected wood moisture in the finished house.']
};
for(const id of ['kw','kt','kl'])hints[id]=['На сколько процентов изменится этот размер, если влажность вырастет, например, с 12 до 13 %.','Percentage change in this dimension if moisture rises, for example, from 12% to 13%.'];

const tip=document.createElement('div');
tip.id='panelHelp';
tip.role='tooltip';
tip.hidden=true;
document.body.append(tip);
const updateLabels=[];
let current;
function close(){
  current?.setAttribute('aria-expanded','false');
  current?.removeAttribute('aria-describedby');
  current=null;
  tip.hidden=true;
}
export function refreshHelp(){
  close();
  for(const update of updateLabels)update();
}
export function addHelp(id,label){
  if(!hints[id])return;
  const button=document.createElement('button');
  button.type='button';
  button.className='help-button';
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls',tip.id);
  label.after(button);
  const update=()=>button.setAttribute('aria-label',tr('О настройке · ','About · ')+label.textContent.trim());
  updateLabels.push(update);
  function show(){
    close();
    current=button;
    tip.textContent=tr(...hints[id]);
    tip.hidden=false;
    button.setAttribute('aria-expanded','true');
    button.setAttribute('aria-describedby',tip.id);
    const rect=button.getBoundingClientRect();
    tip.style.left=Math.max(12,rect.right-tip.offsetWidth)+'px';
    tip.style.top=(rect.top>tip.offsetHeight+16?rect.top-tip.offsetHeight-6:rect.bottom+6)+'px';
  }
  button.onpointerenter=e=>{if(e.pointerType==='mouse')show()};
  button.onpointerleave=e=>{if(e.pointerType==='mouse'&&current===button&&!button.matches(':focus-visible'))close()};
  button.onfocus=()=>{if(button.matches(':focus-visible'))show()};
  button.onblur=()=>{if(current===button)close()};
  button.onclick=e=>{if(current===button&&e.pointerType==='touch')close();else show()};
  return update;
}
for(const id of Object.keys(hints)){
  const label=document.getElementById(id)?.closest('label');
  if(!label)continue;
  const row=document.createElement('div');
  row.className='help-row';
  label.before(row);
  row.append(label);
  addHelp(id,label);
}
document.addEventListener('pointerdown',e=>{if(!current?.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.getElementById('scrollPanel').addEventListener('scroll',close);
window.addEventListener('resize',close);
