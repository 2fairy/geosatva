import {Group} from './three-runtime.js';
import {props} from './site-props.js';
import {heatCassettePlan} from './space-underfloor.js';

// A visual placeholder for the removable distribution assembly. No
// appliance, heat source, pipe sizing or through-floor connections.
const motions=new WeakMap();
const iron=0x474846,shadow=0x242729,nickel=0xb7b5ac,bronze=0xb59468;
const warm=0xc86b48,cool=0x6399a2;
function kit(name){
 const {part,build}=props(name);
 const panel=(...args)=>part('stem',...args,0,0,0,'metal');
 const pad=(...args)=>part('stock',...args,0,0,0,'metal');
 const rod=(c,x,y,z,r,h)=>part('rivet',c,x,y,z,r,h,r,0,0,Math.PI/2,'metal');
 const button=(c,x,y,z,r,h)=>part('rivet',c,x,y,z,r,h,r,Math.PI/2,0,0,'metal');
 return {panel,pad,rod,button,build(){
  const group=build();
  for(const mesh of group.children)mesh.userData.finish='METAL';
  return group;
 }};
}

function housing(){
 const {panel,rod,build}=kit('Корпус и направляющие');
 panel(shadow,0,0,-.116,.392,.212,.012);
 for(const s of [-1,1]){
  panel(iron,0,s*.113,0,.424,.014,.244);
  panel(iron,s*.204,0,0,.016,.212,.244);
  panel(nickel,s*.204,0,.123,.016,.212,.002);
  panel(shadow,s*.191,0,.003,.01,.176,.222);
  for(const y of [-.062,.062])panel(nickel,s*.182,y,.002,.008,.013,.21);
  panel(iron,s*.205,-.094,.13,.012,.02,.016);
  rod(nickel,s*.196,-.094,.134,.005,.018);
 }
 return build();
}

function cover(){
 const {pad,panel,button,build}=kit('Люк кассеты');
 // Local pivot along the bottom edge. The pull stays above the shelf
 // even with the cover at 90 degrees and the tray fully extended.
 pad(0x655f57,0,.098,0,.38,.196,.012);
 panel(shadow,0,.106,.0065,.327,.055,.001);
 for(const s of [-1,1]){
  panel(nickel,.073*s,.104,.012,.011,.014,.012);
  for(const y of [.022,.175])button(nickel,s*.168,y,.007,.004,.002);
 }
 pad(bronze,0,.104,.019,.157,.012,.006);
 for(let i=0;i<2;i++)panel(i?warm:cool,-.138+i*.023,.106,.0075,.014,.004,.001);
 const group=build();
 group.position.set(0,-.094,.134);
 return group;
}

function insert(){
 const {pad,panel,button,rod,build}=kit('Съёмная кассета');
 panel(iron,0,0,-.037,.338,.157,.012);
 for(const s of [-1,1]){
  panel(iron,s*.173,0,.002,.008,.163,.196);
  for(const y of [-.062,.062])panel(nickel,s*.162,y,.034,.014,.013,.13);
  panel(shadow,0,s*.079,.023,.338,.004,.108);
  const y=s*.039,colour=s>0?warm:cool;
  for(const x of [-.134,.134])panel(nickel,x,y,-.015,.02,.041,.032);
  rod(bronze,0,y,.007,.014,.309);
  for(const side of [-1,1])rod(nickel,side*.158,y,.007,.017,.007);
  // Two colour-coded rows of inspection caps, with shallow indicator
  // marks. Everything travels with the drawer, including its side grips.
  for(const x of [-.111,-.037,.037,.111]){
   button(bronze,x,y,.025,.013,.025);
   button(nickel,x,y,.042,.022,.012);
   button(colour,x,y,.05,.019,.004);
   button(shadow,x,y,.058,.015,.012);
   panel(0xe4dbcd,x,y+s*.006,.065,.002,.011,.002);
  }
  for(const h of [-.028,.028])panel(nickel,s*.169,h,.104,.009,.009,.018);
  pad(nickel,s*.169,0,.115,.011,.065,.008);
 }
 return build();
}

export function heatCassette(plan){
 const site=heatCassettePlan(plan),root=new Group();
 root.name='Кассета распределения тепла';
 root.userData.cassette=site;
 if(!site)return root;
 root.position.set(...site.origin);
 root.rotation.y=site.yaw;
 const hatch=cover(),tray=insert();
 root.add(housing(),hatch,tray);
 motions.set(root,{hatch,tray});
 setHeatCassette(root,0);
 return root;
}

export function setHeatCassette(group,t=0){
 const motion=motions.get(group);
 if(!motion)return;
 const amount=Number.isFinite(t)?Math.max(0,Math.min(1,t)):0;
 // On closing, return the tray to its stops before raising the cover.
 motion.hatch.rotation.x=Math.min(1,amount*2)*Math.PI/2;
 motion.tray.position.z=Math.max(0,amount*2-1)*.202;
 group.userData.open=amount;
}
