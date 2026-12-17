import * as T from 'three';
import {roomFrustum,roomPerspective} from './editor-flow.js';
import {OrbitControls} from '../node_modules/three/examples/jsm/controls/OrbitControls.js';
import {Reflector} from '../node_modules/three/examples/jsm/objects/Reflector.js';
import {component} from './model-details.js';
import {programmeViews,bridgePose,islandPose} from './space-program-views.js';
import {gardenRig,optimizeGarden} from './space-garden-model.js';
import {saunaRig} from './space-sauna-door.js';
import {setPublicWC} from './space-public-wc.js';
import {replantGarden} from './space-kasane.js';
import {tentModel,setTentOpen,setTentCutaway} from './space-tent.js';
import {pitchModel} from './space-pitch.js';
import {detailAssembly} from './space-details.js';
import {openKitchen,openFridge} from './space-kitchen.js';
import {setCinema} from './space-cinema.js';
import {cameraState} from './space-actions.js';
import {cabinetPoint} from './space-modules.js';
import {setHeatCassette} from './space-heat-cassette.js';
import {setTable} from './space-podium.js';
import {setUtilityDoors,utilityHandles} from './space-utility-doors.js';
import {setSofa} from './space-sectional.js';
import {openWardrobe} from './space-wardrobe.js';
import {setPrivacy} from './space-privacy.js';
import {jointView} from './room-screens.js';
import {setMirror,mirrorMount} from './space-bath.js';
import {setChairs} from './space-chairs.js';
import {openPantry} from './space-pantry.js';
import {dressRoom} from './hd6-surfaces.js';
import {spaceHome} from './space-site.js';
import {alignSurvey,showSiteBase} from './room-site.js';
import {studyShell,studyFloor,annexPart} from './space-shell.js';
import {mid,mirror} from './space-zones.js';

const clamp=T.MathUtils.clamp;
export function viewpoints(plan,layers){
 const c=plan.best,[x,z]=plan.entry;
 if(c.activity)return programmeViews(plan).views;
 const side=c.livingSide,[line,,a,b]=mirror(side,c.seatBox);
 const [kx,kz]=mid(c.kitchen),[,sz]=mid(c.lounge);
 // Eye positions lie on a verified route. Nearby props, the window
 // orientation and the service wall move with the selected layout.
 const aisle=c.z+.66+plan.width/2;
 const along=(x1,y1)=>[x1,1.49,clamp(y1,aisle,z)];
 const views={
  entry:{eye:along(x,z),target:[c.sign*.04,1.255,c.z+.61],fov:80},
  kitchen:{eye:along(x,kz+2.19),target:[kx,1.09,kz],fov:70},
  living:{eye:along(x,sz-.77),target:[side*(line+.17),.775,(a+b)/2],fov:76},
  bath:layers.bath.userData.view,sleep:layers.sleep.userData.view
 };
 if(c.secondary)views.downstairs=c.secondary.view;
 if(c.hammock)views.hammock=c.hammock.view;
 const divider=layers.privacy?.userData.privacy.partition;
 if(divider)views.partition=jointView(divider);
 if(layers.sleep.userData.fromBed)views.pillow=layers.sleep.userData.fromBed;
 const wet=layers.bath.userData;
 if(wet.wcView)views.wc=wet.wcView;
 if(wet.showerView){
  const {eye,target}=wet.showerView;
  views.shower=c.services?.showerView??{eye:[eye[0]-c.sign*.115,1.51,eye[2]+.11],target:[target[0],1.22,target[2]],fov:89};
 }
 for(const item of wet.recesses??[])views['niche-'+item.name]=item.view;
 for(const item of c.services?.rooms??[])views[item.name]=item.view;
 const m=wet.mirrorAccess;
 if(m)views.mirror={eye:[m.x+c.sign*.088,1.52,m.z+.625],target:[m.x,1.54,m.back-.035],fov:64};
 if(c.flue){
  const [u,h,v]=c.flue.inner,[a,,b]=c.flue.axis;
  const d=1.35/Math.hypot(a,b);
  views.stack={eye:[u-d*a+.19*b,Math.max(2.75,h-.08),v-d*b-.19*a],target:[u,h+.084,v],fov:72};
 }
 if(c.services?.panel){
  const [x,z]=mid(c.services.panel.box);
  const a=plan.shell.ceiling([x-.02,x+.02,z-.02,z+.02]);
  views.service={eye:[x+c.sign*.059,Math.min(a-.09,2.88),z+.087],target:[x,2.12,z],fov:61};
 }
 if(c.wardrobe?.pose){
  const at=(u,h,d)=>{const [x,z]=cabinetPoint(c.wardrobe.pose,u,d);return [x,h,z]};
  views.wardrobe={eye:at(0,1.66,3.10),target:at(0,1.76,.42),fov:71};
  if(layers.wardrobe.userData.overhead)views.overhead=layers.wardrobe.userData.overhead;
  const drawer=layers.wardrobe.userData.tray;
  if(drawer)views.tray=drawer.fold?{eye:at(drawer.x-.063,1.30,1.26),target:at(drawer.x,.768,.585),fov:60}:{eye:at(drawer.x-.1,1.46,1.19),target:at(drawer.x,drawer.y+.077,.732),fov:64};
 }
 const u=c.sofa,across=u.facing==='kitchen';
 if(across)views.living={eye:along(x,aisle+.08),target:[u.center,.72,u.line+.32],fov:81};
 if(c.podium)views.living=c.podium.view;
 if(layers.living?.userData.chest?.view)views.chest=layers.living.userData.chest.view;
 const inspect=(v,h,d)=>across?[u.center-v,h,u.line+d]:[side*(u.line+d),h,u.center+side*v];
 views.drawer={eye:inspect(0,1.19,-.45),target:inspect(0,.15,-.076),fov:75};
 if(c.cinema)views.cinema={eye:c.cinema.eye,target:c.cinema.center,fov:58};
 if(c.stove){
  const [u,v]=mid(c.stove.box);
  views.stove={eye:[u-c.sign*.25,1.31,c.stove.clear[3]-.06],target:[u,.64,v],fov:68};
 }
 if(layers.cassette){
  const q=layers.cassette.userData.cassette;
  views.cassette=q.view;
  if(!c.tech||q.kind==='underfloor')views.boiler=q.view;
 }
 if(c.tech&&(!layers.cassette||layers.cassette.userData.cassette.kind==='cabinet')){
  const [u,v]=mid(c.tech);
  const offset=c.sign*.32;
  views.boiler={eye:[u+offset,1.36,c.tech[3]+Math.min(.78,plan.width-.04)],target:[u,1.21,v+.2],fov:82};
 }
 if(plan.annex&&!plan.annex.best?.activity){
  const map=([x,y,z])=>{const [u,v]=plan.annexTransform.toMain([x,z]);return [u,y,v]};
  const {eye,target,fov}=plan.annex.view;
  views.annex={eye:map(eye),target:map(target),fov};
 }
 return Object.assign(views,programmeViews(plan).views);
}

function lighting(room,plan,layers,radius){
 const sun=new T.DirectionalLight(0xffe6c6,3.8);
 const window=new T.Vector3();
 let count=0;
 for(const {key,p} of plan.shell.triangles){
  if(!plan.glass.has(key))continue;
  for(const a of p){window.add(new T.Vector3(...a));count++}
 }
 if(count)window.divideScalar(count);
 if(Math.hypot(window.x,window.z)<.35)window.set(-radius*.48,2.4,radius*.73);
 sun.position.copy(window);sun.position.y=Math.max(window.y,radius*.8);
 sun.position.normalize().multiplyScalar(14);
 sun.castShadow=true;
 const extent=radius*1.22;
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.1,far:36});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1536,1536);
 Object.assign(sun.shadow,{bias:-.00014,normalBias:.006,radius:3,autoUpdate:false,needsUpdate:true});
 const fill=new T.HemisphereLight(0xf1f5ff,0xd4ac87,1.45);
 room.add(fill,sun,sun.target);
 const key=new T.SpotLight(0xffead5,12,8,1.14,.91,1.76);
 const [x,z]=plan.entry;
 key.position.set(x,2.05,z-.15);
 key.target.position.set(0,.47,0);
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);
 Object.assign(key.shadow,{bias:-.00028,normalBias:.006,radius:3,autoUpdate:false,needsUpdate:true});
 key.shadow.camera.near=.23;
 room.add(key,key.target);
 const glow=(pos,power,color=0xffcb8b)=>{
  const light=new T.PointLight(color,power,3.5,1.55);
  light.position.set(...pos);room.add(light);return light;
 };
 if(plan.best.activity){
  const tent=!!plan.canopy,cloth=plan.canopy?.cover==='canvas';
  const hub=glow([0,Math.min(2.98,plan.bands.profile.peak-.26),0],1.7,0xffedcd);
  if(layers.annex){
   const [x,z]=plan.annexTransform.offset;
   glow([x,2.7,z],3.7,0xffe6c6);
  }
  return {set(mode){
   const outside=mode==='outside',overview=mode==='orbit';
   key.intensity=outside?0:cloth?7:4.7;
   hub.intensity=outside?0:overview?.7:cloth?4.6:1.55;
   fill.intensity=outside?1.55:overview?1.67:cloth?1.45:1.11;
   sun.intensity=outside?3.5:overview?2.16:tent?2.63:4.6;
   sun.shadow.needsUpdate=key.shadow.needsUpdate=true;
  },fittings(open,slide,update){
   if(update)sun.shadow.needsUpdate=key.shadow.needsUpdate=true;
  },dispose(){key.dispose();sun.dispose()}};
 }
 const bath=glow(layers.bath.userData.lamp,1.75,0xffd5a5);
 const mirror=glow(layers.bath.userData.mirror.at.map((v,i)=>v+(i===2?.29:i===1?-.22:0)),.4,0xffdeb3);
 const kitchen=glow(layers.kitchen.userData.lamp,.67);
 const closet=layers.wardrobe&&glow(layers.wardrobe.userData.lamp,.36);
 glow(layers.living.userData.lamp,.61);
 if(layers.annex){
  const [x,y,z]=layers.annex.userData.lamp,[a,b]=plan.annexTransform.toMain([x,z]);
  glow([a,y,b],1.3);
 }
 const inspection=glow([0,2.4,0],0,0xffefd7);
 const lamps=layers.sleep.userData.lamps.map(q=>glow(q,.44));
 return {set(mode,lower,area,eye){
  inspection.intensity=area==='service'?.31:area==='stack'?.89:mode==='boiler'?.52:0;
  if(eye)inspection.position.set(...eye);
  key.intensity=mode==='bath'?0:mode==='sleep'&&plan.best.upper?1.2:mode==='orbit'?4.5:9;
  fill.intensity=mode==='bath'?.67:mode==='orbit'?1.64:1.04;
  sun.intensity=mode==='orbit'?2.15:4;
  bath.intensity=mode==='bath'?1.99:.32;
  mirror.intensity=mode==='bath'?.67:.12;
  lamps.forEach(l=>l.intensity=lower?0:.32);
  sun.shadow.needsUpdate=key.shadow.needsUpdate=true;
 },fittings(open,slide,update){
  kitchen.intensity=.56*open;
  if(closet)closet.intensity=.27*Math.abs(slide);
  if(update)sun.shadow.needsUpdate=key.shadow.needsUpdate=true;
 },dispose(){key.dispose();sun.dispose()}};
}

// The plot is shared by the open assembly, the eye-level cameras and the
// walk. The cutaway keeps its own lights so the furniture stays readable.
export function attachSpaceView(stage,host,plan,state,t,prepare){
 const scene=new T.Scene(),room=new T.Group();
 const assembly=detailAssembly(plan),{root,layers}=assembly;
 optimizeGarden(layers);
 const c=plan.best,poses=viewpoints(plan,layers);
 const orth=new T.OrthographicCamera(-1,1,1,-1,.1,120);
 const eye=new T.PerspectiveCamera(70,1,.021,135);
 const bg=new T.Color(0x1b2021);
 const points=plan.shell.floor.concat(plan.annex?plan.annex.shell.floor.map(plan.annexTransform.toMain):[]);
 const [cx,cz]=(plan.annexTransform?.offset??[0,0]).map(v=>v/2);
 const radius=Math.max(...points.map(([x,z])=>Math.hypot(x-cx,z-cz)));
 scene.add(room);room.add(root);
 room.rotation.y=plan.rotation*Math.PI/180;
 room.updateMatrixWorld(true);
 const finish=dressRoom(root);
 const tent=plan.canopy&&tentModel(plan);
 const cutaway=tent??studyShell(plan,finish);
 const fallbackPitch=tent&&pitchModel(plan);
 if(tent)room.add(tent,fallbackPitch);
 else room.add(cutaway,studyFloor(plan,finish));
 if(plan.annex){
  cutaway.add(annexPart(plan,studyShell(plan.annex,finish)));
  room.add(annexPart(plan,studyFloor(plan.annex,finish)));
 }
 const light=lighting(room,plan,layers,radius);
 // A mirror sees its own room. Reflections outside the wet core remain
 // environment-lit, so an ordinary orbit never renders the scene twice.
 const disk=layers.bath?.userData.mirror;
 const mirror=disk&&new Reflector(component('table',disk.radius,.001,disk.radius).rotateX(Math.PI/2),
  {textureWidth:320,textureHeight:320,multisample:0,color:0xb6b8ba,clipBias:.001});
 if(mirror){
  mirror.position.set(...disk.at);mirror.name='Отражение санузла';
  mirrorMount(layers.bath).add(mirror);
 }
 // One live reflection at a time. With the leaf open, walking or in
 // overview, the brushed backing uses the normal environment probe.
 const plate=layers.living?.getObjectByName('Зеркало стола');
 const glass=plate&&new Reflector(component('stem',.598,.334,.0003),
  {textureWidth:896,textureHeight:640,multisample:0,color:0x9ca7a9,clipBias:.001});
 if(glass){
  glass.name='Отражение комнаты';glass.visible=false;
  glass.rotation.x=Math.PI/2;
  glass.position.copy(plate.position);glass.position.y-=.00172;
  plate.parent.add(glass);
 }
 const controls=new OrbitControls(orth,host);
 controls.enablePan=false;controls.minZoom=.72;controls.maxZoom=3;
 controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.045;
 controls.target.set(cx,c.gantry?c.gantry.height*.42:c.upper?1.12:.8,cz).applyMatrix4(room.matrixWorld);
 const initial=plan.annex?new T.Vector3(-cz,Math.hypot(cx,cz)*1.15,cx).normalize().applyQuaternion(room.quaternion):
  new T.Vector3(-(c.livingSide??1)*.79,c.activity?1.34:.94,1).normalize();
 function top(){
  orth.position.copy(state.direction??initial).multiplyScalar(23).add(controls.target);
  orth.zoom=state.zoom??1;controls.update();
 }
 top();
 const labels=[],tags=programmeViews(plan,t).tags;
 for(const [key,name,box,y] of c.activity?tags:[
  ['sleep',t('Сон','Sleep'),c.bed,c.upper?2.77:.59],
  ...(c.secondary?[['downstairs',t('Спальня','Bedroom'),c.secondary.bed,.49]]:[]),
  ['bath',t('Санузел','Bath'),c.bath,2.17],
  ['kitchen',t('Кухня','Kitchen'),c.kitchen,1.28],
  ['living',t('Гостиная','Living'),c.lounge,.66],
  ['entry',t('Вход','Entry'),c.foyer,.12],
  ...tags,
  ...(plan.annex&&!plan.annex.best?.activity?[['annex',t('Второй купол','Second dome'),[cx*2,cx*2,cz*2,cz*2],1.27]]:[])
 ]){
  const el=document.createElement('button');
  el.type='button';el.dataset.camera=key;
  el.textContent=name;el.className='space-tag';host.append(el);
  const [x,z]=mid(box);labels.push({el,at:new T.Vector3(x,y,z),key});
 }
 const world=pos=>new T.Vector3(...pos).applyMatrix4(room.matrixWorld);
 const leaves=[];
 layers.bath?.traverse(o=>{if(o.userData.slideX)leaves.push(o)});
 let closed=false,parked=false,away=false,pan=0,tilt=0,fov=72,framed=1,drag,invalid=true,animation,inputFrame=0;
 let mounted,surveyTent,mounting=false;
 let warming=!!prepare,compilation;
 const [ox,oz]=plan.shell.world(0,0),[right,forward]=plan.shell.world(1,0);
 const modelYaw=Math.atan2(oz-forward,right-ox);
 const viewCamera=new T.PerspectiveCamera();
 const survey=new T.OrthographicCamera();
 const surveyTarget=new T.Vector3();
 function openPlot(){
  stage.previewingSite=true;
  if(!stage.filled)stage.fillForRoom();
  stage.syncLandscape();
 }
 function surveyPlot(){
  if(mounting||away||parked||closed||state.camera!=='orbit')return;
  mounting=true;
  try{
   openPlot();
   if(tent&&!surveyTent){
    surveyTent=spaceHome(stage,plan,state,{contents:false});
    surveyTent.contents=false;stage.generatedHome=surveyTent;
    surveyTent.display();surveyTent.tent.visible=false;
   }
  }finally{mounting=false}
 }
 function retireSurvey(){
  if(!surveyTent)return;
  if(stage.generatedHome===surveyTent){
   surveyTent.dispose();stage.generatedHome=null;
  }
  surveyTent=null;
 }
 // The same mesh buffers move between the diagram, eye-level views and
 // free walk. Avoid building a second garden and a second copy of the shell.
 function connect(){
  if(mounted||away||parked||closed)return;
  if(state.camera==='orbit')return surveyPlot();
  mounting=true;
  try{
   retireSurvey();
   openPlot();
   mounted=spaceHome(stage,plan,state,{shared:{assembly,finish}});
   mounted.contents=true;
   stage.generatedHome=mounted;
   mounted.display();
   stage.r.shadowMap.needsUpdate=true;
  }finally{mounting=false}
 }
 function disconnect(lending=false){
  retireSurvey();
  stage.previewingSite=false;
  stage.onWorldProgress?.(1);
  if(!mounted)return;
  if(!lending){
   if(stage.generatedHome===mounted){
    mounted.dispose();stage.generatedHome=null;
   }
   root.position.set(0,0,0);root.rotation.set(0,0,0);room.add(root);
   root.updateMatrixWorld(true);finish.locate();
  }
  mounted=null;
 }
 function queueDraw(){
  invalid=true;
  if(!inputFrame)inputFrame=requestAnimationFrame(()=>{inputFrame=0;draw()});
 }
 const lift=gardenRig(layers),sauna=saunaRig(layers);
 const wc=c.publicWC&&layers.activities.getObjectByName('Гостевой санузел');
 const bridgeView=()=>state.camera==='bridges'||state.camera==='annex-bridges';
 function lookAt(pose){
  eye.position.copy(world(pose.eye));
  const d=world(pose.target).sub(eye.position).normalize();
  pan=Math.atan2(d.x,-d.z);tilt=Math.asin(d.y);fov=pose.fov;framed=pose.aspect??1;
 }
 let parts=Array(24).fill(0),slot=0;
 function adjust(animate=true){
  cancelAnimationFrame(animation);
  const desired=[+!!state.kitchen,state.slide??0,+!!state.door,+!!state.pantry,+!!state.fridge,+!!state.drawer,+!!state.project,+!!state.tray,+!!state.chairs,+!!state.mirror,+!!state.tent];
  if(state.lift)slot=state.lift;
  desired.push(+!!state.lift,+!!state.shade,+!!state.partition,+!!state.overhead,+!!state.chest,+!!state.table,state.laundry??0,state.utility??0,+!!state.cassette,+!!state.saunaClosed);
  desired.push(+!!state.wc,+!!state.shower,+!!state.washroomOpen);
  const previous=parts,begin=performance.now();
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shield=previous[6]&&(desired[0]||desired[4])||(previous[0]||previous[4])&&desired[6];
  const bypass=previous[7]&&desired[1]!==-1||desired[7]&&previous[1]!==-1;
  const floor=[5,15,16];
  const exchanging=floor.some(i=>previous[i]>0&&!desired[i])&&floor.some(i=>desired[i]&&!previous[i]);
  const duration=animate&&!reduce&&desired.some((v,i)=>v!==previous[i])?
   (previous[19]!==desired[19]?920:previous[11]!==desired[11]?1050:exchanging?980:previous[16]!==desired[16]?755:previous[13]!==desired[13]?820:previous[12]!==desired[12]?650:previous[10]!==desired[10]?790:previous[8]!==desired[8]?1260:shield||bypass?755:440):0;
  const hatch=layers.services?.getObjectByName('Люк техниши');
  if(hatch)hatch.visible=state.area!=='service';
  if(glass)glass.visible=false;
  if(mirror)mirror.visible=state.camera==='bath'||state.camera!=='orbit'&&state.camera!=='living'&&!!state.door;
  // A closed wet room is completely lined. Avoid submitting an entire
  // second home (including its joinery) for a small bathroom reflection.
  const isolated=state.camera==='bath'&&!c.familyBath&&!state.door&&state.area!=='laundry';
  for(const [name,layer] of Object.entries(layers)){
   if(name==='bath'||name==='guest')continue;
   layer.visible=(!isolated||name==='bays'||name==='services')&&!(state.camera==='orbit'&&state.lower&&
    c.upper&&['loft','access','sleep'].includes(name));
  }
  for(const screen of layers.privacy?.children??[]){
   screen.visible=screen.userData.privacyKey!=='sleep'||!c.upper||!state.lower||state.camera!=='orbit';
  }

  function move(time){
   if(closed)return;
   const k=duration?clamp((time-begin)/duration,0,1):1;
   parts=previous.map((v,i)=>{
    let t=k;
    if(exchanging&&floor.includes(i))t=clamp(2*k-(desired[i]?1:0),0,1);
    if(shield&&[0,4,6].includes(i))t=clamp(2*k-(desired[i]?1:0),0,1);
    if(bypass&&(i===1||i===7))t=clamp(2*k-((i===7)===!!desired[7]?1:0),0,1);
    return v+(desired[i]-v)*t*t*(3-2*t);
   });
   // A screen and a cabinet door never deploy through one another.
   const [open,slide,door,service,fridge,,screen,tray]=parts;
   const raised=screen<.001;
   if(layers.chairs)setChairs(layers.chairs,parts[8]);
   if(tent)setTentOpen(mounted?.tent??tent,parts[10]);
   if(lift){
    lift(slot,parts[11]);
    if(bridgeView()&&(!animate||previous[11]!==desired[11])){
     lookAt(bridgePose(plan,state.camera==='annex-bridges',state.gardenSlot,parts[11]));
    }
   }
   if(layers.bath)setMirror(layers.bath,parts[9]);
   if(layers.cinema)setCinema(layers.cinema,screen);
   if(layers.living&&(time===begin||k===1||floor.some(i=>previous[i]!==desired[i]))){
    const showBed=state.night&&floor.every(i=>parts[i]<=1e-6);
    setSofa(layers,showBed===!!state.night?state:{...state,night:showBed},parts[5],parts[15]);
    if(layers.guest)layers.guest.visible=!!showBed&&!isolated;
    if(c.podium)setTable(layers.living,parts[16]);
   }
   if(glass)glass.visible=!away&&state.camera==='living'&&!state.table&&parts[16]<1e-5&&!state.chest&&!state.area;
   if(layers.bays){
    setUtilityDoors(layers.bays,'laundry',parts[17]);
    setUtilityDoors(layers.bays,'utility',parts[18]);
   }
   if(layers.kitchen){openKitchen(layers.kitchen,raised?open:0);openFridge(layers.kitchen,raised?fridge:0)}
   if(layers.wardrobe)openWardrobe(layers.wardrobe,slide,tray,parts[14]);
   if(layers.privacy){
    setPrivacy(layers.privacy,'sleep',parts[12]);
    setPrivacy(layers.privacy,'partition',parts[13]);
   }
   if(layers.pantry)openPantry(layers.pantry,service);
   if(layers.cassette)setHeatCassette(layers.cassette,parts[19]);
   sauna?.set(1-parts[20],state.camera==='orbit');
   if(wc)setPublicWC(wc,parts[23],state.camera==='orbit');
   for(const o of leaves){
    const {bathDoor,slideX}=o.userData;
    o.position.x=(bathDoor==='wc'?parts[21]:bathDoor==='shower'?parts[22]:door)*slideX;
   }
   light.fittings(open,slide,k===1);
   if(mounted&&(k===1||previous[10]!==desired[10]||previous[20]!==desired[20]))stage.r.shadowMap.needsUpdate=true;
   invalid=true;draw();
   if(k<1)animation=requestAnimationFrame(move);
  }
  move(begin);
 }
 function camera(mode,animate=false){
  if(!poses[mode])mode='orbit';
  cameraState(state,mode);
  if(!c.cinema)state.project=false;
  const inside=mode!=='orbit';
  if(inside)for(const {el} of labels)el.hidden=true;
  controls.enabled=!inside;
  if(tent)setTentCutaway(tent,!inside);
  else cutaway.visible=!inside;
  if(!inside&&mounted)disconnect();
  connect();
  const lower=c.upper&&!inside&&state.lower;
  for(const name of ['loft','access','sleep'])if(layers[name])layers[name].visible=!lower;
  if(inside){
   const close=state.inspect?poses[mode==='wardrobe'?'tray':'drawer']:null;
   const plant=mode==='use-garden'||mode==='annex-garden'?
    islandPose(plan,mode==='annex-garden',state.island,mode==='annex-garden'?layers.annex:layers.activities):null;
   lookAt(plant??close??poses[state.area]??poses[mode]);
  }
  light.set(mode,lower,state.area,(poses[state.area]??poses[mode])?.eye);
  adjust(animate);
 }
 let upperInset=0,lowerInset=0,measureTools=true;
 function draw(compile=false,siteChanged=false){
  if(mounting||closed||parked||away||warming&&!compile)return;
  const {clientWidth:w,clientHeight:h}=stage.c;
  if(!w||!h||!host.clientWidth)return;
  const inside=state.camera!=='orbit';
  if(!invalid&&!siteChanged&&lastW===w&&lastH===h)return;
  if(inputFrame){cancelAnimationFrame(inputFrame);inputFrame=0}
  if(!inside&&(measureTools||lastW!==w||lastH!==h)){
   const controls=host.parentNode,top=controls?.querySelector('.space-modes'),bottom=controls?.querySelector('.space-view-tools');
   upperInset=top?top.offsetTop+top.offsetHeight:0;
   lowerInset=bottom?h-bottom.offsetTop:0;
   measureTools=false;
  }
  invalid=false;lastW=w;lastH=h;
  scene.background=bg;
  Object.assign(orth,roomFrustum(w,h,radius,!!plan.annex,orth.zoom,upperInset,lowerInset));
  orth.updateProjectionMatrix();
  if(inside){
   eye.aspect=w/h;
   eye.fov=roomPerspective(fov,eye.aspect,framed);
   eye.updateProjectionMatrix();
   eye.rotation.set(tilt,-pan,0,'YXZ');
   if(!mounted)return;
   viewCamera.copy(eye,false);
   const rotation=modelYaw-room.rotation.y;
   viewCamera.position.applyAxisAngle(T.Object3D.DEFAULT_UP,rotation);
   viewCamera.position.x+=ox;viewCamera.position.z+=oz;
   viewCamera.position.y+=mounted.root.position.y;
   viewCamera.rotation.set(tilt,rotation-pan,0,'YXZ');
   return stage.roomView(viewCamera,compile);
  }
  const r=stage.r,shadow=r.shadowMap;
  scene.environment=stage.clearing?.reflection??null;
  scene.environmentIntensity=.22;
  const plot=stage.previewingSite&&stage.filled&&stage.clearing;
  if(fallbackPitch)fallbackPitch.visible=!plot;
  if(plot&&!compile){
   const elevation=surveyTent?.root.position.y??0;
   alignSurvey(survey,orth,modelYaw-room.rotation.y,ox,elevation,oz);
   surveyTarget.copy(controls.target).applyAxisAngle(T.Object3D.DEFAULT_UP,modelYaw-room.rotation.y);
   surveyTarget.x+=ox;surveyTarget.y+=elevation;surveyTarget.z+=oz;
   stage.surveyTarget=surveyTarget;
   try{showSiteBase(stage,()=>stage.roomView(survey,false))}
   finally{stage.surveyTarget=null}
   scene.background=null;
  }
  const autoClear=r.autoClear;
  const auto=shadow.autoUpdate,enabled=shadow.enabled,needs=shadow.needsUpdate;
  const exposure=r.toneMappingExposure,mapping=r.toneMapping;
  try{
   shadow.enabled=true;shadow.autoUpdate=true;
   r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.11;
   if(compile)return r.compileAsync(scene,orth);
   if(plot){r.autoClear=false;r.clearDepth()}
   else stage.viewport('room',orth);
   r.render(scene,orth);
  }finally{
   r.autoClear=autoClear;
   shadow.autoUpdate=auto;shadow.enabled=enabled;shadow.needsUpdate=needs;
   r.toneMapping=mapping;r.toneMappingExposure=exposure;
  }
  const shown=[];
  for(const {el,at,key} of labels){
   const q=at.clone().applyMatrix4(room.matrixWorld).project(orth),x=(1+q.x)*w/2,y=(1-q.y)*h/2;
   el.hidden=(key==='bath'&&c.upper&&!state.lower)||layers[key]?.visible===false||x<35||x>w-35||y<upperInset+17||y>h-lowerInset-17||
    shown.some(([a,b])=>Math.abs(a-x)<80&&Math.abs(b-y)<28);
   if(!el.hidden){el.style.left=x+'px';el.style.top=y+'px';shown.push([x,y])}
  }
 }
 let lastW,lastH;
 const language=document.documentElement.lang;
 // Keep exactly one live 3D assembly while looking at the same drawing.
 // A new plan or a language change retires it.
 const api={draw,camera,adjust,chest:layers.living?.userData.chest,doors:key=>utilityHandles(layers.bays,key).length>0,privacy:layers.privacy?.userData.privacy,overhead:poses.overhead,hasView:key=>!!poses[key],invalidate(){invalid=true},
 reset(){
  const {tent:open}=state;
  for(const key of Object.keys(state))delete state[key];
  state.tent=open;
  top();camera('orbit');
 },
 capture(){
  // An idle canvas has no preserved WebGL buffer. The adjacent SVG
  // drawings have no 3D view to capture, so the PDF uses its axonometry.
  if(closed||parked||away||warming||!host.clientWidth||!stage.c.clientWidth||!stage.c.clientHeight)return false;
  invalid=true;draw();return true;
 },
 measure(){
  measureTools=true;
  if(state.camera==='orbit'){invalid=true;draw()}
 },visible:()=>!away&&!parked&&!!host.clientWidth,
 matches(next,pose){return plan===next&&pose===state&&language===document.documentElement.lang},
 park(){
  if(parked)return;
  parked=true;drag=null;
  cancelAnimationFrame(animation);
  disconnect();
 },
  lend(){
   // Walking and the planning cameras never draw simultaneously. Move
   // the actual fitted objects so GPU buffers and interaction state survive.
   away=true;drag=null;cancelAnimationFrame(animation);disconnect(true);
   if(mirror)mirror.visible=false;
   if(glass)glass.visible=false;
   for(const layer of Object.values(layers))layer.visible=true;
   sauna?.set(+!state.saunaClosed);
   for(const screen of layers.privacy?.children??[])screen.visible=true;
   if(layers.guest)layers.guest.visible=!!state.night;
   return {assembly,finish};
  },
  reclaim(){
   if(!away||closed)return;
   root.position.set(0,0,0);root.rotation.set(0,0,0);room.add(root);
   root.updateMatrixWorld(true);finish.locate();
   away=false;connect();adjust(false);
  },
 resume(slot){
  slot.replaceWith(host);
  parked=false;invalid=true;measureTools=true;connect();adjust(false);
 },
 replant(next){
  if(plan.best!==next.best||plan.settings.planting==='tropical')return false;
  // Retire old materials only once replacements have acquired their
  // programs, otherwise the final leaf releases the shared WebGL shader.
  const retired=new Set();
  try{
   if(!replantGarden(root,next.settings.planting,finish.dress,m=>retired.add(m)))return false;
   plan=next;
   if(state.camera==='use-garden'||state.camera==='annex-garden')camera(state.camera);
   else{light.fittings(parts[0],parts[1],true);invalid=true;draw()}
  }finally{for(const m of retired)m.dispose()}
  return true;
 },
 dispose(){
  if(closed)return;
  closed=true;if(!parked)disconnect();cancelAnimationFrame(inputFrame);
  cancelAnimationFrame(animation);
  if(stage.spaceScene===api)delete stage.spaceScene;
  controls.dispose();
  const free=()=>{
   sauna?.dispose();
   for(const reflection of [glass,mirror])if(reflection){
    reflection.removeFromParent();reflection.dispose();reflection.geometry.dispose();
   }
   finish.dispose();assembly.dispose();light.dispose();
   scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
   stage.r.shadowMap.needsUpdate=true;
  };
  // Three polls the material properties until all shaders are linked.
  // Leave them alive if the user switches workspace during compilation.
  if(compilation)compilation.then(free,free);
  else free();
 }};
 stage.spaceScene=api;
 controls.addEventListener('change',()=>{
  state.direction=orth.position.clone().sub(controls.target).normalize();state.zoom=orth.zoom;
  queueDraw();
 });
 function look(dx,dy){
  pan+=dx;tilt=clamp(tilt+dy,-1.45,1.45);queueDraw();
 }
 host.onpointerdown=e=>{
  if(controls.enabled||e.target!==host)return;
  drag=[e.clientX,e.clientY];host.setPointerCapture(e.pointerId);
 };
 host.onpointermove=e=>{
  if(!drag)return;
  const scale=1.25/host.clientHeight;
  look((drag[0]-e.clientX)*scale,(e.clientY-drag[1])*scale);
  drag=[e.clientX,e.clientY];
 };
 host.onlostpointercapture=host.onpointercancel=host.onpointerup=()=>{drag=null};
 host.onwheel=e=>{
  if(controls.enabled)return;
  e.preventDefault();fov=clamp(fov+e.deltaY*.06,36,95);queueDraw();
 };
 host.onkeydown=e=>{
  const delta={ArrowLeft:-.2,ArrowRight:.2,ArrowUp:.13,ArrowDown:-.13}[e.key];
  if(!delta)return;
  e.preventDefault();
  const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
  if(!controls.enabled){look(horizontal?delta:0,horizontal?0:delta);return}
  const p=new T.Spherical().setFromVector3(orth.position.clone().sub(controls.target));
  if(horizontal)p.theta+=delta;
  else p.phi-=delta;
  orth.position.setFromSpherical(p).add(controls.target);controls.update();
 };
 camera(state.camera);
 if(prepare)api.ready=(async()=>{
  try{
   if(!await prepare()||closed)return;
   if(mounted)await stage.landscapeReady;
   if(closed||!stage.r.compileAsync)return;
   compilation=draw(true);
   await compilation;
  }catch(error){
   if(!closed)console.warn('Interior shader warm-up skipped',error);
  }finally{
   warming=false;compilation=null;
   if(!closed){invalid=true;draw()}
  }
 })();
 return api;
}
