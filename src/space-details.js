import {serviceModel} from './underfloor-model.js';
import {programmeModel} from './space-program-model.js';
import {perimeterParts} from './space-utility.js';
import * as T from 'three';
import {spaceAnnex} from './space-annex-model.js';
import {props} from './site-props.js';
import {spaceBath} from './space-bath.js';
import {spaceKitchen} from './space-kitchen.js';
import {spacePrivacy} from './space-privacy.js';
import {roomScreens} from './room-screens.js';
import {wallStorage} from './space-wall.js';
import {spaceCinema} from './space-cinema.js';
import {serviceParts} from './space-service.js';
import {spaceStack} from './space-stack.js';
import {spaceChairs} from './space-chairs.js';
import {spaceTea} from './space-tea.js';
import {heatCassette} from './space-heat-cassette.js';
import {spaceHeating} from './space-heating.js';
import {spacePantry} from './space-pantry.js';
import {spaceLiving} from './space-living.js';
import {sleepingParts,lowerSleeper,loftParts,stairParts,fittedPart,extraBed} from './space-sleep.js';
import {mid,mirror} from './space-zones.js';
import {pointInside} from './space-contours.js';

function entranceStorage(plan){
 const c=plan.best,side=c.hallSide;
 const {part,build}=props('Хранение у входа');
 const [x,z]=mid(c.dressing);
 part('upholstery',0x584b3e,x,.008,z,.735,.016,.735);
 for(let i=0;i<38;i++)part('stem',0x927c65,x,.017,z+(i-18.5)*.018,.697,.002,.006);
 if(!c.storage.length||c.wardrobe)return build();
 const [start,,a,b]=mirror(side,c.storageBox);
 // Face panels stop before the first corner that would pierce the lining.
 for(let i=0;i<2;i++){
  const m=a+(i+.5)*(b-a)/2,d=(b-a)/2-.007;
  if(![m-d/2,m+d/2].every(v=>pointInside(c.storage,(start+.036)*side,v)))continue;
  const panel=(type,color,u,y,v,w,h,l)=>part(type,color,side*(start+u),y,m+v,w,h,l);
  panel('stock',i?0x744933:0x7d5032,.013,.454,0,.022,.738,d);
  for(let j=0;j<10;j++)panel('stem',j%3?0x95623c:0x906142,.002,.454,(j-4.5)*(d-.028)/10,.004,.707,.015);
  panel('stock',0x48322a,.006,.804,0,.012,.017,d-.032);
  if(i===1&&pointInside(c.storage,(start+.28)*side,m+.1)&&pointInside(c.storage,(start+.28)*side,m-.1)){
   panel('barrel',0xc9925e,.161,.916,0,.106,.031,.106);
   panel('barrel',0x845431,.161,.934,0,.095,.006,.095);
   panel('stock',0x3f3c3b,.161,.941,0,.045,.009,.071);
   for(const v of [.036,.05])panel('stock',0xaf9567,.16,.941,v,.012,.006,.048);
  }
 }
 const group=build();
 const cut=(inset,lo,hi,color,name)=>fittedPart(group,plan,name,mirror(side,[start+inset,mirror(side,c.storageBox)[1],a,b]),lo,hi,color);
 cut(.052,0,.078,0x423228,'Цоколь');
 cut(.024,.078,.865,0x563828,'Встроенный комод');
 cut(.001,.865,.9,0xc79969,'Полка по фасаду');
 return group;
}

import {finishHardware} from './space-hardware.js';

export function detailAssembly(plan){
 const c=plan.best,root=new T.Group();
 root.name='Интерьер · '+plan.seed;
 const hull=plan.shell.floor.concat(plan.annex?plan.annex.shell.floor.map(plan.annexTransform.toMain):[]);
 const span=k=>Math.max(8,2*Math.max(...hull.map(p=>Math.abs(p[k])))+.7);
 root.userData.fieldSize=[span(0),4.4,span(1)];
 const layers=c.activity?{}:{entry:entranceStorage(plan),bath:spaceBath(plan),kitchen:spaceKitchen(plan),
  living:spaceLiving(plan),sleep:sleepingParts(plan)};
 if(c.secondary)layers.downstairs=lowerSleeper(plan);
 const screens=roomScreens(plan);
 if(screens.sleep||screens.partition)layers.privacy=spacePrivacy(plan,screens);
 if(c.items?.length)layers.activities=programmeModel(plan);
 if(c.wardrobe)layers.wardrobe=wallStorage(plan);
 if(c.cinema)layers.cinema=spaceCinema(plan);
 if(c.flue)layers.stack=spaceStack(plan);
 if(c.services?.mirror||c.services?.panel)layers.services=serviceParts(plan);
 if(c.tea)layers.tea=spaceTea(plan);
 if(c.chairs?.length)layers.chairs=spaceChairs(plan,c.chairs);
 if(c.stove||c.boiler)layers.heating=spaceHeating(plan);
 if(!c.activity&&plan.settings?.boiler?.startsWith('shared-')){
  const cabinet=heatCassette(plan);
  if(cabinet.userData.cassette)layers.cassette=cabinet;
 }
 if(plan.underfloor?.reservoir)layers.underfloor=serviceModel(plan.underfloor);
 if(c.tech)layers.pantry=spacePantry(plan);
 if(c.bays?.length)layers.bays=perimeterParts(plan);
 if(c.sofaBed){
  layers.guest=extraBed(c.sofaBed,0,plan.seed,true);
  if(c.podium){
   layers.guest.position.y+=c.podium.top-.27;
   layers.guest.name='Постель на подиум';
  }
  layers.guest.visible=false;
  layers.guest.traverse(o=>{o.userData.skipDensity=true});
 }
 if(c.upper){
  layers.loft=loftParts(plan);layers.access=stairParts(plan);
 }
 if(plan.annex){
  const {offset:[x,z],delta}=plan.annexTransform;
  layers.annex=plan.annex.best?.activity?programmeModel(plan.annex):spaceAnnex(plan.annex);
  layers.annex.position.set(x,0,z);layers.annex.rotation.y=delta;
 }
 for(const group of Object.values(layers))root.add(group);
 finishHardware(root,plan.settings?.fittings);
 root.updateMatrixWorld(true);
 return {root,layers,dispose(){
  root.removeFromParent();
  const resources=new Set();
  root.traverse(o=>{
   if(o.isInstancedMesh||o.isLight)resources.add(o);
   if(o.geometry)resources.add(o.geometry);
   if(o.material)resources.add(o.material);
  });
  for(const item of resources)item.dispose();
 }};
}
