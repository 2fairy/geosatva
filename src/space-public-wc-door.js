import {Ray,Vector3,Box3} from './three-runtime.js';
import {circleHitsPolygon} from './space-contours.js';
import {setPublicWC} from './space-public-wc.js';
import {roomAction} from './space-actions.js';

function touches(q,x,z,r,onlyDoor,closed){
 const u=(x-q.x)*q.u-(z-q.z)*q.v,v=(x-q.x)*q.v+(z-q.z)*q.u;
 if(Math.abs(u)>q.w/2+r||Math.abs(v)>q.d/2+r)return false;
 const touch=([l,h,a,b])=>Math.hypot(Math.max(l-u,u-h,0),Math.max(a-v,v-b,0))<r-1e-6;
 const {blocks,leaf}=q.local;
 if(onlyDoor)return touch(leaf);
 return closed&&touch(leaf)||blocks.some(touch);
}

export function publicWCTouch(q,x,z,r,state){
 const d2=Math.max(1e-8,r-1e-6)**2;
 return touches(q,x,z,r,false,!state.washroomOpen||state.washroomMoving)||
  !!q.serviceShape?.length&&circleHitsPolygon(q.serviceShape,x,z,d2)||
  !!q.towels&&circleHitsPolygon(q.towels.shape,x,z,d2);
}

export function publicWCVisit(stage,plan,state,layers,sync){
 const q=plan.best.publicWC;
 if(!q)return;
 const group=layers.activities.getObjectByName('Гостевой санузел');
 group.updateWorldMatrix(true,false);
 const inverse=group.matrixWorld.clone().invert();
 const {head,walls,leaf,basin}=q.local;
 const stream=group.getObjectByName('Струя смесителя');
 const tap=new Box3(new Vector3(basin[0],.744,basin[2]),new Vector3(basin[1],1.09,basin[3]));
 let timeout;
 function water(running){
  clearTimeout(timeout);stream.visible=running;
  if(running)timeout=setTimeout(()=>{if(!stopped)water(false)},8000);
  sync();stage.draw();
 }
 const box=([l,r,a,b])=>new Box3(new Vector3(l,.02,a),new Vector3(r,head,b));
 const portal=box([walls[3][1],walls[4][0],leaf[2],leaf[3]]);
 const solids=walls.map(box),ray=new Ray(),hit=new Vector3();
 let frame=0,stopped=false;
 function blocked(){
  const {x,z}=stage.cam.position;
  return touches(q,...plan.shell.local(x,z),.24,true);
 }
 function aim(cursor){
  if(cursor)ray.copy(cursor);
  else{ray.origin.copy(stage.cam.position);stage.cam.getWorldDirection(ray.direction)}
  if(!plan.shell.inside(...plan.shell.local(ray.origin.x,ray.origin.z)))return;
  ray.applyMatrix4(inverse);
  return true;
 }
 function obscures(cursor,distance){
  if(!aim(cursor))return false;
  const before=box=>ray.intersectBox(box,hit)&&hit.distanceTo(ray.origin)<distance-1e-5;
  return solids.some(before)||!state.washroomOpen&&before(portal);
 }
 function pick(cursor){
  if(stopped||state.washroomMoving||!aim(cursor))return;
  // A visitor must already be inside. The basin cannot be operated
  // through either the dry wall or the open doorway.
  if(stream&&Math.abs(ray.origin.x)<q.w/2&&Math.abs(ray.origin.z)<q.d/2&&
    ray.intersectBox(tap,hit)&&hit.distanceTo(ray.origin)<1.45)
   return {tap:true,distance:hit.distanceTo(ray.origin)};
  // The aperture stays targetable when the leaf is hidden in its pocket.
  if(!ray.intersectBox(portal,hit))return;
  const d=hit.distanceToSquared(ray.origin);
  if(d>2**2||solids.some(b=>ray.intersectBox(b,hit)&&hit.distanceToSquared(ray.origin)<d))return;
  return {blocked:blocked(),distance:Math.sqrt(d)};
 }
 function label(target){
  const en=document.documentElement.lang==='en';
  if(target.tap)return (stream.visible?(en?'Turn tap off':'Закрыть кран'):(en?'Turn tap on':'Открыть кран'))+' · F';
  if(target.blocked)return en?'Step out of the doorway':'Отойдите от двери';
  return (state.washroomOpen?(en?'Close WC':'Закрыть санузел'):(en?'Open WC':'Открыть санузел'))+' · F';
 }
 function use(target){
  if(!target||stopped||state.washroomMoving)return;
  if(target.tap){water(!stream.visible);return}
  if(blocked()){sync();return}
  const from=group.userData.open;
  roomAction(state,'washroomOpen');state.washroomMoving=true;
  const to=+state.washroomOpen,start=performance.now();
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:510;
  function move(now){
   if(stopped)return;
   const k=duration?Math.max(0,Math.min(1,(now-start)/duration)):1;
   setPublicWC(group,from+(to-from)*k*k*(3-2*k));
   frame=k<1?requestAnimationFrame(move):0;
   if(!frame){delete state.washroomMoving;sync()}
   stage.r.shadowMap.needsUpdate=true;stage.draw();
  }
  sync();move(start);
 }
 return {pick,label,use,obscures,dispose(){
  stopped=true;
  clearTimeout(timeout);if(stream)stream.visible=false;
  if(frame)cancelAnimationFrame(frame);
  delete state.washroomMoving;setPublicWC(group,+!!state.washroomOpen);
  stage.r.shadowMap.needsUpdate=true;
 }};
}
