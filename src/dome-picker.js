import {language,tr} from './locale.js';
import {silhouette} from './silhouette.js';

export function thumbnail(shape,scale=shape?.scale) {
  const canvas=document.createElement('canvas');
  canvas.width=232;
  canvas.height=144;
  canvas.setAttribute('aria-hidden','true');
  if(!shape)return canvas;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  ctx.lineJoin='round';
  ctx.lineWidth=.94;
  ctx.strokeStyle='#16584d';
  for(const {points,tone} of shape.faces){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(58+(x-shape.x)*scale,36+(y-shape.y)*scale);
    ctx.closePath();
    ctx.fillStyle=['#82b4a0','#acd1bb','#d4e5cd','#f5e6b9'][tone];
    ctx.fill();
    ctx.stroke();
  }
  return canvas;
}

export function liveThumbnail(model){
  const shape=silhouette(model.faces);
  const icon=thumbnail(shape,shape?.scale);
  icon.className='liveShape';
  return icon;
}

export function domePicker(menu,select){
  const summary=menu.querySelector('summary');
  const list=menu.querySelector('.presets');
  let previous,locale;
  const choices=new Map();
  return (model,active)=>{
    if(!model)return;
    if(previous!==model||locale!==language){
      locale=language;
      previous=model;
      choices.clear();
      list.replaceChildren();
      const shapes=model.parts.map(part=>{
        if(part.dir==='top')return silhouette(model.faces.filter(f=>f.id===part.id))??silhouette(part.local.faces);
        return silhouette(part.local.faces);
      });
      const scale=Math.min(...shapes.map(s=>s?.scale??Infinity));
      for(const [i,part] of model.parts.entries()){
        const name=tr(part.dir==='top'?'Верхний ':'Купол ')+part.id;
        const button=document.createElement('button');
        button.type='button';
        button.append(thumbnail(shapes[i],scale),name);
        button.onclick=()=>{
          select(part.id);
          menu.open=false;
          summary.focus({preventScroll:true});
        };
        choices.set(part.id,{button,name,icon:thumbnail(shapes[i],shapes[i]?.scale)});
        list.append(button);
      }
    }
    const choice=choices.get(active);
    if(!choice)return;
    for(const [id,{button}] of choices)button.setAttribute('aria-pressed',String(id===active));
    summary.replaceChildren(choice.icon,choice.name);
    summary.setAttribute('aria-label',tr('Редактировать · ')+choice.name);
  };
}

export function bindShapeMenus(){
  const shapeMenus=[...document.querySelectorAll('.shape-picker')];
  for(const menu of shapeMenus){
    const summary=menu.querySelector('summary'),grid=menu.querySelector('.presets');
    menu.addEventListener('toggle',()=>{
      if(!menu.open)return;
      for(const other of shapeMenus)if(other!==menu)other.open=false;
      const active=grid.querySelector('[aria-pressed=true]');
      if(active)grid.scrollTop+=active.getBoundingClientRect().top-grid.getBoundingClientRect().top-(grid.clientHeight-active.clientHeight)/2;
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
}
