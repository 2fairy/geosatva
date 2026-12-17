import {cutBox} from './space-contours.js';

// Before a solution exists only show the selected dome's input dimensions.
// After fitting, use the actual joined rings and clipped item footprints.
export function sketch({config,active,frame,model,plan},t){
 const node=config?.nodes?.find(q=>q.id===active)??config?.nodes?.[0];
 const d=frame?node:model?.dim??node;
 if(!d||![d.w,d.l,d.h].every(v=>Number.isFinite(v)&&v>0))return '';
 const format=n=>n.toFixed(2).replace('.',t(',','.'));
 const label=[d.w,d.l,d.h].map(format).join(' × ')+t(' м',' m');
 const drawings=[];
 if(!frame&&plan?.best&&plan.shell?.floor?.length){
  const add=(q,map)=>{
   const floor=q.shell.floor,c=q.best;
   drawings.push({shape:floor.map(map),body:true});
   const items=c?.activity?c.items??[]:q.regions??[];
   const boxes=[c?.bath,c?.kitchen,c?.bed,c?.seatBox,c?.stair,...items.map(o=>o.box)];
   for(const box of boxes){
    if(!box?.length||!box.every(Number.isFinite))continue;
    const shape=cutBox(floor,box).map(map);
    if(shape.length>=3)drawings.push({shape});
   }
  };
  add(plan,p=>p);
  if(plan.annex?.shell?.floor&&plan.annexTransform?.toMain)add(plan.annex,plan.annexTransform.toMain);
 }
 let svg='';
 if(drawings.length){
  const all=drawings.flatMap(q=>q.shape);
  const x=all.map(([u])=>u),z=all.map(([,v])=>v);
  const l=Math.min(...x),r=Math.max(...x),a=Math.min(...z),b=Math.max(...z);
  const k=Math.min(210/Math.max(.01,r-l),108/Math.max(.01,b-a));
  const xy=([u,v])=>[126+(u-(l+r)/2)*k,59+(v-(a+b)/2)*k].map(n=>n.toFixed(1)).join(',');
  for(const q of drawings)svg+='<polygon class="'+(q.body?'hull':'module')+'" points="'+q.shape.map(xy).join(' ')+'"/>';
 }else{
  const k=Math.min(184/d.w,91/d.h,38/d.l*3);
  const a=d.w*k/2,b=d.l*k/6,h=d.h*k;
  const ring=(y,s)=>'<ellipse cx="0" cy="'+y+'" rx="'+a*s+'" ry="'+b*s+'"/>';
  const arch=w=>'M'+(-w)+' 0 A'+w+' '+h+' 0 0 1 '+w+' 0 ';
  svg='<g transform="translate(126 '+(58+(h-b)/2)+')">'+
   '<path class="hull" d="'+arch(a)+'A'+a+' '+b+' 0 0 1 '+(-a)+' 0 Z"/>'+
   '<path d="'+arch(a*.47)+'M0 0V'+(-h)+'"/>'+
   ring(0,1)+ring(-h*.4,.9165)+ring(-h*.78,.626)+'<path class="guide" d="M'+(-a)+' 0H'+a+'"/></g>';
 }
 return '<svg viewBox="0 0 252 144" fill="none" xmlns="http://www.w3.org/2000/svg">'+svg+
  '<text x="126" y="136" text-anchor="middle">'+label+'</text></svg>';
}

export function editorMotion({label,ghost,canvas,read,t,timer=globalThis,
 reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches}){
 const messages={},active=new WeakMap();
 let delay,layout,lastSketch,showing=false;
 const run=(node,from,duration)=>{
  if(!node?.animate)return;
  active.get(node)?.cancel();
  if(reduced())return;
  active.set(node,node.animate([from,{opacity:1,transform:'none'}],
   {duration,easing:'cubic-bezier(.2,.72,.24,1)'}));
 };
 const reveal=(target=canvas)=>run(target,{opacity:.67},180);
 const show=()=>{
  const svg=sketch({...read(),plan:layout,frame:!!(messages.frame||messages.model)},t);
  if(!svg){ghost.hidden=true;return}
  if(lastSketch!==svg){ghost.innerHTML=svg;lastSketch=svg}
  ghost.hidden=false;
 };
 function update(text,source='layout'){
  messages[source]=text;
  if((source==='model'||source==='frame')&&text||source==='layout'&&!text)layout=null;
  const next=messages.walk||messages.frame||messages.model||messages.layout;
  label.hidden=!next;
  if(label.lastElementChild.textContent!==(next??''))label.lastElementChild.textContent=next??'';
  if(!next){
   if(!showing)return;
   showing=false;timer.clearTimeout(delay);
   if(!ghost.hidden)reveal();
   ghost.hidden=true;ghost.replaceChildren?.();lastSketch=layout=null;
   return;
  }
  if(showing){if(!ghost.hidden)show();return}
  // The actual job need not wait for a transition. A quick undo or a
  // cache hit never pays this delay and doesn't flash the drawing.
  showing=true;delay=timer.setTimeout(()=>{if(showing)show()},225);
 }
 return {update,reveal,preview(plan){layout=plan;if(showing&&!ghost.hidden)show()},
  panel(group,direction){run(group,{opacity:.48,transform:'translateX('+Math.sign(direction)*9+'px)'},185)},
  section(details){if(details.open)run(details.querySelector('.stage-content'),{opacity:.55,transform:'translateY(-5px)'},155)}
 };
}
