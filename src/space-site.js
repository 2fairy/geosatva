import * as T from 'three';
import {pavilion} from './space-pavilion.js';
import {gardenBlocks,gardenVisit} from './space-garden-visit.js';
import {saunaRig,saunaSweep,saunaVisit} from './space-sauna-door.js';
import {publicWCTouch,publicWCVisit} from './space-public-wc-door.js';
import {setPublicWC} from './space-public-wc.js';
import {gardenRig,optimizeGarden} from './space-garden-model.js';
import {activityTouch} from './space-activities.js';
import {mirror} from './space-zones.js';
import {detailAssembly} from './space-details.js';
import {dressRoom} from './hd6-surfaces.js';
import {setMirror} from './space-bath.js';
import {setChairs} from './space-chairs.js';
import {setCinema} from './space-cinema.js';
import {sofaBox,localCabinet} from './space-modules.js';
import {roomScreens,screensClear,screenTargets} from './room-screens.js';
import {privacySweep,setPrivacy} from './space-privacy.js';
import {roomAction} from './space-actions.js';
import {setTable} from './space-podium.js';
import {setUtilityDoors,utilityHandles} from './space-utility-doors.js';
import {setHeatCassette} from './space-heat-cassette.js';
import {setSofa} from './space-sectional.js';
import {openWardrobe,wardrobeTray} from './space-wardrobe.js';
import {openPantry} from './space-pantry.js';
import {openKitchen} from './space-kitchen.js';

const radius=.24;
const touching=(x,z,[l,r,a,b])=>Math.hypot(Math.max(l-x,x-r,0),Math.max(a-z,z-b,0))<radius-1e-6;
function wetBlocks(c){
 const [L,R,A,B]=mirror(c.sign,c.bath),l=L+.065,r=R-.065,a=A+.065,b=B-.065;
 const rooms=c.services?.rooms??[];
 const wet=rooms.some(q=>q.name==='utility'),sideDoor=rooms.some(q=>q.name==='laundry'&&q.access==='bath');
 const split=Math.min(c.jamb-.054,r-.92);
 const screen=c.showerLength??Math.min(.82,b-a-.59),sink=(l+split)/2;
 return [
  [L,R,-50,a],...wet?[]:[[L,l,a,B]],...sideDoor?[]:[[r,R,a,B]],[L,c.jamb,b,B],[R-.1,R,b,B],
  [sink-.185,sink+.185,a,a+.48],...wet?[]:[[l,l+.567,b-.50,b-.135]],
  [split-.015,split+.015,a,a+screen],
  ...(c.tub?[[split,r,a,a+1.68]]:[])
 ].map(q=>mirror(c.sign,q));
}

// Only furniture in the relevant clipped half can obstruct a visitor.
// Infinite fitting bounds stop at the lining. In particular they never
// stretch into the clearing, or through an open connection to the annex.
export function canOccupy(plan,X,Z,state={}){
 const c=plan.best,[x,z]=plan.shell.local(X,Z);
 if(!c.activity&&!screensClear(roomScreens(plan),x,z,state,radius))return false;
 if(plan.shell.inside(x,z)){
  if(gardenBlocks(c,x,z,state.lift,radius))return false;
  if(state.saunaMoving&&saunaSweep(c.sauna,x,z,radius))return false;
  if(c.publicWC&&publicWCTouch(c.publicWC,x,z,radius,state))return false;
  if(c.items?.some(q=>!q.low&&activityTouch(q,x,z,radius,state.saunaClosed||state.saunaMoving?0:1)))return false;
  if(c.activity)return true;
  const bath=c.familyBath;
  for(const box of c.occupied){
   if(box===c.bathBox&&(state.door||bath)||bath?.wings.some(q=>q.box===box))continue;

   const room=c.services?.rooms?.find(q=>q.box===box);
   if(room?room.blocks.some(o=>touching(x,z,o)):touching(x,z,box))return false;
  }
  if(c.tea&&touching(x,z,c.tea.box))return false;
  if(state.chairs&&c.chairs?.some(q=>touching(x,z,q.open.box)))return false;
  if(bath){
   if(bath.blocks.some(q=>touching(x,z,q))||
     bath.doors.some(q=>!state[q.key]&&touching(x,z,q.box)))return false;
  }else if(state.door&&wetBlocks(c).some(q=>touching(x,z,q)))return false;
  if(c.podium&&(state.table||state.folding)&&touching(x,z,c.podium.sweep))return false;
  if(!c.classic&&!c.podium&&state.drawer&&!state.night&&touching(x,z,sofaBox(c.sofa,-c.sofa.width/2,c.sofa.width/2,-.295,0)))return false;
  if(state.tray&&c.wardrobe?.pose){
   const w=c.wardrobe,{yaw,origin:[u,v]}=w.pose;
   const cs=Math.cos(yaw),sn=Math.sin(yaw),q=wardrobeTray(localCabinet(w));
   if(q&&touching((x-u)*cs-(z-v)*sn,(x-u)*sn+(z-v)*cs,q.clear))return false;
  }
  if(state.project&&c.cinema){
   const {center:[u,,v],width}=c.cinema;
   if(touching(x,z,[u-width/2-.025,u+width/2+.025,v-.004,v+.006]))return false;
  }
  if(state.night&&c.sofaBed&&touching(x,z,c.sofaBed))return false;
 }else if(plan.annex){
  const a=plan.annex,[u,v]=a.shell.local(X,Z);
  if(a.shell.inside(u,v)){
   if(gardenBlocks(a.best,u,v,-state.lift,radius))return false;
   if(a.best?.items?.some(q=>!q.low&&activityTouch(q,u,v,radius)))return false;
   if([...a.regions,...a.returns].some(r=>touching(u,v,r.box)))return false;
  }
 }
 return true;
}

export function spaceHome(stage,plan,state={},options={}){
 const {shared,contents=true}=options;
 if(plan.best.activity){
  if(!contents)return pavilion(stage,plan,state);
  const assembly=shared?.assembly??detailAssembly(plan);
  optimizeGarden(assembly.layers);
  gardenRig(assembly.layers)?.(state.lift);
  const sauna=saunaRig(assembly.layers);
  sauna?.set(+!state.saunaClosed);
  if(plan.best.publicWC)setPublicWC(assembly.layers.activities.getObjectByName('Гостевой санузел'),+!!state.washroomOpen);
  return pavilion(stage,plan,state,{assembly,shared,dressRoom,gardenVisit,saunaVisit,sauna,publicWCVisit,
   clear:(x,z)=>canOccupy(plan,x,z,state)});
 }
 const assembly=shared?.assembly??detailAssembly(plan),{root,layers}=assembly,c=plan.best;
 const [ox,oz]=plan.shell.world(0,0),[x,z]=plan.shell.world(1,0);
 const yaw=Math.atan2(oz-z,x-ox);
 root.position.set(ox,0,oz);root.rotation.y=yaw;
 stage.scene.add(root);root.updateMatrixWorld(true);
 optimizeGarden(layers);
 gardenRig(layers)?.(state.lift);
 const finish=shared?.finish??dressRoom(root);
 if(shared)finish.locate();
 finish.attachFloor(stage.scene,stage,plan);
 const light=new T.PointLight(0xffdfbb,3.8,3.65,1.66);
 light.position.set((c.kitchen[0]+c.kitchen[1])/2,1.99,c.z+1.20);root.add(light);
 const start=plan.shell.world(...plan.entry),toward=plan.shell.world(c.sign*.04,c.z+.61);
 const spawn={x:start[0],z:start[1],yaw:Math.atan2(start[0]-toward[0],start[1]-toward[1])};
 const layout=roomScreens(plan);
 const targets=[];
 const bathLamp=new T.PointLight(0xffeddb,2.1,2.62,1.52);
 bathLamp.position.set(...layers.bath.userData.lamp);root.add(bathLamp);
 const reading=new T.PointLight(0xffd5a2,1.02,2.83,1.6);
 const [xBed,zBed]=[(c.bed[0]+c.bed[1])/2,(c.bed[2]+c.bed[3])/2];
 reading.position.set(xBed,Math.min(c.head-.16,(c.upper?2.16:0)+1.15),zBed);
 root.add(reading);
 function action(key,box,bottom,top,on,off){
  const [l,r,a,b]=box;
  targets.push({key,box:new T.Box3(new T.Vector3(l,bottom,a),new T.Vector3(r,top,b)),on,off});
 }
 action('kitchen',c.kitchen,.16,2.1,['Открыть кухню','Open kitchen'],['Скрыть кухню','Hide kitchen']);
 if(c.familyBath)for(const d of c.familyBath.doors){
  const wc=d.key==='wc';
  action(d.key,d.box,.025,d.top,wc?['Открыть туалет','Open WC']:['Открыть душ','Open shower'],
   wc?['Закрыть туалет','Close WC']:['Закрыть душ','Close shower']);
  targets.at(-1).cabin=d;
 }else action('door',mirror(c.sign,[c.jamb,c.jamb+c.door,c.z-.065,c.z]),.02,2,
  ['Открыть санузел','Open bathroom'],['Закрыть санузел','Close bathroom']);
 if(c.tech)action('pantry',c.tech,.16,2.1,['Открыть техшкаф','Open service cabinet'],['Закрыть техшкаф','Close service cabinet']);
 const w=c.wardrobe;
 if(w?.pose){
  const inv=new T.Matrix4().makeRotationY(w.pose.yaw).setPosition(w.pose.origin[0],0,w.pose.origin[1]).invert();
  for(const [side,key] of [[-1,'left'],[1,'right']]){
   const b=side===1?[0,w.length/2]:[-w.length/2,0];
   action(key,[...b,.01,.655],.05,2.01,['Открыть шкаф','Open wardrobe'],['Закрыть шкаф','Close wardrobe']);
   targets.at(-1).transform=inv;
  }
  const high=layers.wardrobe.userData.overhead;
  if(high){
   const [x,y,z]=high.point;
   action('overhead',[x-.48,x+.48,z-.12,z+.12],y-.12,y+.29,['Открыть антресоль','Open upper cabinet'],['Закрыть антресоль','Close upper cabinet']);
  }
  const tray=layers.wardrobe.userData.tray;
  if(tray){
   const {x,w,y}=tray;
   action('tray',[x-w/2,x+w/2,.36,.91],y-.02,y+(tray.fold?.41:.19),
    tray.fold?['Опустить полку','Unfold desk']:['Выдвинуть лоток','Open tray'],
    tray.fold?['Поднять полку','Fold desk']:['Задвинуть лоток','Close tray']);
   targets.at(-1).transform=inv;
  }
 }
 const screenActions=[];
 function fitHandles(){
  screenActions.length=0;
  for(const q of screenTargets(layout,state)){
   const [l,r,a,b]=q.box;
   screenActions.push({...q,box:new T.Box3(new T.Vector3(l,q.lo,a),new T.Vector3(r,q.hi,b))});
  }
 }
 if(c.cinema){
  const {center:[x,,z],width}=c.cinema;
  action('project',[x-width/2,x+width/2,z-.005,z+.033],.547,2.1,['Включить проектор','Project'],['Поднять экран','Raise screen']);
 }
 if(c.chairs?.length)action('chairs',c.coffeeBox,.04,.68,['Расставить стулья','Set chairs'],['Убрать стулья','Stow chairs']);
 const m=layers.bath.userData.mirrorAccess;
 if(m)action('mirror',[m.x-.34,m.x+.34,m.back,m.z+.025],m.y-.33,m.y+.33,['Открыть ревизию','Inspect services'],['Вернуть зеркало','Close mirror']);
 for(const room of c.services?.rooms??[]){
  utilityHandles(layers.bays,room.name).forEach(([x,y,z],i)=>{
   const right=i%2;
   action(room.name+(right?'Right':'Left'),[x-.072,x+.072,z-.072,z+.072],y-.31,y+.31,
    right?['Правая секция','Right door']:['Левая секция','Left door'],['Закрыть секцию','Close door']);
   targets.at(-1).room=room;
  });
 }
 const cassette=layers.cassette?.userData.cassette;
 if(cassette){
  const [x,y,z]=cassette.point;
  action('cassette',[x-.24,x+.24,z-.24,z+.24],y-.146,y+.146,['Выдвинуть кассету','Open cassette'],['Убрать кассету','Stow cassette']);
 }
 const half=c.sofa.width/2;
 const chest=layers.living.userData.chest;
 for(const q of chest?.boxes??[])action('chest',q.handle,chest.cap-.055,chest.cap+(c.podium?.105:.41),
  ['Открыть нишу','Open chest'],['Закрыть нишу','Close chest']);
 if(c.podium){
  action('table',c.podium.mount,.36,c.podium.mountTop,['Стол из стены','Unfold table'],['Убрать стол','Fold table']);
  action('table',c.podium.sweep,c.podium.table[2]-.06,c.podium.table[2]+.025,['Стол из стены','Unfold table'],['Убрать стол','Fold table']);
  targets.at(-1).unfolded=true;
 }else if(!c.classic)action('drawer',sofaBox(c.sofa,-half,half,0,.24),.03,.29,['Выдвинуть ящики','Open drawers'],['Задвинуть ящики','Close drawers']);
 if(c.sofaBed)action('night',c.podium?c.sofaBed:sofaBox(c.sofa,-half,half,-.003,.63),c.podium?.top??.28,c.podium?c.podium.top+.29:.65,
  c.podium?['Разложить постель','Make guest bed']:['Разложить диван','Guest bed'],
  c.podium?['Собрать постель','Stow guest bed']:['Сложить диван','Fold sofa']);
 const leaves=[];
 layers.bath.traverse(o=>{if(o.userData.slideX)leaves.push(o)});
 function update(){
  openKitchen(layers.kitchen,+!!state.kitchen);
  setMirror(layers.bath,+!!state.mirror);
  if(layers.chairs)setChairs(layers.chairs,+!!state.chairs);
  if(layers.wardrobe)openWardrobe(layers.wardrobe,state.slide??0,+!!state.tray,+!!state.overhead);
  if(layers.privacy&&!state.sliding){
   setPrivacy(layers.privacy,'sleep',+!!state.shade);
   setPrivacy(layers.privacy,'partition',+!!state.partition);
   fitHandles();
  }
  if(layers.cinema)setCinema(layers.cinema,+!!state.project);
  light.intensity=state.project?.37:3.8;
  if(layers.pantry)openPantry(layers.pantry,+!!state.pantry);
  for(const o of leaves)o.position.x=state[o.userData.bathDoor??'door']?o.userData.slideX:0;
  setSofa(layers,state);
  if(c.podium)setTable(layers.living,+!!state.table);
  if(layers.cassette)setHeatCassette(layers.cassette,+!!state.cassette);
  for(const name of ['laundry','utility'])setUtilityDoors(layers.bays,name,state[name]);
  stage.r.shadowMap.needsUpdate=true;
 }
 update();
 let plane=null;
 function display(){
  const show=stage.filled&&!stage.referenceRoom;
  if(root.visible!==show){root.visible=show;stage.r.shadowMap.needsUpdate=true}
  const section=stage.cutaway&&!stage.walkKind?stage.sectionPlane:null;
  if(plane!==section){
   plane=section;
   const planes=plane?[plane]:null;
   root.traverse(o=>{
    if(!o.material)return;
    o.material.clippingPlanes=planes;o.material.clipShadows=!!plane;o.material.needsUpdate=true;
   });
  }
 }
 const clear=(x,z)=>canOccupy(plan,x,z,state);
 function visit(){
  const ui=document.querySelector('#roomAction'),cam=stage.cam,eyeRay=new T.Ray(),hit=new T.Vector3();
  const inv=root.matrixWorld.clone().invert();
  let focus,motion=0,foldFrame=0;
  const garden=gardenVisit(stage,plan,state,layers,sync);
  const localRay=new T.Ray();
  function enabled(key){
   const door=/^(utility|laundry)(Left|Right)$/.exec(key);
   if(door)return state[door[1]]===(door[2]==='Left'?1:-1);
   return key==='left'?state.slide===1:key==='right'?state.slide===-1:!!state[key];
  }
  function pick(ray){
   const tray=garden?.pick(ray);
   if(tray)return tray;
   if(ray)eyeRay.copy(ray);else{eyeRay.origin.copy(cam.position);cam.getWorldDirection(eyeRay.direction)}
   eyeRay.applyMatrix4(inv);
   let candidate,distance=2.65;
   const p=eyeRay.origin;
   if(!state.sliding)for(const q of screenActions){
    if(!eyeRay.intersectBox(q.box,hit))continue;
    const d=hit.distanceTo(p);
    if(d<distance){
     distance=d;candidate=q;
     q.blocked=privacySweep(q.item,0,1,p.x,p.z,0,radius);
    }
   }
   const outside=!plan.shell.inside(p.x,p.z);
   if(outside&&cassette?.kind!=='underfloor')return candidate;
   for(const q of targets){
    if(q.key==='cassette'){
     if(cassette.kind==='underfloor'?!outside:(!state.pantry||outside||p.z<c.z))continue;
    }else if(outside)continue;
    else if(q.room){
     const [l,r,a,b]=q.room.box;
     if(p.x<l-.08||p.x>r+.08||p.z<a||p.z>b+.08)continue;
    }else if(q.cabin){
     if(p.z>c.z||state[q.key]&&touching(p.x,p.z,q.cabin.box))continue;
     const [l,h]=c.familyBath.hall;
     if(q.cabin.side>0?p.x<l:p.x>h)continue;
    }else if(q.key==='mirror'){
     if(p.z>=c.z||!c.familyBath&&!state.door)continue;
     if(c.familyBath&&(p.x<c.familyBath.hall[0]||p.x>c.familyBath.hall[1]))continue;
    }else if(q.key!=='door'&&p.z<c.z)continue;
    if(q.unfolded&&!state.table||q.key==='pantry'&&state.cassette)continue;
    if(q.key==='tray'&&state.slide!==-1)continue;
    if(q.key==='project'&&!state.project&&(state.kitchen||p.y+eyeRay.direction.y*1.6<1.78))continue;
    if(q.key==='drawer'&&state.night||q.key==='kitchen'&&state.project)continue;
    localRay.copy(eyeRay);
    if(q.transform)localRay.applyMatrix4(q.transform);
    if(!localRay.intersectBox(q.box,hit))continue;
    const d=hit.distanceTo(localRay.origin);
    if(['chairs','drawer','tray','night','project','table'].includes(q.key)){
     const next=roomAction({...state},q.key);
     if(!canOccupy(plan,cam.position.x,cam.position.z,next))continue;
    }
    if(d>=distance||q.key==='door'&&state.door&&touching(p.x,p.z,mirror(c.sign,[c.jamb,c.jamb+c.door,c.z-.065,c.z])))continue;
    distance=d;candidate=q;
   }
   return candidate;
  }
  function sync(){
   focus=pick();ui.hidden=!focus;
   if(focus?.lift){ui.textContent=garden.label(focus);return}
   if(focus?.blocked){ui.textContent=document.documentElement.lang==='en'?'Step out of the doorway':'Отойдите от створки';return}
   if(focus)ui.textContent=(enabled(focus.key)?focus.off:focus.on)[document.documentElement.lang==='en'?1:0]+' · F';
  }
  function use(q=focus){
   if(!q||state.folding)return;
   if(q.lift){garden.use(q);return}
   if(q.item){
    const p=plan.shell.local(cam.position.x,cam.position.z);
    if(state.sliding||privacySweep(q.item,0,1,...p,0,radius)){sync();return}
    state.sliding=q.item.key;
    const from=+!!state[q.key],start=performance.now();
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:q.key==='partition'?820:650;
    roomAction(state,q.key);
    const move=now=>{
     const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
     setPrivacy(layers.privacy,q.item.key,from+(1-2*from)*t*t*(3-2*t));
     if(t<1)motion=requestAnimationFrame(move);
     else{delete state.sliding;motion=0;fitHandles();stage.r.shadowMap.needsUpdate=true}
     sync();stage.draw();
    };
    move(start);return;
   }
   const before=!!state.table;
   roomAction(state,q.key);
   if(c.podium&&before!==!!state.table&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const start=performance.now();
    state.folding=true;
    setSofa(layers,{night:false});
    const step=now=>{
     const t=Math.min(1,Math.max(0,(now-start)/720)),k=t*t*(3-2*t);
     setTable(layers.living,before?1-k:k);
     if(t<1)foldFrame=requestAnimationFrame(step);
     else{foldFrame=0;delete state.folding;update();sync()}
     stage.draw();
    };
    step(start);return;
   }
   update();sync();stage.draw();
  }
  ui.onclick=()=>use();
  return {plan:{clear},spawn,sync,use:()=>use(),wake(){},
   click(ray){const q=pick(ray);if(q)use(q);return !!q},
   dispose(){
    if(foldFrame){cancelAnimationFrame(foldFrame);delete state.folding;update()}
    if(motion){cancelAnimationFrame(motion);delete state.sliding;update()}
    garden?.dispose();ui.onclick=null;ui.hidden=true;
   }};
 }
 return {root,plan:{clear},study:plan,display,visit,dispose(){
  for(const lamp of [light,bathLamp,reading]){lamp.removeFromParent();lamp.dispose()}
  if(shared){finish.detachFloor();root.removeFromParent()}
  else{finish.dispose();assembly.dispose()}
  stage.r.shadowMap.needsUpdate=true;
 }};
}
