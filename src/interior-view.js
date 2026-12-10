import * as T from 'three';
// Slice the complete envelope before the door cut. Shared passages remain open.
export function walkBounds(model,eye){
 const walls=[];
 function slice(p,y){
  const hits=[];
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length];
   if((a[1]>y)===(b[1]>y))continue;
   const t=(y-a[1])/(b[1]-a[1]);
   hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);
  }
  for(let i=1;i<hits.length;i+=2)walls.push([hits[i-1],hits[i]]);
 }
 for(const {p} of model.faces)for(const y of [.12,eye,eye+.14])slice(p,y);
 for(const post of model.postStudy?.posts??[])for(const p of post.surfaces)slice(p,eye);
 return (x,z)=>walls.every(([[a,b],[c,d]])=>{
  const u=c-a,v=d-b,t=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1);
  return (a+t*u-x)**2+(b+t*v-z)**2>.24**2;
 });
}

export function walkStart(model,id,glass){
 const part=model.parts.find(p=>p.id===id&&p.dir!=='top')??model.parts[0];
 const {x,z,height}=part.standingArea??part;
 const eye=Math.min(1.62,(height??model.bounds[1][1])*.8);
 const aim=new T.Vector3();
 for(const f of model.faces)if(f.id===part.id&&glass.has(f.faceKey)){
  for(const p of f.p)aim.addScaledVector(new T.Vector3(p[0]-x,0,p[2]-z),1/f.p.length);
 }
 return {x,z,eye,yaw:aim.lengthSq()>.01?Math.atan2(-aim.x,-aim.z):Math.PI};
}

export function enterInterior(s,pad){
 const {cam,controls,c}=s,pose=walkStart(s.model,s.selected,s.glassCells);
 const clear=walkBounds(s.model,pose.eye);
 const saved={position:cam.position.clone(),fov:cam.fov,order:cam.rotation.order,enabled:controls.enabled};
 const hidden=[s.scaleGuide?.group,s.highlight,s.contacts].filter(o=>o?.visible);
 for(const o of hidden)o.visible=false;
 const events=new AbortController(),keys=new Map();
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
 let yaw,pitch,drag,frame,last;
 controls.enabled=false;
 function look(){
  cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld();s.draw();
 }
 function reset(){
  cam.position.set(pose.x,pose.eye,pose.z);yaw=pose.yaw;pitch=.105;
  // Step back from the glazing to show the floor and the curve of the vault.
  for(let i=0;i<12;i++){
   const x=cam.position.x+.09*Math.sin(yaw),z=cam.position.z+.09*Math.cos(yaw);
   if(!clear(x,z))break;
   cam.position.set(x,pose.eye,z);
  }
  cam.fov=75;cam.updateProjectionMatrix();look();
 }
 function step(forward,right,distance){
  const k=distance/Math.hypot(forward,right),p=cam.position;
  const x=p.x+k*(right*Math.cos(yaw)-forward*Math.sin(yaw));
  const z=p.z-k*(forward*Math.cos(yaw)+right*Math.sin(yaw));
  if(clear(x,p.z))p.x=x;
  if(clear(p.x,z))p.z=z;
  look();
 }
 const dirs={KeyW:[1,0],KeyS:[-1,0],KeyA:[0,-1],KeyD:[0,1]};
 const arrows={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
 function tick(now){
  frame=null;
  if(!keys.size)return;
  let f=0,r=0;
  for(const [a,b] of keys.values()){f+=a;r+=b}
  if(f||r)step(f,r,Math.min(.05,(now-last)/1000)*1.55);
  last=now;frame=requestAnimationFrame(tick);
 }
 function press(id,dir){
  keys.set(id,dir);
  if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
 }
 listen(window,'keydown',e=>{
  if(e.code==='Escape'){s.exitInterior();return}
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  const dir=dirs[arrows[e.code]??e.code];
  if(dir){e.preventDefault();press(e.code,dir)}
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 listen(window,'blur',()=>{keys.clear();drag=null});
 listen(c,'pointerdown',e=>{
  if(drag||e.button!==0)return;
  drag=e;c.setPointerCapture(e.pointerId);
 });
 listen(c,'pointermove',e=>{
  if(e.pointerId!==drag?.pointerId)return;
  const k=1.6/c.clientHeight;
  yaw+=(e.clientX-drag.clientX)*k;
  pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*k,-1.54,1.54);
  drag=e;look();
 });
 listen(c,'lostpointercapture',e=>{if(e.pointerId===drag?.pointerId)drag=null});
 for(const b of pad.querySelectorAll('[data-walk]')){
  const dir=dirs[b.dataset.walk];
  listen(b,'pointerdown',e=>{
   if(e.button!==0)return;
   b.setPointerCapture(e.pointerId);press(e.pointerId,dir);
  });
  listen(b,'lostpointercapture',e=>keys.delete(e.pointerId));
  listen(b,'click',e=>{if(!e.detail)step(...dir,.15)});
 }
 reset();
 return {reset,dispose(){
  events.abort();cancelAnimationFrame(frame);
  for(const o of hidden)o.visible=true;
  cam.position.copy(saved.position);cam.rotation.order=saved.order;
  cam.fov=saved.fov;cam.updateProjectionMatrix();controls.enabled=saved.enabled;controls.update();
 }};
}
