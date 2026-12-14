import {roomWalk} from './hd6-actions.js';
import {walkDoor} from './walk-door.js';
import {walkPassage} from './walk-passage.js';
import {walkGround} from './walk-ground.js';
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

export function enterInterior(s,pad,furnished=false){
 const {cam,controls,c}=s,pose=walkStart(s.model,s.selected,s.glassCells);
 const passage=walkPassage(s,pose.eye,walkBounds(s.model,pose.eye),walkBounds);
 const door=walkDoor(s,pad),entry=s.entryPreview;
 if(entry){
  const {thresholdSpan,dimensions,seat}=entry.userData;
  const aim=entry.localToWorld(new T.Vector3(thresholdSpan[0]+dimensions.width/2,0,seat));
  pose.yaw=Math.atan2(pose.x-aim.x,pose.z-aim.z);
 }
 const saved={position:cam.position.clone(),fov:cam.fov,order:cam.rotation.order,enabled:controls.enabled};
 const hidden=[s.scaleGuide?.group,s.highlight,s.contacts].filter(o=>o?.visible);
 for(const o of hidden)o.visible=false;
 const events=new AbortController(),keys=new Map();
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
 let yaw,pitch,drag,pressPoint,frame,last,settle;
 controls.enabled=false;
 let standing,climb;
 const room=furnished?roomWalk(s,next=>{
  cancelAnimationFrame(settle);cancelAnimationFrame(climb);keys.clear();
  climb=null;
  if(!next){
   cam.position.copy(standing.position);yaw=standing.yaw;pitch=standing.pitch;look();return;
  }
  standing={position:cam.position.clone(),yaw,pitch};
  const point=(u,y,v)=>{
   const [x,z]=room.plan.world(u,v);
   return new T.Vector3(x,y,z);
  };
  const landing=room.plan.ladder+.64;
  const path=[standing.position,point(room.plan.ladderX,pose.eye,landing),point(room.plan.ladderX,3.04,landing),
   point(room.plan.ladderX,3.18,room.plan.ladder-.48),point(next.x,next.y,next.z)];
  const turn=Math.atan2(Math.sin(next.heading-yaw),Math.cos(next.heading-yaw));
  const start=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1450;
  function ascend(now){
   const t=duration?T.MathUtils.clamp((now-start)/duration,0,1):1;
   const i=Math.min(3,Math.floor(t*4));
   cam.position.lerpVectors(path[i],path[i+1],T.MathUtils.smoothstep(t*4-i,0,1));
   yaw=standing.yaw+turn*T.MathUtils.smoothstep(t,.52,1);
   pitch=T.MathUtils.lerp(standing.pitch,next.pitch,t)+.34*Math.sin(2*Math.PI*t);
   climb=t<1?requestAnimationFrame(ascend):null;look();
  }
  ascend(start);
 }):null;
 const clear=(x,z)=>passage(x,z)&&(!room||room.plan.clear(x,z));
 function look(){
  cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld();room?.sync();s.draw();
 }
 function reset(){
  cancelAnimationFrame(settle);
  if(room){
   room.wake();
   const [x,z]=room.plan.world(.04,2.52);
   cam.position.set(x,pose.eye,z);yaw=room.plan.yaw+.12;pitch=-.1;
   cam.fov=78;cam.updateProjectionMatrix();look();return;
  }
  cam.position.set(pose.x,pose.eye,pose.z);yaw=pose.yaw;pitch=entry?-.08:.105;
  // Step back from the glazing to show the floor and the curve of the vault.
  for(let i=0;i<12;i++){
   const x=cam.position.x+.09*Math.sin(yaw),z=cam.position.z+.09*Math.cos(yaw);
   if(!clear(x,z))break;
   cam.position.set(x,pose.eye,z);
  }
  cam.fov=75;cam.updateProjectionMatrix();look();
 }
 function step(forward,right,distance){
  if(door?.moving||room?.asleep)return;
  const k=distance/Math.hypot(forward,right),p=cam.position;
  const x=p.x+k*(right*Math.cos(yaw)-forward*Math.sin(yaw));
  const z=p.z-k*(forward*Math.cos(yaw)+right*Math.sin(yaw));
  if(clear(x,p.z))p.x=x;
  if(clear(p.x,z))p.z=z;
  // Finish the descent even if the user releases W on the edge of the deck.
  cancelAnimationFrame(settle);
  const target=pose.eye+walkGround(s,p.x,p.z);
  let previous=performance.now();
  function followGround(amount){
   p.y+=T.MathUtils.clamp(target-p.y,-amount,amount);
   if(Math.abs(target-p.y)>.001)settle=requestAnimationFrame(now=>{
    const dt=(now-previous)/1000;previous=now;
    followGround(Math.max(.002,dt*1.8));
   });
   look();
  }
  followGround(distance);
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
  if(document.querySelector('dialog[open]'))return;
  if(e.code==='Escape'){if(room?.asleep)room.wake();else s.exitInterior();return}
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  if(e.code==='KeyF'&&room){e.preventDefault();if(!e.repeat)room.use();return}
  if(room?.asleep)return;
  if(e.code==='KeyE'&&door){e.preventDefault();if(!e.repeat)door.toggle();return}
  const dir=dirs[arrows[e.code]??e.code];
  if(dir){e.preventDefault();press(e.code,dir)}
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 listen(window,'blur',()=>{keys.clear();drag=null});
 listen(c,'pointerdown',e=>{
  if(climb||drag||e.button!==0)return;
  pressPoint=drag=e;c.setPointerCapture(e.pointerId);
 });
 listen(c,'pointermove',e=>{
  if(e.pointerId!==drag?.pointerId)return;
  if(pressPoint&&Math.hypot(e.clientX-pressPoint.clientX,e.clientY-pressPoint.clientY)>5)pressPoint=null;
  const k=1.6/c.clientHeight;
  yaw+=(e.clientX-drag.clientX)*k;
  pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*k,-1.54,1.54);
  drag=e;look();
 });
 listen(c,'pointerup',e=>{
  if(pressPoint?.pointerId!==e.pointerId)return;
  const r=c.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
  if(room?.click(ray.ray)||!door||room?.asleep)return;
  ray.far=6;
  const hit=ray.intersectObject(entry,true)[0];
  if(hit?.object.parent===entry.userData.swing.pivot)door.toggle();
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
 return {reset,furnished,dispose(){
  cancelAnimationFrame(climb);room?.dispose();
  door?.dispose();events.abort();cancelAnimationFrame(frame);cancelAnimationFrame(settle);
  for(const o of hidden)o.visible=true;
  cam.position.copy(saved.position);cam.rotation.order=saved.order;
  cam.fov=saved.fov;cam.updateProjectionMatrix();controls.enabled=saved.enabled;controls.update();
 }};
}
