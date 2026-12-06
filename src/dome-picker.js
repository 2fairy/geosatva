// Same axonometric projection and facet colours as the preset gallery.
function project([x,y,z]) {
  return [.89*x-.456*z, .19*x+.37*z-.91*y, .415*x+.416*y+.81*z];
}

function silhouette(faces) {
  const visible=[];
  for(const face of faces){
    const [nx,ny,nz]=project(face.n);
    if(nz<=0)continue;
    const points=face.p.map(project);
    const depth=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    const tone=Math.max(0,Math.min(3,Math.floor(1.6-nx-1.65*ny)));
    visible.push({points,depth,tone});
  }
  const points=visible.flatMap(f=>f.points);
  if(!points.length)return null;
  const bounds=[0,1].map(i=>{
    const values=points.map(p=>p[i]);
    return [Math.min(...values),Math.max(...values)];
  });
  const [[left,right],[top,bottom]]=bounds;
  return {faces:visible.sort((a,b)=>a.depth-b.depth),x:(left+right)/2,y:(top+bottom)/2,
    scale:Math.min(108/(right-left),63/(bottom-top))};
}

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

export function domePicker(menu,select){
  const summary=menu.querySelector('summary');
  const list=menu.querySelector('.presets');
  let previous;
  const choices=new Map();
  return (model,active)=>{
    if(!model)return;
    if(previous!==model){
      previous=model;
      choices.clear();
      list.replaceChildren();
      const shapes=model.parts.map(part=>{
        if(part.dir==='top')return silhouette(model.faces.filter(f=>f.id===part.id))??silhouette(part.local.faces);
        return silhouette(part.local.faces);
      });
      const scale=Math.min(...shapes.map(s=>s?.scale??Infinity));
      for(const [i,part] of model.parts.entries()){
        const name=(part.dir==='top'?'Верхний ':'Купол ')+part.id;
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
    summary.setAttribute('aria-label','Редактировать · '+choice.name);
  };
}
