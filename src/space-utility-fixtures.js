import {props} from './site-props.js';
import {capsule,paper,ash,reed,ink,enamel,light,facePlate} from './space-capsule.js';
import {mid} from './space-zones.js';
import {casework} from './space-utility-cases.js';
import {utilityDoors,channel} from './space-utility-doors.js';
export {setUtilityDoors,utilityHandles} from './space-utility-doors.js';

const brass=0xb08a5e,black=0x202826;
const cloth=[0xc3ac91,0x697975,0xd4cab8,0x975e43,0x49565a,0xe8dfce];
const pi=Math.PI;

// Each module opens towards the +Z aisle. The scribed casework behind
// the usable shelf boxes is fitted to the dome separately.
function basket(part,w,d,h,shade){
 const length=d-.032,breadth=w-.022,H=Math.min(.25,h-.052);
 part('stem',ink,0,.009,-d/2,breadth,.018,length);
 for(const side of [-1,1]){
  part('stock',shade,side*(breadth/2-.009),H/2,-d/2,.016,H,length);
  for(let i=0;i<6;i++)part('stock',i%2?shade:reed,0,(i+.5)*H/6,-d/2+side*(length-.013)/2,
   breadth-.032,H/6-.004,.013);
  part('stock',ink,0,H*.77,-d/2+side*(length+.002)/2,Math.min(.11,breadth*.44),.023,.004);
 }
 for(let i=0;i<2;i++)part('upholstery',cloth[2+i],0,H-.070+i*.056,-d/2,breadth-.049,.056,length-.038);
}

function clothes(part,w,d,top,compact){
 const y=top-.081,z=-d/2;
 part('barrel',brass,0,y,z,.012,w,.012,0,0,pi/2,'metal');
 for(const side of [-1,1])part('stock',black,side*(w/2-.008),y,z,.016,.06,.044,0,0,0,'metal');
 const n=compact?1:Math.max(2,Math.floor(w/.095)),pitch=Math.min(.112,w/n);
 for(let i=0;i<n;i++){
  const x=pitch*(i+.5-n/2),c=cloth[i%cloth.length],H=.68+.045*(i*3%5),y0=y-.116;
  part('stock',brass,x,y-.038,z,.006,.094,.007,0,0,0,'metal');
  for(const s of [-1,1]){
   part('stock',reed,x,y0+.018,z+s*.082,.017,.016,.179,s*.38);
   part('upholstery',c,x,y0-H*.31,z+s*.151,pitch*.68,H*.68,.062,s*-.045);
  }
  part('upholstery',c,x,y0-H/2,z,pitch*.83,H,.301);
  part('upholstery',c,x,y0-.017,z,pitch*.82,.113,.355);
  part('stock',paper,x+.003,y0-.049,z+.179,.015,.033,.004);
 }
}

function fill(kit,row,index,wood,compact){
 const {box,lo,hi,kind}=row,[l,r,a,b]=box,w=r-l,d=b-a-channel,h=hi-lo;
 const {part}=kit;
 kit.at((l+r)/2,lo,b-channel,0,()=>{
  const inner=w-.032;
  for(const s of [-1,1])part('stem',wood,s*(w/2-.008),h/2,(channel-d)/2,.016,h,d+channel);
  for(const y of [.009,h-.009])part('stem',wood,0,y,-d/2,inner,.018,d);
  part('stock',brass,0,h-.024,-d+.012,inner,.018,.012,0,0,0,'metal');
  if(kind==='rail'||kind==='supplies')
   part('stem',light,0,h-.021,-.037,inner-.024,.006,.012,0,0,0,'glow');
  kit.at(0,.018,0,0,()=>{
   if(kind==='rail'){clothes(part,inner,d,h-.036,compact);return}
   if(kind==='basket'){basket(part,inner,d,h-.036,wood);return}
   if(kind==='supplies'){
    const n=Math.min(compact?2:Infinity,Math.floor(inner/.105));
    for(let i=0;i<n;i++){
     const x=inner*((i+.5)/n-.5),H=.174+(i%3)*.016;
     part('barrel',[paper,enamel,reed][i%3],x,H/2,-d*.47,.041,H,.041);
     part('barrel',brass,x,H+.008,-d*.47,.027,.016,.027,0,0,0,'metal');
     part('barrel',ink,x,H*.47,-d*.47,.042,.037,.042);
    }
    return;
   }
   const W=Math.min(inner-.035,.385),D=Math.min(d-.035,.335);
   for(let j=0;j<(compact?1:3);j++){
    const y=.035+j*.069;
    part('upholstery',cloth[(index+j)%cloth.length],0,y,-d/2,W,.07,D);
    part('stem',paper,W*.27,y,-(d-D)/2,.019,.053,.003);
   }
  });
 });
}

function washer(kit,{box,w,d},wood){
 const {part}=kit,[x]=mid(box);
 kit.at(x,0,box[3],0,()=>{
  const width=w-.02,r=Math.min(.213,width*.375),depth=d-.056;
  const disc=(color,x,y,z,r,h,finish='metal')=>part('barrel',color,x,y,z,r,h,r,pi/2,0,0,finish);
  // The inlet and the return are both inside the reserved 60 mm chase.
  for(const s of [-1,1]){
   const u=s*width*.282;
   part('barrel',s===1?enamel:brass,u,.391,-d-.03,.013,.73,.013,0,0,0,'metal');
   disc(brass,u,.747,-d-.015,.019,.046);
   for(const v of [-.089,-d+.034])part('barrel',ink,s*(width/2-.034),.025,v,.024,.05,.024);
  }
  part('stock',paper,0,.445,-.056-depth/2,width,.796,depth);
  part('stock',ink,0,.118,-.055,width-.026,.011,.005);
  part('stock',ink,0,.764,-.054,width-.015,.101,.012);
  part('stock',enamel,-width*.30,.762,-.042,width*.315,.074,.014);
  part('stock',paper,-width*.30,.778,-.032,width*.238,.007,.004);
  disc(brass,0,.765,-.035,.037,.028);disc(black,0,.765,-.017,.026,.008);
  for(let i=0;i<5;i++)part('stem',i===1?light:paper,width*.163+i*.027,.77,-.045,.014,.006,.004,0,0,0,i===1?'glow':'matte');
  disc(ink,0,.435,-.044,r,.026);disc(0xa6a7a5,0,.435,-.030,r-.012,.016);
  disc(black,0,.435,-.021,r-.026,.012);
  disc(0x456166,0,.435,-.014,r-.045,.010);
  disc(0x24393e,0,.425,-.008,r-.061,.004);
  part('stock',brass,r-.024,.435,-.013,.019,.091,.022,0,0,0,'metal');
  part('stock',wood,0,.876,-d/2,w,.036,d);
 });
}

// A service envelope viewed through the existing 444 mm kitchen hatch.
// The removable cartridges face the opening; no litres are attributed
// to the enclosure or to the pipe run behind it.
function cartridges(kit,{x,z,w,d,low,top},wood){
 const {part}=kit,h=top-low;
 kit.at(x,low,z,0,()=>{
  // The return stands on the floor, captive between side webs. The
  // cartridge opening and the entire shutter travel stay unobstructed.
  part('stem',ink,0,-low+.029,-d/2-.012,w,.058,d-.024);
  for(const s of [-1,1])part('stem',wood,s*(w/2-.009),(-low+.058)/2,-d/2,.018,low-.058,d);
  for(const y of [-low+.067,-.009,h+.009])part('stem',wood,0,y,-d/2,w,.018,d);
  for(const s of [-1,1]){
   part('barrel',brass,s*.154,-.118,-d+.064,.011,.26,.011,0,0,0,'metal');
   part('barrel',ink,s*.154,-.083,-d+.064,.016,.027,.016);
  }
  part('stem',wood,0,(h-low+.058)/2,-d+.006,w,top-.058,.012);
  part('stem',ink,0,h/2,-d+.017,w-.032,h,.01);
  for(const s of [-1,1]){
   part('stem',enamel,s*(w/2-.008),h/2,-d/2,.016,h,d);
   part('barrel',brass,s*.154,.253,-d+.064,.011,.30,.011,0,0,0,'metal');
   part('barrel',s===1?enamel:reed,s*.154,.344,-d+.064,.024,.021,.024);
  }
  part('barrel',brass,0,.316,-d+.064,.013,.323,.013,0,0,pi/2,'metal');
  for(let i=-1;i<=1;i++){
   const u=i*.104;
   part('barrel',i?paper:enamel,u,.174,-.086,.041,.226,.041);
   part('barrel',black,u,.289,-.086,.047,.034,.047);
   part('barrel',brass,u,.316,-(d+.022)/2,.011,d-.15,.011,pi/2,0,0,'metal');
   part('barrel',brass,u,.305,-.086,.013,.031,.013,0,0,0,'metal');
   part('stem',ink,u,.214,-.045,.031,.027,.003);
  }
  part('stem',light,0,h-.006,-.03,w-.036,.008,.01,0,0,0,'glow');
 });
}

function shoeStand(kit,room,wood,compact){
 const {side,shoes:[l,r,a,b],shoeBays:n}=room;
 const {part}=kit,w=b-a,d=r-l-channel;
 kit.at((side===1?r:l)-side*channel,0,(a+b)/2,side*pi/2,()=>{
  part('stem',ink,0,.022,-d/2-.014,w,.044,d-.028);
  part('stem',wood,0,.448,-d+.008,w-.036,.81,.016);
  for(const s of [-1,1])part('stock',wood,s*(w/2-.009),.448,(channel-d)/2,.018,.81,d+channel);
  for(let i=0;i<=3;i++)part('stem',wood,0,.058+.259*i,-d/2,w-.036,.022,d);
  const pitch=(w-.018)/n;
  for(let i=0;i<3;i++)for(let j=0;j<n;j++){
   const y=.069+i*.259,center=pitch*(j-(n-1)/2);
   if(j)part('stem',wood,center-pitch/2,y+.1185,-d/2+.008,.018,.237,d-.016);
   if(compact&&(j!==0||i===2))continue;
   if(j!==0&&i!==1){
    kit.at(center,y,-.002,0,()=>basket(part,pitch-.018,d-.02,.236,wood));
    continue;
   }
   const count=!compact&&pitch>.635?4:2;
   for(let f=0;f<count;f++){
    const x=center+(f-(count-1)/2)*.145,c=cloth[i+2+j%2];
    part('upholstery',ink,x,y+.015,-d/2,.123,.03,.277);
    part('upholstery',c,x,y+.048,-d/2,.116,.061,.266);
    part('upholstery',c,x,y+.085,-d/2-.066,.116,.085,.134);
    part('upholstery',black,x,y+.126,-d/2-.069,.085,.01,.095);
    for(let k=0;k<3;k++)part('stem',paper,x,y+.078,-d/2+.011+.018*k,.094,.005,.006);
   }
  }
 });
}

// Wrap the projection of the through-wall bath shelves. The oak flutes
// and small dressing mirror sit entirely outside the deepest shelf back.
// The remaining front section is a coat rail behind a bypass panel.
function coatWall(kit,room,niche,wood){
 const {part}=kit,{side,shoes:[l,r,a,b]}=room;
 if(!niche||niche.start<a+.02||niche.end>b-.02)return;
 const front=side===1?r:l,offset=side*(front-niche.face)-niche.rows[0].depth;
 if(offset<.042)return;
 const width=niche.w+.034,d=r-l,z=niche.z;
 kit.at(front,0,z,side*pi/2,()=>{
  const end=(a,b)=>side*(z-(a+b)/2);
  part('stem',wood,end(a,b),1.935,-d/2,b-a,.018,d);
  for(const t of [a+.009,niche.start-.009,niche.end+.009,b-.009])
   part('stem',wood,side*(z-t),1.39,-d/2,.018,1.072,d);
  part('stem',ink,0,1.39,-.035,width,.999,.01);
  const count=Math.floor(width/.026),pitch=width/count;
  for(let k=0;k<count;k++)part('stock',wood,(k-(count-1)/2)*pitch,1.39,-.023,pitch-.004,1.063,.014);
  const from=niche.end+.018,to=b-.018,w=to-from;
  for(const [lo,hi] of [[a+.018,niche.start-.018],[from,to]])if(hi>lo)
   part('stem',wood,end(lo,hi),1.39,-d+.005,hi-lo,1.072,.01);
  if(w>.26){
   const u=end(from,to),Z=-d*.56;
   part('barrel',brass,u,1.793,Z,.013,w,.013,0,0,pi/2,'metal');
   part('stem',light,u,1.923,-.04,w-.025,.006,.014,0,0,0,'glow');
   for(let k=-1;k<=1;k++){
    const x=u+w*k*.268;
    part('barrel',ink,x,1.756,Z,.007,.102,.007,0,0,0,'metal');
    part('stock',brass,x,1.711,Z+.017,.01,.01,.044,0,0,0,'metal');
    part('stock',brass,x,1.723,Z+.034,.011,.029,.01,0,0,0,'metal');
   }
   const W=Math.min(.308,w-.022);
   for(const s of [-1,1])
    part('stock',reed,u+s*W*.127,1.563,Z+.018,.025,.296,.009,0,0,s*.27);
   part('upholstery',cloth[0],u,1.238,Z+.021,W,.411,.113);
   part('stock',cloth[3],u,1.384,Z+.082,W-.044,.063,.01);
   part('stock',paper,u,1.235,Z+.082,W*.51,.117,.009);
  }
 });
 return unit=>{
  for(const [name,color,depth,w,h,thickness] of [
   ['Кант зеркала',brass,.012,.343,.76,.006],['Зеркало гардеробной',0xc7d7d5,.007,.319,.736,.004]
  ]){
   const m=facePlate(unit,name,color,front-side*depth,1.407,z,w,h,.16,thickness);
   m.rotation.y=side*pi/2;m.userData.finish='METAL';
   m.material.metalness=.94;m.material.roughness=.14;
  }
 };
}

export function roomFixtures(root,plan,room){
 const modern=capsule(plan),wood=modern?ash:0xad7951;
 const compact=plan.settings?.storageMode==='compact';
 const kit=props(room.name==='utility'?'Постирочная по скату':'Гардеробная по скату');
 if(room.machine)washer(kit,room.machine,wood);
 if(room.filters)cartridges(kit,room.filters,wood);
 room.rows.forEach((row,i)=>fill(kit,row,i,wood,compact));
 if(room.shoes)shoeStand(kit,room,wood,compact);
 const niche=plan.best.services?.niches?.find(q=>q.name===room.name);
 const mirror=room.coatWall&&coatWall(kit,room,niche,wood);
 const finish=casework(plan,room,kit,wood),unit=kit.build();
 for(const mesh of unit.children){
  mesh.userData.finish=mesh.geometry.name==='Sculta · upholstery'?'FABRIC':
   mesh.material.metalness>.4?'METAL':modern?'LAMINATE':'WOOD';
 }
 finish(unit);
 if(mirror)mirror(unit);
 utilityDoors(unit,room,mirror?niche:null,wood);
 unit.userData.view=room.view;unit.userData.access=room.access;
 root.add(unit);
}
