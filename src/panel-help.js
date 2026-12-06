const hints = {
  studyView:'Голубая точка — центр массы реек. Пунктир — где проверить опоры или стык висящего яруса. Учтён только вес дерева при 500 кг/м³.',
  extendMiddle:'При увеличении длины редактор добавляет ряды ячеек между торцами, если позволяет геометрия.',
  quarterPosts:'Четыре стойки от пола до реек. Редактор ищет симметричные точки контакта и проверяет пересечения.',
  shedCrown:'Наклоняет верхнюю грань для отвода воды. Допустимый уклон зависит от формы соседних ячеек.',
  waterView:'Янтарный цвет отмечает плоские участки, розовый — скаты у низин.',
  stockScale:'При изменении длины рёбер меняется и сечение рейки. Это геометрическая оценка.',
  stockCompensate:'Увеличивает глубину заготовки с учётом материала, который уйдёт при скосе.'
};
const tip=document.createElement('div');
tip.id='panelHelp';
tip.role='tooltip';
tip.hidden=true;
document.body.append(tip);
let current;
function close(){
  current?.setAttribute('aria-expanded','false');
  current=null;
  tip.hidden=true;
}
for(const [id,text] of Object.entries(hints)){
  const input=document.getElementById(id);
  const label=input.closest('label');
  const row=document.createElement('div');
  row.className='help-row';
  label.before(row);
  const button=document.createElement('button');
  button.type='button';
  button.className='help-button';
  button.setAttribute('aria-label','О настройке «'+label.textContent.trim()+'»');
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls',tip.id);
  row.append(label,button);
  function show(){
    close();
    current=button;
    button.setAttribute('aria-expanded','true');
    tip.textContent=text;
    tip.hidden=false;
    const rect=button.getBoundingClientRect();
    tip.style.left=Math.max(12,rect.right-tip.offsetWidth)+'px';
    tip.style.top=(rect.top>tip.offsetHeight+16?rect.top-tip.offsetHeight-6:rect.bottom+6)+'px';
  }
  button.onpointerenter=e=>{if(e.pointerType==='mouse')show()};
  button.onpointerleave=e=>{if(e.pointerType==='mouse'&&current===button)close()};
  button.onfocus=()=>{if(button.matches(':focus-visible'))show()};
  button.onblur=()=>{if(current===button)close()};
  button.onclick=e=>{if(current===button&&e.pointerType==='touch')close();else show()};
}
document.addEventListener('pointerdown',e=>{if(!current?.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.getElementById('scrollPanel').addEventListener('scroll',()=>{
  if(!current)return;
  const rect=current.getBoundingClientRect();
  if(!current.matches(':hover')&&!current.matches(':focus-visible'))return close();
  tip.style.top=(rect.top>tip.offsetHeight+16?rect.top-tip.offsetHeight-6:rect.bottom+6)+'px';
});
window.addEventListener('resize',close);
