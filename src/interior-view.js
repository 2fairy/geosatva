import {walkDoor} from './walk-door.js';
import {walkPassage} from './walk-passage.js';
import {walkGround} from './walk-ground.js';
import * as T from 'three';
// Slice the complete envelope before the door cut. Shared passages remain open.
export function walkBounds(model,eye){
 // Each metre-wide row contains every slice within walking distance.
 // The extra centimetre is only a conservative index pad. The narrow
 // phase still uses the original 240 mm radius and segment projection.
 const rows=new Map();
 function index([a,b],[c,d]){
  const u=c-a,v=d-b;
  const edge={a,b,u,v,length2:u*u+v*v||1,left:Math.min(a,c)-.25,right:Math.max(a,c)+.25};
  const last=Math.floor(Math.max(b,d)+.25);
  for(let i=Math.floor(Math.min(b,d)-.25);i<=last;i++){
   let row=rows.get(i);
   if(!row)rows.set(i,row=[]);
   row.push(edge);
  }
 }
 function slice(p,y){
  const hits=[];
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length];
   if((a[1]>y)===(b[1]>y))continue;
   const t=(y-a[1])/(b[1]-a[1]);
   hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);
  }
  for(let i=1;i<hits.length;i+=2)index(hits[i-1],hits[i]);
 }
 for(const {p} of model.faces)for(const y of [.12,eye,eye+.14])slice(p,y);
 for(const post of model.postStudy?.posts??[])for(const p of post.surfaces)slice(p,eye);
 return (x,z)=>{
  const row=rows.get(Math.floor(z));
  if(!row)return true;
  for(const edge of row){
   if(x<edge.left||x>edge.right)continue;
   const {a,b,u,v,length2}=edge;
   const t=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/length2,0,1);
   if((a+t*u-x)**2+(b+t*v-z)**2<=.24**2)return false;
  }
  return true;
 };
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

// Start on the planned approach, looking into the tent. A taut flap or a
// sloping panel can be closer than the walking radius, so check the path
// towards the centre before placing the camera.
function tentStart({shell,entry},clear){
 const [cx,cz]=shell.world(0,0),[u,v]=entry;
 const steps=Math.max(1,Math.ceil(Math.hypot(u,v)/.08));
 for(let i=steps;i>=0;i--){
  const [x,z]=shell.world(u*i/steps,v*i/steps);
  if(clear(x,z))return {x,z,yaw:Math.atan2(x-cx,z-cz)};
 }
 return null;
}

export function enterInterior(s,pad,furnished=false,roomWalk){
 const {cam,controls,c}=s,pose=walkStart(s.model,s.selected,s.glassCells);
 const kind=s.walkKind??(furnished?'reference':s.generatedHome?'interior':'dome');
 const grid=kind==='frame',reference=kind==='reference';
 if(reference&&typeof roomWalk!=='function')throw new TypeError('HD6 walk requires roomWalk');
 const tent=!reference&&s.generatedHome?.canopy?s.generatedHome:null;
 const passage=tent&&!grid?tent.passage:walkPassage(s,pose.eye,null,walkBounds);
 const ground=grid?()=>0:tent?tent.ground:(x,z)=>walkGround(s,x,z);
 const button=pad.querySelector('#toggleDoor');
 const door=grid?null:tent?tent.door(pad):walkDoor(s,pad),entry=tent?null:s.entryPreview;
 button.hidden=!door;
 if(entry){
  const {thresholdSpan,dimensions,seat}=entry.userData;
  const aim=entry.localToWorld(new T.Vector3(thresholdSpan[0]+dimensions.width/2,0,seat));
  pose.yaw=Math.atan2(pose.x-aim.x,pose.z-aim.z);
 }
 return walkControls(s,pad,{pose,kind,furnished,roomWalk,passage,ground,door,entry,tent});
}

// Shared keyboard, touch, look, camera restoration and movement clock.
// The model supplies the tested spawn, support and collision functions.
export function walkControls(s,pad,{pose,kind,furnished=false,roomWalk,passage,ground=()=>0,door,entry,tent,actions}){
 const {cam,controls,c}=s,reference=kind==='reference',button=pad.querySelector('#toggleDoor');
 button.hidden=!door;
 const saved={position:cam.position.clone(),fov:cam.fov,order:cam.rotation.order,enabled:controls.enabled};
 const hidden=[s.scaleGuide?.group,s.highlight,s.contacts].filter(o=>o?.visible);
 for(const o of hidden)o.visible=false;
 const events=new AbortController(),keys=new Map();
 const listen=(el,type,fn)=>el.addEventListener(type,fn,{signal:events.signal});
 let yaw,pitch,drag,pressPoint,turnScale,frame,last,settle,settleAt,dirty=false;
 controls.enabled=false;
 let standing,climb;
 const room=actions??(reference?roomWalk(s,next=>{
  settle=null;cancelAnimationFrame(climb);keys.clear();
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
 }):kind==='interior'?s.generatedHome?.visit()??null:null);
 const clear=(x,z)=>passage(x,z)&&(!room||room.plan.clear(x,z));
 function orient(){cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()}
 function look(){dirty=false;orient();room?.sync();s.draw()}
 function reset(){
  settle=null;
  const start=room?.spawn??(tent&&!room?tentStart(tent.study,passage):null);
  if(start){
   const {x,z,yaw:angle}=start;
   cam.position.set(x,pose.eye+(tent?ground(x,z):0),z);yaw=angle;pitch=-.11;
   cam.fov=78;cam.updateProjectionMatrix();look();return;
  }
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
 // Finish a step down even if W was released at the edge of the deck.
 // Share the motion clock so the descent and input never render separately.
 function followGround(target,amount,now){
  const p=cam.position,before=p.y;
  p.y+=T.MathUtils.clamp(target-p.y,-amount,amount);
  settle=Math.abs(target-p.y)>.001?target:null;
  settleAt=now;
  if(p.y!==before)dirty=true;
 }
 function step(forward,right,distance,now){
  if(door?.moving||room?.asleep||distance<=0)return;
  const k=distance/Math.hypot(forward,right),p=cam.position;
  const cos=Math.cos(yaw),sin=Math.sin(yaw),x0=p.x,z0=p.z;
  const x=x0+k*(right*cos-forward*sin),z=z0-k*(forward*cos+right*sin);
  if(x!==x0&&clear(x,z0))p.x=x;
  if(z!==z0&&clear(p.x,z))p.z=z;
  // sin(π) leaves a tiny sideways displacement when pushing straight
  // into a wall. Keep the collision coordinates, skip the redundant paint.
  const moved=Math.abs(p.x-x0)>Number.EPSILON||Math.abs(p.z-z0)>Number.EPSILON;
  if(!moved&&settle==null)return;
  if(moved)dirty=true;
  followGround(pose.eye+ground(p.x,p.z),distance,now);
 }
 const dirs={KeyW:[1,0],KeyS:[-1,0],KeyA:[0,-1],KeyD:[0,1]};
 const arrows={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
 function schedule(){
  if(frame==null&&!events.signal.aborted)frame=requestAnimationFrame(tick);
 }
 function tick(now){
  frame=null;
  if(settle!=null)followGround(settle,Math.max(.002,(now-settleAt)/1000*1.8),now);
  if(keys.size){
   let f=0,r=0;
   for(const [a,b] of keys.values()){f+=a;r+=b}
   if(f||r)step(f,r,Math.min(.05,(now-last)/1000)*1.55,now);
   last=Math.max(last,now);
  }
  if(dirty)look();
  if(keys.size||settle!=null)schedule();
 }
 function press(id,dir){
  if(!keys.size)last=performance.now();
  keys.set(id,dir);schedule();
 }
 listen(window,'keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(e.code==='Escape'){if(room?.asleep)room.wake();else s.exitInterior();return}
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  if(e.code==='KeyF'&&room){
   e.preventDefault();
   if(!e.repeat){if(dirty){orient();room.sync()}room.use()}
   return;
  }
  if(room?.asleep)return;
  if(e.code==='KeyE'&&door){e.preventDefault();if(!e.repeat)door.toggle();return}
  const dir=dirs[arrows[e.code]??e.code];
  if(dir){e.preventDefault();press(e.code,dir)}
 });
 listen(window,'keyup',e=>keys.delete(e.code));
 listen(window,'blur',()=>{keys.clear();pressPoint=drag=null});
 listen(window,'resize',()=>{if(drag)turnScale=1.6/Math.max(1,c.clientHeight)});
 listen(c,'pointerdown',e=>{
  if(climb||drag||e.button!==0)return;
  turnScale=1.6/Math.max(1,c.clientHeight);
  pressPoint=drag=e;c.setPointerCapture(e.pointerId);
 });
 listen(c,'pointermove',e=>{
  if(e.pointerId!==drag?.pointerId)return;
  if(pressPoint&&Math.hypot(e.clientX-pressPoint.clientX,e.clientY-pressPoint.clientY)>5)pressPoint=null;
  const dx=e.clientX-drag.clientX,dy=e.clientY-drag.clientY;
  drag=e;
  if(!dx&&!dy)return;
  yaw+=dx*turnScale;
  pitch=T.MathUtils.clamp(pitch+dy*turnScale,-1.54,1.54);
  dirty=true;schedule();
 });
 listen(c,'pointerup',e=>{
  if(pressPoint?.pointerId!==e.pointerId||!room&&!door)return;
  if(dirty)orient();
  const r=c.getBoundingClientRect(),ray=new T.Raycaster();
  ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
  if(room?.click(ray.ray)||!door||room?.asleep)return;
  if(door.click){door.click(ray.ray);return}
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
  listen(b,'click',e=>{
   if(e.detail)return;
   step(...dir,.15,performance.now());
   if(dirty||settle!=null)schedule();
  });
 }
 reset();
 return {reset,kind,furnished,dispose(){
  cancelAnimationFrame(climb);room?.dispose();
  door?.dispose();events.abort();cancelAnimationFrame(frame);
  button.hidden=true;button.onclick=null;button.removeAttribute?.('aria-expanded');
  for(const o of hidden)o.visible=true;
  cam.position.copy(saved.position);cam.rotation.order=saved.order;
  cam.fov=saved.fov;cam.updateProjectionMatrix();controls.enabled=saved.enabled;controls.update();
 }};
}
