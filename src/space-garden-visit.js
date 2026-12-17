import * as T from 'three';
import {activityTouch} from './space-footprint.js';
import {gardenRig} from './space-garden-model.js';
import {serviceAccess} from './space-garden.js';

export function gardenBlocks(c,x,z,slot,radius=.24){
 const g=c?.gantry;
 if(!g)return false;
 const lowered=g.trays[slot-1];
 return g.columns.some(q=>activityTouch(q,x,z,radius))||!!lowered&&activityTouch(lowered,x,z,radius);
}

// Only the selected cassette moves. During motion reserve its swept
// footprint until it has risen completely, even when the visitor moves.
export function gardenVisit(stage,plan,state,layers,sync){
 const lift=gardenRig(layers);
 if(!lift)return;
 const list=[];
 for(const sign of [1,-1]){
  const room=sign===1?plan:plan.annex;
  if(!room?.best?.gantry)continue;
  const layer=sign===1?layers.activities:layers.annex;
  layer.updateWorldMatrix(true,false);
  const inverse=layer.matrixWorld.clone().invert();
  for(const t of room.best.gantry.trays){
   const transform=new T.Matrix4().makeRotationY(t.yaw).setPosition(t.x,0,t.z).invert().multiply(inverse);
   const min=new T.Vector3(-t.w/2,t.bottom,-t.d/2),max=new T.Vector3(t.w/2,t.bottom+t.h,t.d/2);
   list.push({lift:sign*(t.index+1),t,room,transform,box:new T.Box3(min,max)});
  }
 }
 const ray=new T.Ray(),local=new T.Ray(),hit=new T.Vector3();
 let frame=0,stopped=false;
 function pick(cursor){
  if(frame||stopped)return;
  if(cursor)ray.copy(cursor);
  else{ray.origin.copy(stage.cam.position);stage.cam.getWorldDirection(ray.direction)}
  let nearest=3.9,item;
  for(const q of list){
   const [x,z]=q.room.shell.local(ray.origin.x,ray.origin.z);
   if(!q.room.shell.inside(x,z))continue;
   if(state.lift){
    if(q.lift!==state.lift)continue;
    // F can always return a tray, even after turning away. A pointer
    // click on a different object, such as a door, still goes through.
    if(!cursor)return {...q,distance:Infinity,retract:true};
   }else if(activityTouch(q.t,x,z,.27))continue;
   local.copy(ray).applyMatrix4(q.transform);
   if(state.lift)local.origin.y+=q.t.bottom-q.t.service;
   if(!local.intersectBox(q.box,hit))continue;
   const d=hit.distanceTo(local.origin);
   if(d<nearest){nearest=d;item=q}
  }
  if(item)return {...item,distance:nearest};
 }
 function label(q){
  const en=document.documentElement.lang==='en';
  const temporary=serviceAccess(q.room,q.t.index)?.unusable;
  const notice=temporary?(en?' · Side aisle narrows':' · Сузится проход'):'';
  return (state.lift?(en?'Raise tray':'Поднять лоток'):(en?'Lower tray':'Опустить лоток'))+
   ' '+Math.abs(q.lift)+' · F'+(!state.lift?notice:'');
 }
 function use(q){
  if(!q||frame||stopped)return;
  const from=+!!state.lift,slot=q.lift;
  if(!from){
   const {x,z}=stage.cam.position;
   if(activityTouch(q.t,...q.room.shell.local(x,z),.27))return;
  }
  state.lift=slot;state.gardenSlot=Math.abs(slot)-1;
  const begin=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1050;
  stage.gardenMotion=duration>0;
  function step(now){
   if(stopped)return;
   // A previous callback can have spent most of this frame on the world.
   const t=duration?T.MathUtils.clamp((Math.max(now,performance.now())-begin)/duration,0,1):1;
   lift(slot,from+(1-2*from)*t*t*(3-2*t));
   frame=t<1?requestAnimationFrame(step):0;
   if(!frame){
    stage.gardenMotion=false;
    if(from)state.lift=0;
   }
   stage.r.shadowMap.needsUpdate=true;stage.draw();
   if(!frame)sync();
  }
  frame=requestAnimationFrame(step);sync();
 }
 return {pick,label,use,dispose(){
  stopped=true;
  if(frame){cancelAnimationFrame(frame);frame=0;stage.gardenMotion=false}
  lift(state.lift);
 }};
}
