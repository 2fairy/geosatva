// Sweep about the local left jamb, outward along the entry's positive Z.
export function setSwing(swing,angle){
 swing.angle=angle;
 swing.pivot.rotation.y=-angle;
}

export function walkDoor(stage,pad){
 const button=pad.querySelector('#toggleDoor'),swing=stage.entryPreview?.userData.swing;
 button.hidden=!swing;
 if(!swing)return null;
 const {pivot,width}=swing;
 const half=Math.PI/2;
 let target=0,frame,notice;
 function label(blocked=false){
  const en=document.documentElement.lang==='en';
  button.textContent=blocked?(en?'Step back':'Отойдите'):(target?(en?'Close':'Закрыть'):(en?'Open':'Открыть'))+' · E';
  button.setAttribute('aria-expanded',String(!!target));
 }
 function toggle(){
  if(frame)return;
  clearTimeout(notice);
  const p=stage.cam.position;
  const [u,,v]=stage.entryPreview.userData.cut.local([p.x,0,p.z]);
  const dx=u-pivot.position.x,dz=v-pivot.position.z;
  if(dx>=-.24&&dz>=-.24&&Math.hypot(dx,dz)<width+.26){
   label(true);notice=setTimeout(label,1400);return;
  }
  target=target?0:half;
  label();
  const start=performance.now(),from=swing.angle;
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:620;
  function animate(now){
   const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
   setSwing(swing,from+(target-from)*t*t*(3-2*t));
   stage.r.shadowMap.needsUpdate=true;
   stage.draw();
   frame=t<1?requestAnimationFrame(animate):null;
  }
  frame=requestAnimationFrame(animate);
 }
 button.onclick=toggle;label();
 return {toggle,get moving(){return !!frame},dispose(){
  cancelAnimationFrame(frame);clearTimeout(notice);button.onclick=null;
  setSwing(swing,0);stage.r.shadowMap.needsUpdate=true;
 }};
}
