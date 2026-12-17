import * as T from './three-runtime.js';
import {saunaLocal} from './space-sauna-plan.js';
import {setSaunaOpen} from './space-sauna.js';
import {roomAction} from './space-actions.js';

const lights=new WeakMap();
const cabin=layers=>layers.activities?.children.find(o=>o.name==='Парная');

// The return panes can be oblique to both the door and the dome grid.
// Test the open segment to the handle against the actual edge strips.
function occluded(walls,eye,hit){
 const dx=hit.x-eye.x,dz=hit.z-eye.z;
 for(const p of walls)for(let i=0;i<p.length;i++){
  const [a,b]=p.at(i-1),[u,v]=p[i],ex=u-a,ez=v-b;
  const det=dx*ez-dz*ex;
  if(Math.abs(det)<1e-10)continue;
  const x=a-eye.x,z=b-eye.z,t=(x*ez-z*ex)/det,f=(x*dz-z*dx)/det;
  if(t>0&&t<1&&f>=0&&f<=1)return true;
 }
 return false;
}

// The display, site preview and walk can lend the same assembly to one
// another. Its single, short-range light follows the local timber frame.
export function saunaRig(layers){
 const group=cabin(layers);
 if(!group)return;
 const roof=group.getObjectByName('Потолок парной');
 let entry=lights.get(group);
 if(!entry){
  const lamp=new T.PointLight(0xffcb91,1.58,2.38,1.65);
  lamp.position.fromArray(group.userData.lamp);
  group.add(lamp);lights.set(group,entry={lamp,users:0});
 }
 entry.users++;
 let released=false;
 return {set(open,cut=false){
  if(released)return;
  roof.visible=!cut;
  setSaunaOpen(group,open);
 },dispose(){
  if(released)return;
  released=true;
  if(--entry.users)return;
  entry.lamp.removeFromParent();entry.lamp.dispose();lights.delete(group);
 }};
}

// Projecting bilateral pulls sweep a wider band than the panes. Keep the
// whole envelope clear between keyframes, including the last opening frame.
export function saunaSweep(s,x,z,r=.24){
 if(!s)return false;
 const q=saunaLocal(s),a=x-s.x,b=z-s.z;
 const u=a*s.u-b*s.v,d=Math.abs(a*s.v+b*s.u-q.track);
 const limit=(r-1e-6)**2;
 for(const {l,r,run,handle} of q.slides){
  const lo=Math.min(0,run)-u,hi=Math.max(0,run)-u;
  if(Math.max(0,l+lo,-r-hi)**2+Math.max(0,d-.01)**2<limit||
     Math.max(0,handle+lo-.014,-handle-hi-.014)**2+Math.max(0,d-.046)**2<limit)return true;
 }
 return false;
}

export function saunaVisit(stage,plan,state,layers,sync){
 const s=plan.best.sauna;
 if(!s)return;
 const group=cabin(layers);
 if(!group)return;
 group.updateWorldMatrix(true,false);
 const q=saunaLocal(s),inverse=group.matrixWorld.clone().invert();
 const ray=new T.Ray(),hit=new T.Vector3();
 const box=(l,r,a,b,h=q.head)=>new T.Box3(new T.Vector3(l,.019,a),new T.Vector3(r,h,b));
 const portal=box(-q.half,q.half,q.track-.01,q.track+.01);
 let frame=0,stopped=false;
 function blocked(){
  const {x,z}=stage.cam.position;
  return saunaSweep(s,...plan.shell.local(x,z));
 }
 function pick(cursor){
  if(stopped||state.saunaMoving)return;
  if(cursor)ray.copy(cursor);
  else{ray.origin.copy(stage.cam.position);stage.cam.getWorldDirection(ray.direction)}
  if(!plan.shell.inside(...plan.shell.local(ray.origin.x,ray.origin.z)))return;
  ray.applyMatrix4(inverse);
  // The opening itself remains interactive with the glass fully parked.
  // Reject rays crossing a jamb, rear panel or side wall from the pool.
  portal.min.x=-q.half;portal.max.x=q.half;
  for(const panel of q.slides){
   const shift=panel.run*group.userData.open;
   portal.min.x=Math.min(portal.min.x,panel.l+shift);
   portal.max.x=Math.max(portal.max.x,panel.r+shift);
  }
  if(!ray.intersectBox(portal,hit))return;
  const distance=hit.distanceToSquared(ray.origin);
  if(distance>2.25**2)return;
  if(occluded(q.walls,ray.origin,hit))return;
  return {blocked:blocked(),distance:Math.sqrt(distance)};
 }
 function label(target){
  const en=document.documentElement.lang==='en';
  if(target.blocked)return en?'Step out of the doorway':'Отойдите от двери';
  return (state.saunaClosed?(en?'Open sauna':'Открыть парную'):(en?'Close sauna':'Закрыть парную'))+' · F';
 }
 function use(target){
  if(!target||stopped||state.saunaMoving)return;
  if(blocked()){sync();return}
  const from=group.userData.open;
  roomAction(state,'saunaClosed');state.saunaMoving=true;
  const to=+!state.saunaClosed,start=performance.now();
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:560;
  function move(now){
   if(stopped)return;
   const k=duration?T.MathUtils.clamp((now-start)/duration,0,1):1;
   setSaunaOpen(group,from+(to-from)*k*k*(3-2*k));
   frame=k<1?requestAnimationFrame(move):0;
   if(!frame){delete state.saunaMoving;sync()}
   stage.r.shadowMap.needsUpdate=true;stage.draw();
  }
  sync();
  if(duration)frame=requestAnimationFrame(move);else move(start);
 }
 return {pick,label,use,dispose(){
  stopped=true;
  if(frame)cancelAnimationFrame(frame);
  delete state.saunaMoving;setSaunaOpen(group,+!state.saunaClosed);
  stage.r.shadowMap.needsUpdate=true;
 }};
}
