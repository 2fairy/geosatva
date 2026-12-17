import {props} from './site-props.js';
import {mid} from './space-zones.js';
import {ash,reed,ink,vermillion,paper,enamel} from './space-capsule.js';

const blue=0x517780,ochre=0xd49747,plum=0x934e4e,felt=0x72907e,cream=0xf5ebd7;
const colours=[blue,vermillion,felt,ochre,plum,enamel];

// In the bed frame's own axes. Both reading lights and the small display
// shelf turn with the headboard when two singles face foot to foot.
export function kidsHeadboard(q,part){
 const w=q.box[1]-q.box[0],tone=colours[q.accent],span=w/2-.039;
 const rise=.234,angle=Math.atan2(rise,span);
 for(const sign of [-1,1]){
  part('stock',ash,sign*span/2,.963+rise/2,.048,Math.hypot(rise,span),.038,.052,0,0,-sign*angle);
  part('stock',tone,sign*(w/2-.038),.69,.048,.045,.541,.052);
  for(let i=0;i<2;i++)part('stem',tone,sign*(w/2-.028),.115,.55+i*.998,.006,.059,.239);
 }
 part('stock',ash,0,.974,.105,w-.034,.021,.194);
 // A soft animal and two small blocks belong to the ledge, not the aisle.
 const toy=q.accent%2?0xa3694d:0xc2a381;
 part('upholstery',toy,0,1.029,.13,.109,.095,.086);
 part('upholstery',toy,0,1.104,.134,.139,.108,.102);
 for(const sign of [-1,1]){
  part('upholstery',toy,sign*.057,1.158,.128,.045,.047,.045);
  part('stem',ink,sign*.029,1.109,.185,.009,.011,.003);
  part('upholstery',cream,sign*.039,1.006,.17,.041,.039,.037);
  part('stock',sign>0?ochre:tone,sign*.185,1.018,.135,.066,.066,.066,0,sign*.16);
 }
 part('upholstery',cream,0,1.082,.182,.062,.038,.024);
 part('stem',ink,0,1.088,.195,.015,.008,.003);
}

// Local -Z is the window side. Books stay low, on the outside corners of
// the worktop. Each seated position gets its own chair and sketchbook.
export function kidsDesk(q){
 const {part,at,build}=props('Стол для занятий');
 const [l,r,a]=q.box,w=r-l,top=.712;
 const tone=colours[q.accent];
 part('stock',ash,0,top-.021,.338,w-.012,.042,.65);
 part('stem',reed,0,top+.018,.031,w-.04,.036,.018);
 for(const side of [-1,1]){
  const u=side*(w/2-.125);
  part('stock',reed,u,.345,.317,.196,.65,.521);
  for(let i=0;i<3;i++){
   const y=.137+i*.204;
   part('stock',ash,u,y,.585,.19,.198,.023);
   part('stem',ink,u,y+.069,.598,.068,.011,.004);
  }
  for(let i=0;i<6;i++){
   const h=.126+.018*((i*3+q.accent+side+6)%5),x=side*(w/2-.051-i*.036);
   part('stem',colours[(i+q.accent)%6],x,top+h/2,.144,.034,h,.151);
   part('stem',cream,x,top+.041,.221,.028,.006,.003);
  }
 }
 const lamp=q.chairs===2?0:w*.29;
 part('barrel',ink,lamp,top+.01,.283,.071,.02,.071);
 part('stem',ink,lamp,.895,.283,.016,.33,.016);
 part('stock',tone,lamp,1.06,.36,.069,.038,.208);
 part('stem',0xffd69a,lamp,1.04,.399,.055,.006,.112,0,0,0,'glow');
 for(let i=0;i<q.chairs;i++){
  const x=q.chairs===2?w*(i-.5)*.49:0,accent=colours[(i+q.accent)%3];
  at(x,0,.945,i?-.06:.046,()=>{
   for(const side of [-1,1]){
    for(const z of [-.155,.155])part('stock',ash,side*.164,.182,z,.033,.364,.038);
    part('stock',ash,side*.165,.545,.163,.034,.381,.036,.09);
    part('stock',reed,side*.164,.188,0,.028,.026,.29);
   }
   part('upholstery',accent,0,.393,0,.425,.079,.419);
   part('upholstery',accent,0,.697,.19,.42,.18,.061,.09);
   part('stem',paper,0,.718,.223,.118,.008,.003);
  });
  at(x,top,.429,i?.135:-.071,()=>{
   part('stock',accent,0,.009,0,.348,.018,.229);
   for(const k of [-1,1])part('stem',cream,k*.083,.02,0,.162,.006,.218);
   for(let j=0;j<4;j++)part('stem',blue,.08,.0235,.012+j*.017,.11-j*.009,.001,.002);
   part('stem',ochre,-.073,.024,-.016,.071,.002,.078);
   part('stem',vermillion,-.071,.025,.048,.114,.003,.026,0,-.12);
  });
  const cup=x+(i?-.228:.228);
  part('barrel',accent,cup,top+.046,.208,.039,.092,.039);
  for(let j=-2;j<=2;j++)part('stem',colours[j+2],cup+j*.011,top+.121,.21,.008,.105,.008,0,0,-j*.086);
  part('stock',reed,x,top+.007,.582,.19,.014,.012,0,i?.1:-.09);
 }
 const group=build();
 group.position.set((l+r)/2,0,a);
 return group;
}

export function playMat(box,seed){
 const [l,r,a,b]=box,w=r-l-.046,d=b-a-.046;
 const {part,build}=props('Ковёр для игр'),tone=colours[seed%3];
 part('stock',0xcdb791,0,.003,0,w,.006,d);
 part('stem',0xded1b4,0,.0065,0,w-.068,.001,d-.068);
 // Printed railway, sun and carriage marks stay flush with the mat.
 for(const s of [-1,1])part('stem',blue,0,.0076,s*d*.288,w-.164,.001,d*.012);
 const step=(w-.21)/17;
 for(let i=0;i<18;i++)part('stem',reed,(i-8.5)*step,.008,0,.012,.001,d*.59);
 const rad=Math.min(w*.077,d*.207);
 for(const sign of [-1,1]){
  const x=sign*w*.303;
  part('barrel',sign>0?tone:ochre,x,.0088,0,rad,.001,rad);
  part('barrel',cream,x,.0096,0,rad*.58,.001,rad*.58);
 }
 for(let i=0;i<3;i++){
  const x=w*(i-1)*.119;
  part('stock',colours[(i+seed)%3],x,.009,0,w*.102,.001,d*.37);
  for(const s of [-1,1])part('stem',cream,x+s*w*.022,.0098,0,w*.029,.001,d*.167);
 }
 const mat=build(),[x,z]=mid(box);
 mat.position.set(x,0,z);
 for(const mesh of mat.children)mesh.castShadow=false;
 return mat;
}
