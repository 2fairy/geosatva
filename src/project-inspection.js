// All dimensions, floor plans and construction sheets have the same controls.
// A key belongs to one drawing. "cover" on a facade must never activate the
// cover in an assembly drawing sitting behind it.
export function mountInspection(){
 const view=document.querySelector('.spec-view');
 const layers=[...view.querySelectorAll('[data-layer-view]')];
 const outlines=view.querySelectorAll('[data-highlight]');
 const idle=layers.some(img=>img.dataset.layerView==='empty')?'empty':'cut';
 let revision=0;
 function section(key){
  const name=key==='furnished'?'cut':key==='windows'||key==='roof'?'shell':idle;
  const version=++revision;
  const paint=()=>{
   if(version!==revision)return;
   for(const image of layers)image.setAttribute('aria-hidden',String(image.dataset.layerView!==name));
   for(const outline of outlines)outline.classList.toggle('highlighted',outline.dataset.highlight===key);
  };
  const img=layers.find(el=>el.dataset.layerView===name);
  if(img.complete&&img.naturalWidth)paint();
  else{
   img.loading='eager';
   img.decode().then(paint,()=>{if(version===revision)img.addEventListener('load',paint,{once:true})});
  }
 }
 const targets=new Map();
 for(const button of document.querySelectorAll('button[data-metric]'))targets.set(button,{section:button.dataset.metric});
 if(view.matches('button'))targets.set(view,{section:view.dataset.inspectView??'furnished'});
 const labels=new Map();
 for(const button of document.querySelectorAll('button[data-inspect]')){
  const sheet=document.getElementById(button.getAttribute('aria-controls'));
  const shapes=sheet?.querySelectorAll('[data-part~="'+button.dataset.inspect+'"]');
  if(!shapes?.length){button.disabled=true;continue}
  targets.set(button,{shapes,sheet});
  // The text in the drawing can point back to its row. The linework and
  // window polygons stay available for the existing panel picker.
  for(const s of shapes){
   const text=s.matches('text')?s:s.querySelector('[data-zone] text');
   if(text&&!labels.has(text))labels.set(text,button);
  }
 }
 let active,origin,mode;
 function highlight(button,from,via){
  origin=from;mode=via;
  if(button===active)return;
  const prior=targets.get(active),next=targets.get(button);
  if(prior){
   active.setAttribute('aria-pressed','false');
   prior.shapes?.forEach(q=>q.classList.remove('lit'));
   prior.sheet?.removeAttribute('data-reading');
  }
  if(prior?.section||next?.section)section(next?.section);
  active=button;
  if(next){
   button.setAttribute('aria-pressed','true');
   next.shapes?.forEach(q=>q.classList.add('lit'));
   next.sheet?.setAttribute('data-reading',button.dataset.inspect);
  }
 }
 const clear=()=>highlight(null,null,null);
 function bind(node,button){
  node.addEventListener('pointerenter',e=>{
   if(e.pointerType!=='touch')highlight(button,node,'hover');
  });
  node.addEventListener('pointerleave',()=>{if(origin===node&&mode==='hover')clear()});
  node.addEventListener('click',e=>{
   if(button.getAttribute('aria-controls')==='worksheet'&&button===node){
    // Price rows may be below the fold. A press takes the user to the
    // relevant rows while a simple hover never changes the scroll position.
    const {shapes}=targets.get(button);
    const first=shapes[0],last=shapes[shapes.length-1];
    const top=first.getBoundingClientRect().top,bottom=last.getBoundingClientRect().bottom;
    const inset=document.querySelector('.mast')?.getBoundingClientRect().bottom??0;
    if(top<inset||bottom>innerHeight){
     highlight(button,node,'pin');
     first.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
     return;
    }
   }
   if(mode==='hover'&&origin===node&&e.detail)return;
   if(active===button&&mode==='pin')clear();
   else highlight(button,node,'pin');
  });
 }
 for(const button of targets.keys()){
  bind(button,button);
  button.addEventListener('focus',()=>{
   if(button.matches(':focus-visible'))highlight(button,button,'focus');
  });
  button.addEventListener('blur',()=>{if(origin===button&&mode!=='hover')clear()});
 }
 // Focusing a quantity or following its source mirrors the highlight in
 // the cost breakdown. Do not hijack clicks on inputs, selects or links.
 for(const button of document.querySelectorAll('.cost-groups button')){
  for(const node of targets.get(button)?.shapes??[]){
   node.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='touch'&&mode!=='pin')highlight(button,node,'hover');
   });
   node.addEventListener('pointerleave',()=>{if(origin===node&&mode==='hover')clear()});
   node.addEventListener('focusin',()=>highlight(button,node,'focus'));
   node.addEventListener('focusout',e=>{if(origin===node&&!node.contains(e.relatedTarget))clear()});
  }
 }
 for(const [text,button] of labels){
  text.classList.add('figure-key');
  bind(text,button);
 }
 document.addEventListener('pointerdown',e=>{
  if(active&&!active.contains(e.target)&&!origin?.contains(e.target))clear();
 },true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')clear()});
 window.addEventListener('pagehide',clear);
 return clear;
}
