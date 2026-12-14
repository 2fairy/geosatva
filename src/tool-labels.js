// Keep the button's localized text as its accessible name. Read it on demand
// so switching languages and changing scene state also updates the hint.
const hint=document.createElement('div');
hint.id='toolLabel';
hint.hidden=true;
hint.setAttribute('aria-hidden','true');
document.body.append(hint);
const targets='.scene-bar button, #sceneLight, #addDome button, #editGlass, #resetCellArea';
let timer,active;
function hide(){
 clearTimeout(timer);
 active=null;
 hint.hidden=true;
}
function show(control,delay){
 hide();
 active=control;
 timer=setTimeout(()=>{
  const name=control.getAttribute('aria-label')||control.textContent.trim();
  const r=control.getBoundingClientRect();
  if(!name||!r.width)return;
  hint.textContent=control.id==='sceneLight'?name+' · '+control.selectedOptions[0].textContent:name;
  hint.hidden=false;
  const x=r.left+(r.width-hint.offsetWidth)/2;
  hint.style.left=Math.max(6,Math.min(x,innerWidth-hint.offsetWidth-6))+'px';
  hint.style.top=(r.top>innerHeight/2?r.top-hint.offsetHeight-7:r.bottom+7)+'px';
 },delay);
}
for(const control of document.querySelectorAll(targets)){
 control.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(control,300)});
 control.addEventListener('focus',()=>{if(control.matches(':focus-visible'))show(control,80)});
 control.addEventListener('pointerdown',e=>{hide();if(e.pointerType==='touch')show(control,450)});
 for(const type of ['pointerleave','pointercancel','blur','click'])
  control.addEventListener(type,()=>{if(active===control)hide()});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
window.addEventListener('scroll',hide,true);
window.addEventListener('resize',hide);
