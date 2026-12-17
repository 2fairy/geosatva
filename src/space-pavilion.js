import * as T from 'three';
import {deckGround} from './deck.js';
import {relief,surfaceHeight} from './terrain.js';
import {pitchModel,pitchHeight} from './space-pitch.js';
import {tentModel,setTentOpen} from './space-tent.js';
import {coverClear} from './space-canopy.js';
import {poolReflections} from './space-pool-reflections.js';
import {poolFloor} from './space-pool-floor.js';

function release(group){
 if(!group)return;
 group.removeFromParent();
 const parts=new Set();
 group.traverse(o=>{
  if(o.isInstancedMesh)parts.add(o);
  if(o.geometry)parts.add(o.geometry);
  if(o.material)parts.add(o.material);
 });
 for(const obj of parts)obj.dispose();
}

// The house and the temporary shelter share the envelope math only.
// Coordinates are kept in the walking stage's world, never in the
// flattened plan or the carbon copy of the nominal residential opening.
// A frame or shell needs the pitched site and operable flap only. The
// interior supplies its existing assembly and interaction hooks on visit.
export function pavilion(stage,plan,state,room){
 const root=new T.Group(),shell=plan.shell;
 const {assembly,shared,clear=()=>true}=room??{};
 const [ox,oz]=shell.world(0,0),[x,z]=shell.world(1,0);
 const nominal=stage.group,windowLight=stage.windowLight;
 const tent=plan.canopy&&tentModel(plan);
 const opening=assembly&&!tent?poolFloor(stage,plan):null;
 let pitch,terrain,soil,hidden=false,plane,shade,elevation=0;
 root.name=tent?'Тент на грунте':'Дневной павильон';
 root.position.set(ox,0,oz);root.rotation.y=Math.atan2(oz-z,x-ox);
 if(assembly)root.add(assembly.root);
 const lamp=new T.PointLight(0xffe6c6,tent?2.45:3.1,5,1.66);
 lamp.position.set(0,Math.min(2.69,plan.bands.profile.peak-.15),0);
 const pool=assembly&&plan.best?.pool;
 const reflection=pool&&poolReflections(stage,root,pool);
 const heat=pool&&plan.best?.sauna;
 if(heat?.door&&heat.outward){
  const [nx,nz]=heat.outward;
  lamp.color.setHex(0xffaf63);lamp.intensity=2.35;lamp.distance=3.64;
  lamp.position.set(heat.door[0]-nx*.56,2.77,heat.door[1]-nz*.56);
 }else if(pool)lamp.intensity=1.52;
 root.add(lamp);
 function grade(geometry,changed=false){
  if(!tent||!changed&&pitch&&soil===geometry)return;
  soil=geometry;
  const sample=geometry?.parameters?.widthSegments?surfaceHeight(geometry):relief;
  const at=(u,v)=>sample(...shell.world(u,v));
  // The maximum of the site vertices and the perimeter samples keeps
  // all original terrain below the even patch, including on a slope.
  const extent=Math.max(...plan.canopy.corners.filter(p=>p[1]<.01).map(([a,,b])=>Math.hypot(a,b)),1)+.33;
  let highest=at(0,0);
  for(let u=-extent;u<=extent;u+=.18)for(let v=-extent;v<=extent;v+=.18){
   if(u*u+v*v<=extent*extent)highest=Math.max(highest,at(u,v));
  }
  const pos=geometry?.attributes?.position;
  for(let i=0;i<(pos?.count??0);i++){
   const dx=pos.getX(i)-ox,dz=pos.getZ(i)-oz;
   if(dx*dx+dz*dz<extent*extent)highest=Math.max(highest,pos.getY(i));
  }
  const flat=highest+.029;
  terrain=(u,v)=>at(u,v)-flat;
  elevation=deckGround+flat;root.position.y=elevation;
  release(pitch);pitch=pitchModel(plan,terrain);root.add(pitch);
  root.updateMatrixWorld(true);
  shade?.locate();
  stage.r.shadowMap.needsUpdate=true;
 }
 if(tent){
  root.add(tent);setTentOpen(tent,+!!state.tent);
  grade(stage.clearing?.ground?.geometry);
 }
 stage.scene.add(root);root.updateMatrixWorld(true);
 if(assembly){
  shade=shared?.finish??room.dressRoom(assembly.root);
  if(shared)shade.locate();
  if(!tent)shade.attachFloor(stage.scene,stage,plan);
 }
 const ground=(x,z)=>{
  const setting=stage.clearing?.setting,deck=setting?.deck?.(x,z);
  if(deck!=null)return deckGround+deck;
  return root.position.y+pitchHeight(plan,terrain,...shell.local(x,z));
 };
 const entry=shell.world(...plan.entry),toward=shell.world(0,0);
 const spawn={x:entry[0],z:entry[1],yaw:Math.atan2(entry[0]-toward[0],entry[1]-toward[1])};
 function base(show){
  if(!tent||hidden===show)return;
  hidden=show;
  if(nominal)nominal.visible=!show;
  if(windowLight)windowLight.visible=!show&&!!stage.filled&&!!stage.glassCells?.size;
  stage.r.shadowMap.needsUpdate=true;
 }
 function display(){
  const show=(!!stage.filled||!!tent)&&!stage.referenceRoom;
  opening?.show(show&&stage.filled!==false);
  if(tent){
   const filled=!!stage.filled;
   if(pitch)pitch.visible=filled;
   if(assembly)assembly.root.visible=filled;
   lamp.visible=filled&&!!assembly;
   for(const node of tent.children)node.visible=node.userData.tent==='frame'||filled&&
    (node.userData.tent!=='flap'||tent.userData.open<1);
   const level=filled?elevation:0;
   if(root.position.y!==level){root.position.y=level;root.updateMatrixWorld(true)}
  }
  if(root.visible!==show){root.visible=show;stage.r.shadowMap.needsUpdate=true}
  base(show);
  const section=stage.cutaway&&!stage.walkKind?stage.sectionPlane:null;
  if(plane===section)return;
  plane=section;
  const planes=plane?[plane]:null;
  root.traverse(o=>{
   if(!o.material)return;
   o.material.clippingPlanes=planes;o.material.clipShadows=!!plane;o.material.needsUpdate=true;
  });
 }
 function visit(){
  const actions=[room?.saunaVisit,room?.publicWCVisit,room?.gardenVisit]
   .map(create=>create?.(stage,plan,state,assembly.layers,sync)).filter(Boolean);
  const ui=actions.length?document.querySelector('#roomAction'):null;
  let focus;
  function pick(cursor){
   let best;
   for(const action of actions){
    const target=action.pick(cursor);
    if(!target||best&&best.target.distance<=target.distance)continue;
    if(!target.retract&&actions.some(other=>other!==action&&other.obscures?.(cursor,target.distance)))continue;
    best={action,target};
   }
   return best;
  }
  function sync(){
   if(!ui)return;
   focus=pick();ui.hidden=!focus;
   if(focus)ui.textContent=focus.action.label(focus.target);
  }
  const use=()=>focus?.action.use(focus.target);
  if(ui)ui.onclick=use;
  return {plan:{clear},spawn,sync,use,wake(){},
   click(ray){const hit=pick(ray);if(hit)hit.action.use(hit.target);return !!hit},
   dispose(){for(const action of actions)action.dispose();if(ui){ui.onclick=null;ui.hidden=true}}};
 }
 const passage=(x,z)=>Math.abs(x)<69&&Math.abs(z)<69&&!stage.clearing?.setting?.blocked?.(x,z)&&coverClear(plan,x,z,state.tent);
 function door(pad){
  const button=pad.querySelector('#toggleDoor');
  let frame,notice;
  function label(blocked=false){
   const en=document.documentElement.lang==='en';
   button.hidden=false;
   button.textContent=blocked?(en?'Step back':'Отойдите'):(state.tent?(en?'Lower flap':'Закрыть'):(en?'Roll up flap':'Открыть'))+' · E';
   button.setAttribute('aria-expanded',String(!!state.tent));
  }
  function toggle(){
   if(frame)return;
   clearTimeout(notice);
   const p=stage.cam.position;
   if(state.tent&&!coverClear(plan,p.x,p.z,false)){
    label(true);notice=setTimeout(()=>label(),1200);return;
   }
   const from=+!!state.tent;state.tent=!state.tent;label();
   const begin=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:840;
   function step(now){
    const t=duration?T.MathUtils.clamp((now-begin)/duration,0,1):1;
    setTentOpen(tent,from+(1-2*from)*t*t*(3-2*t));
    stage.r.shadowMap.needsUpdate=true;stage.draw();
    frame=t<1?requestAnimationFrame(step):null;
   }
   frame=requestAnimationFrame(step);
  }
  const raycaster=new T.Raycaster();
  function click(ray){
   raycaster.ray.copy(ray);raycaster.far=5.5;
   const hit=raycaster.intersectObject(tent,true).find(h=>h.object.visible);
   if(!hit)return;
   const [u,v]=shell.local(hit.point.x,hit.point.z);
   if(v>0&&u>=plan.canopy.lo-.05&&u<=plan.canopy.hi+.05&&hit.point.y-root.position.y<plan.canopy.top+.12)toggle();
  }
  button.onclick=toggle;label();
  return {toggle,click,get moving(){return !!frame},dispose(){
   clearTimeout(notice);cancelAnimationFrame(frame);button.onclick=null;
   setTentOpen(tent,+!!state.tent);stage.r.shadowMap.needsUpdate=true;
  }};
 }
 return {root,plan:{clear},study:plan,display,visit,canopy:plan.canopy,tent,poolFloor:opening,
  ...(tent?{door,ground,passage,grade}:{}),dispose(){
   opening?.dispose();reflection?.dispose();
   base(false);lamp.dispose();room?.sauna?.dispose();
   if(shared){shade.detachFloor();assembly.root.removeFromParent()}
   else{shade?.dispose();assembly?.dispose()}
   release(tent);release(pitch);root.removeFromParent();
   stage.r.shadowMap.needsUpdate=true;
  }};
}
