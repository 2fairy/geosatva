const names={
 gravity:['Вес и снег','Weight + snow'],dead:['Вес каркаса и покрытия','Frame and cover weight'],
 'half-snow':['Вес и снег на +X','Weight + snow (+X)'],'half-minus':['Вес и снег на −X','Weight + snow (−X)'],
 'wind-x':['Вес и ветер +X','Weight + wind +X'],'wind-minus-x':['Вес и ветер −X','Weight + wind −X'],
 'wind-z':['Вес и ветер +Z','Weight + wind +Z'],'wind-minus-z':['Вес и ветер −Z','Weight + wind −Z'],
 uplift:['Отсос без собственного веса','Uplift without dead weight']
};
export function structuralDiagram(host,tr){
 const block=document.createElement('div');
 block.className='load-map';block.hidden=true;
 block.innerHTML='<select data-case></select><canvas width="620" height="420" tabindex="0"></canvas><small data-key></small><div data-total></div><select data-member></select><div data-values></div>';
 host.querySelector('[data-metrics]').before(block);
 const $=q=>block.querySelector(q),cases=$('[data-case]'),members=$('[data-member]'),canvas=$('canvas'),ctx=canvas.getContext('2d');
 let yaw=.56,down,scenario,nodes,selected,lines=[],supports=[],scale=1,current;
 const mm=v=>(v*1000).toFixed(2)+tr(' мм',' mm'),kn=v=>(v/1000).toFixed(2)+tr(' кН',' kN');
 function rows(target,values){
  $(target).replaceChildren(...values.map(([label,value])=>{
   const line=document.createElement('div'),number=document.createElement('b');
   line.className='row';number.textContent=value;line.append(label,number);return line;
  }));
 }
 function draw(){
  if(!scenario)return;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const project=([x,y,z])=>[x*c-z*s,-.88*y+.47*(s*x+c*z)];
  const bounds=[0,1,2].map(k=>{const a=nodes.map(p=>p[k]);return Math.max(...a)-Math.min(...a)});
  const span=Math.max(...bounds);
  scale=scenario.displacement>0?Math.max(.01,Math.min(500,span*.055/scenario.displacement)):1;
  const paths=scenario.members.map(m=>m.curve.map((d,i)=>project(d.map((v,k)=>
   nodes[m.a][k]+(nodes[m.b][k]-nodes[m.a][k])*i/(m.curve.length-1)+v*scale))));
  const all=nodes.map(project).concat(paths.flat()),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const f=Math.min(570/w,364/h);
  const point=([a,b])=>[310+(a-x-w/2)*f,210+(b-y-h/2)*f];
  const base=nodes.map(p=>point(project(p)));
  ctx.clearRect(0,0,620,420);ctx.lineCap='round';
  function stroke(pts,color,width){
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
   pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
  }
  for(const m of scenario.members)stroke([base[m.a],base[m.b]],'#777974',1.5);
  lines=paths.map(path=>path.map(point));
  for(const [i,m] of scenario.members.entries()){
   stroke(lines[i],m.ratio>1?'#ff8065':m.ratio>.75?'#efc25c':'#65c6b8',m.ratio>1?4:2.6);
  }
  supports=scenario.reactions.map(({node})=>base[node]);
  for(const {node,force} of scenario.reactions){
   const [u,v]=base[node];ctx.fillStyle=force[1]<-1e-5?'#ff8065':'#e6e5d6';ctx.fillRect(u-4,v-4,8,8);
  }
  if(lines[selected])stroke(lines[selected],'#fff',6);
  else if(supports[selected-lines.length]){
   const [u,v]=supports[selected-lines.length];
   ctx.beginPath();ctx.arc(u,v,13,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke();
  }
  $('[data-key]').textContent=tr('Серый — исходная форма, квадраты — опоры. Смещения ×','Grey is undeformed, squares are supports. Motion ×')+Number(scale.toPrecision(3))+tr('. Индекс рейки до 0,75 — бирюзовый, до 1 — жёлтый, выше 1 — красный. Белая линия — выбор.','. Member ratio up to 0.75 teal, up to 1 amber, above 1 red. White marks selection.');
 }
 function select(i){
  selected=i;members.value=String(i);
  if(i<scenario.members.length){
   const m=scenario.members[i];
   rows('[data-values]',[[tr('Индекс рейки','Member ratio'),m.ratio.toFixed(3)],[tr('Продольная сила N','Signed peak axial force'),kn(m.axial)],
    [tr('Момент','Moment'),(m.moment/1000).toFixed(3)+tr(' кН·м',' kN·m')],[tr('Прогиб','Relative deflection'),mm(m.deflection)]]);
  }else{
   const r=scenario.reactions[i-scenario.members.length];
   rows('[data-values]',r.force.map((v,k)=>[tr('Реакция ','Reaction ')+'XYZ'[k],kn(v)]));
  }
  draw();
 }
 function change(){
  scenario=current.loadsSummary.find(q=>q.name===cases.value);
  const {members:bars,reactions,total}=scenario;
  const order=bars.map((m,i)=>i).sort((a,b)=>bars[b].ratio-bars[a].ratio);
  members.replaceChildren(...order.map(i=>new Option(tr('Рейка № ','Member ')+(bars[i].index+1)+' · '+bars[i].ratio.toFixed(2),i)),
   ...reactions.map((r,i)=>new Option(tr('Опора · узел ','Support · node ')+(r.node+1),bars.length+i)));
  rows('[data-total]',[[tr('Равнодействующая','Resultant force'),kn(Math.hypot(...total))],[tr('Перемещение, макс.','Peak motion'),mm(scenario.displacement)],
   [tr('Отрыв, макс.','Peak uplift'),kn(Math.max(0,...reactions.map(r=>-r.force[1])))]]);
  select(order[0]);
 }
 cases.onchange=change;members.onchange=()=>select(+members.value);
 canvas.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,yaw};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(down){yaw=down.yaw+(e.clientX-down.x)*.012;draw()}};
 canvas.onlostpointercapture=()=>{down=null};
 canvas.onpointerup=e=>{
  if(!scenario||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;
  const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*620/box.width,y=(e.clientY-box.top)*420/box.height;
  const support=supports.findIndex(([u,v])=>Math.hypot(u-x,v-y)<14);
  if(support>=0){select(lines.length+support);return}
  let best=19,hit;
  for(const [i,path] of lines.entries())for(let j=1;j<path.length;j++){
   const [a,b]=path[j-1],u=path[j][0]-a,v=path[j][1]-b;
   const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)));
   const d=Math.hypot(x-a-u*t,y-b-v*t);if(d<best){best=d;hit=i}
  }
  if(hit!=null)select(hit);
 };
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();yaw+=e.key==='ArrowRight'?.2:-.2;draw()}};
 return (r,points)=>{
  block.hidden=!r?.ok;
  if(block.hidden){scenario=current=nodes=null;lines=[];return}
  const keep=current===r?cases.value:r.worst?.case;
  current=r;nodes=points;
  cases.setAttribute('aria-label',tr('Нагрузка','Load case'));
  members.setAttribute('aria-label',tr('Рейка или опора','Member or support'));
  canvas.setAttribute('aria-label',tr('Схема деформации. Вращайте стрелками или мышью.','Deformation. Rotate with arrows or drag.'));
  cases.replaceChildren(...r.loadsSummary.map(c=>new Option(tr(...names[c.name]),c.name)));
  if(names[keep])cases.value=keep;
  change();
 };
}
