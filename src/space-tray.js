import {props} from './site-props.js';
import {sofaBox} from './space-modules.js';

const iron=0x253835,oak=0x995834;
const half=.217,depth=.104;
// The flask rests on a fixed strip, outside all lid sweeps.
export function trayRest(plan,study){
 const {sofa,podium}=plan.best;
 for(const sign of [-podium.light,podium.light]){
  for(const bay of study.bays){
   const {profile,opening}=bay;
   const near=(opening?.rear??.557)+.02;
   const x=sign>0?Math.max(.43,bay.l+.014)+half:Math.min(-.43,bay.r-.014)-half;
   const left=x-half,right=x+half;
   if(left<bay.l+.008||right>bay.r-.008)continue;
   const y=study.cap,z=-near-depth;
   const edge=u=>{
    const i=profile.findIndex(p=>p[0]>=u);
    if(i<=0)return 0;
    const [a,A]=profile[i-1],[b,B]=profile[i];
    return A+(B-A)*(u-a)/(b-a);
   };
   const end=Math.min(edge(left),edge(right),...profile.filter(([u])=>left<u&&u<right).map(p=>p[1]));
   if(near+2*depth>end-.013)continue;
   const guard=sofaBox(sofa,left,right,-.32,near+2*depth);
   if(plan.shell.ceiling(guard)<.79)continue;
   return [x,y,z];
  }
 }
}

export function flaskTray(place){
 const stand=props('Поднос с ручками'),pot=props('Термос и два стакана'),s=stand.part,p=pot.part;
 // The two rims and open ends form a removable handled tray.
 s('stock',0x5b3928,0,.009,0,.432,.012,.204);
 for(const side of [-1,1]){
  s('stem',oak,0,.02,side*.098,.418,.022,.006);
  s('stem',oak,side*.212,.022,0,.008,.018,.2);
  for(const z of [-1,1])s('stock',oak,side*.212,.034,z*.068,.008,.012,.061);
  s('stock',oak,side*.212,.046,0,.008,.012,.19);
  s('stem',iron,side*.162,.0015,0,.029,.003,.17);
 }
 p('flask',0x375050,-.052,.1375,0,.048,.245,.048);
 p('stopper',0xd1cdc2,-.052,.277,0,.035,.034,.035,0,0,0,'metal');
 for(const y of [.031,.213])p('rivet',iron,-.052,y,0,.049,.008,.049);
 for(const [x,z,r,h,color] of [[.069,-.032,.04,.084,0xeddfc8],[.151,.025,.042,.09,0xca673e]]){
  p('tumbler',color,x,.015+h/2,z,r,h,r);
  p('rivet',0x5c3320,x,.015+.871*h,z,r*.909,.001,r*.909);
 }
 p('barrel',0xc18a51,-.153,.056,-.024,.034,.082,.034);
 p('rivet',iron,-.153,.096,-.024,.0344,.004,.0344,0,0,0,'metal');
 const root=stand.build(),ware=pot.build();
 for(const mesh of [...ware.children,...root.children]){
  mesh.userData.skipDensity=true;
  if(mesh.parent===ware){mesh.userData.polished=true;mesh.material.roughness=.32}
 }
 root.add(ware);
 root.position.fromArray(place);
 return root;
}
