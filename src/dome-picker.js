import {language,tr} from './locale.js';
import {silhouette} from './silhouette.js';

function thumbnail(shape,scale) {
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
