import * as T from './three-runtime.js';
import {props} from './site-props.js';
import {fittedPart} from './space-sleep.js';
import {recessCabinet} from './space-recess.js';
import {utilityStudy as fitUtilities} from './space-utility-plan.js';
import {roomFixtures} from './space-utility-fixtures.js';

const oak=0xb28257,walnut=0x70472e,dark=0x3f3028,linen=0xd7c8b3;

// Keep fixed end panels in the unused parts of the opening. The void
// behind a blocked end is not counted as household storage.
function closeEnd(group,plan,bay,cap,slot){
 const [l,r,a,b]=bay.box,back=bay.name==='return';
 const f=back?[a,a+.022]:[b-.022,b];
 const panel=(u,v,lo,hi)=>{
  if(v-u<.002||hi-lo<.002)return;
  fittedPart(group,plan,'Добор по скату',[u,v,...f],lo,hi,walnut);
 };
 if(!slot){panel(l,r,.068,cap-.033);return}
 const [x,y]=slot.box;
 panel(l,x,.068,cap-.033);panel(y,r,.068,cap-.033);
 panel(x,y,.068,slot.low);panel(x,y,slot.top,cap-.033);
}

function storage(group,slot,{h,inside,rows,pitch}){
 const {x,z,w,d,face,low,access}=slot;
 const {part,build}=props(access==='hatch'?'Лотки за люком':'Торцевой шкаф');
 const board=(...a)=>part('stem',...a);
 board(dark,0,h/2,-d+.007,inside,h,.014);
 for(const side of [-1,1])board(oak,side*(w/2-.0085),h/2,-d/2,.017,h,d);
 for(let i=0;i<=rows;i++)board(oak,0,.0085+i*pitch,-d/2+.007,inside,.017,d-.014);
 for(let i=0;i<rows;i++){
  const y=.017+pitch*i;
  if(i===rows-1&&rows>=2&&access==='aisle'){
   for(let j=0;j<3;j++){
    part('upholstery',[linen,0x697057,0x9b775e][j],0,y+.031+.061*j,-d*.5,inside*.76,.062,d*.72);
   }
   continue;
  }
  // Removable, open-topped boxes with a recessed finger pull. The hatch
  // is 444 mm wide; the smaller trays clear its frame and the boiler doors.
  const length=d-.032,breadth=inside-.016,H=Math.min(pitch-.07,.186);
  board(dark,0,y+.006,-d/2+.009,breadth,.012,length);
  for(const side of [-1,1])board(walnut,side*(breadth/2-.006),y+H/2,-d/2+.009,.012,H,length);
  board(walnut,0,y+H/2,-length-.002,breadth,H,.012);
  for(let j=0;j<5;j++)board(j%2?0xa36c44:0x9c6037,0,y+(j+.5)*H/5,-.012,breadth,H/5-.002,.012);
  part('stock',dark,0,y+H*.79,-.004,Math.min(.122,breadth*.48),.019,.005);
 }
 const unit=build();
 unit.position.set(x,low,z);unit.rotation.y=face===1?0:Math.PI;
 group.add(unit);
}

function water(group,plan,bay,slot,top){
 fittedPart(group,plan,'Габарит запаса воды',bay.box,.06,top,0x69868a,'METAL');
 if(!slot)return;
 const {part,build}=props('Доступ к баку');
 const x=slot.x,z=slot.z-.081;
 const neck=Math.max(top,.377);
 if(top<neck)part('barrel',0x799499,x,(top+neck)/2,z,.06,neck-top,.06,0,0,0,'metal');
 part('barrel',0x403f3c,x,neck+.012,z,.072,.024,.072,0,0,0,'metal');
 part('stem',0xaa895b,x,neck+.027,z,.091,.006,.02,0,0,0,'metal');
 group.add(build());
}

export function perimeterParts(plan){
 const group=new T.Group();
 group.name='Встроенные ниши';
 group.userData=utilityStudy(plan,group);
 group.updateMatrixWorld(true);
 return group;
}

export function utilityStudy(plan,group=null){
 if(!group)return fitUtilities(plan);
 return fitUtilities(plan,{
  room:q=>roomFixtures(group,plan,q),
  recess:q=>recessCabinet(group,plan,q),
  shelf(bay,cap){
   fittedPart(group,plan,'Теневой цоколь',bay.box,.012,.058,dark);
   fittedPart(group,plan,'Полка по контуру',bay.box,cap-.033,cap,oak);
  },
  water:(bay,slot,top)=>water(group,plan,bay,slot,top),
  end:(bay,cap,slot)=>closeEnd(group,plan,bay,cap,slot),
  storage:(slot,shelving)=>storage(group,slot,shelving)
 });
}
