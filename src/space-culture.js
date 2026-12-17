import {recordingModule} from './space-recording.js';
import {props} from './site-props.js';
import {paper,ash,reed,ink,enamel,vermillion,light} from './space-capsule.js';
import {hex,hexFace,plyBase,plyFinish} from './space-ply.js';

// One batch per Sculta profile and finish. Local +Z is the aisle. Keep
// variation local to a piece so building another room cannot reseed it.
const pi=Math.PI,oak=0xab8053,black=0x202826,linen=0xeedbc0,bronze=0x868884;
const sage=0x7d8f74,indigo=0x3e5363,rust=0xb76145,cream=0xf5ebd9;
const cloth=[0x476964,indigo,sage,0xca9043,0xb85d41];
const spines=[paper,rust,ink,linen,enamel,indigo,0xc79946,sage,0xa44735];
const names={work:'Кабинет',art:'Мастерская',library:'Читальня',music:'Звуковая студия'};

function studio(item){
 let state=(item.seed|0)^Math.imul((item.index|0)+1,0x9e3779b9);
 state=Math.imul(state^(state>>>16),0x21f0aaad);
 state=Math.imul(state^(state>>>15),0x735a2d97);
 const roll=()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return state/4294967296;
 };
 const pick=colors=>colors[Math.floor(roll()*colors.length)];
 const kit=props(names[item.purpose]+(item.kind==='station'?' · место':' · хранение'));
 const shape=key=>(...args)=>kit.part(key,...args);
 const box=shape('stem'),trim=shape('stock'),pad=shape('upholstery');
 const disc=(color,x,y,z,r,h,rx=0,rz=0)=>kit.part('capsuleRim',color,x,y,z,r,h,r,rx,0,rz,color===bronze?'metal':'matte');
 const knob=(color,x,y,z,r,h,rx=0)=>kit.part('floret',color,x,y,z,r,h,r,rx);
 const glow=(color,x,y,z,w,h,d)=>box(color,x,y,z,w,h,d,0,0,0,'glow');
 function rod(color,[x,y,z],[X,Y,Z],r){
  const u=X-x,v=Y-y,w=Z-z;
  kit.part('floret',color,(x+X)/2,(y+Y)/2,(z+Z)/2,r,Math.hypot(u,v,w),r,
   Math.atan2(Math.hypot(u,w),v),Math.atan2(u,w),0,color===bronze?'metal':'matte');
 }
 return {...item,...kit,roll,pick,box,trim,pad,disc,knob,glow,rod,cells:item.style==='honeycomb',
  side:roll()<.5?1:-1,fabric:pick(cloth)};
}

function cup(k,x,y,z){
 k.disc(cream,x,y+.047,z,.04,.094);
 k.disc(0x653d27,x,y+.094,z,.035,.002);
 for(const h of [.022,.075])k.trim(cream,x+.048,y+h,z,.029,.009,.01);
 k.trim(cream,x+.062,y+.049,z,.009,.058,.01);
}
function brushes(k,x,y,z,count=8){
 k.disc(enamel,x,y+.05,z,.048,.1);
 k.disc(ink,x,y+.1,z,.042,.002);
 for(let i=0;i<count;i++){
  const t=i*2*pi/count,r=.035+k.roll()*.033,dx=r*Math.sin(t),dz=r*Math.cos(t);
  const a=y+.163+.072*k.roll();
  k.rod(i%2?oak:ash,[x,y+.025,z],[x+dx,a,z+dz],.0035);
  k.knob(bronze,x+dx,a+.008,z+dz,.0045,.018);
  k.knob(k.pick(spines),x+dx,a+.03,z+dz,.006,.026);
 }
}
function volumes(k,x,y,z,w,h){
 let u=x-w/2;
 while(u<x+w/2-.039){
  const b=.019+k.roll()*.019,d=.138+.064*k.roll(),height=h*(.68+.3*k.roll());
  const X=u+b/2,color=k.pick(spines);
  k.box(color,X,y+height/2,z-d/2,b,height,d);
  k.box(cream,X,y+height-.004,z-d/2,b-.004,.003,d-.008);
  for(const a of [.13,.79])k.box(color===paper?ink:linen,X,y+height*a,z+.001,b*.72,.005,.002);
  u+=b+.002;
 }
}
function stack(k,x,y,z,w,n){
 for(let i=0;i<n;i++)k.at(x,y+i*.031,z,(k.roll()-.5)*.11,()=>{
  const color=k.pick(spines),b=w*(1-.025*i);
  k.box(paper,0,.015,0,b-.006,.024,b*.67);
  for(const a of [.0015,.0285])k.box(color,0,a,0,b,.003,b*.69);
  k.trim(color,0,.015,b*.34,b,.029,.009);
  k.box(cream,0,.016,b*.34+.005,b*.41,.004,.002);
 });
}

// One honeycomb grid carries a relief of branching, raised contours.
// The studio uses the same layout with thick fabric blocks over the backing.
function relief(k,x,y,z,w,h,tilt=0,acoustic=false){
 const c=Math.cos(tilt),s=Math.sin(tilt);
 const point=(v,d)=>[y+c*v-s*d,z+s*v+c*d];
 const plate=(color,u,v,d,b,a,t)=>k.box(color,x+u,...point(v,d),b,a,t,tilt);
 plate(ash,0,0,-.009,w,h,.018);
 plate(acoustic?ink:cream,0,0,.001,w-.014,h-.014,.002);
 if(!k.cells){
  if(acoustic){
   const n=Math.floor(w/.036);
   for(let i=0;i<n;i++){
    const d=.028+.09*k.roll();
    plate(i%3?reed:ash,w*((i+.5)/n-.5),0,.002+d/2,w/n-.006,h,d);
   }
  }else{
   // Muted layers on a flat canvas, without a figurative emblem.
   const W=w*.87,H=h*.83,n=58;
   plate(0xc9d2cd,0,0,.003,W,H,.002);
   for(const [j,color] of [0xa7aea1,0x718b87,0x435f63].entries()){
    const phase=k.roll()*pi*2;
    for(let i=0;i<n;i++){
     const t=(i+.5)/n,rise=H*(.67-.18*j+.081*Math.sin(t*7+phase)+.026*Math.cos(t*18+phase));
     plate(color,(t-.5)*W,(rise-H)/2,.0047+j*.0014,W/n,rise,.0014);
    }
   }
  }
  return;
 }
 const n=acoustic?4:6,span=Math.min(w*.92/(1+.75*(n-1)),h*.24);
 const rise=span*Math.sqrt(3)/2,rows=Math.max(2,Math.floor(h*.94/rise-.5));
 const phase=k.roll()*pi*2,slope=k.roll()>.5?1:-1;
 const colors=acoustic?[indigo,enamel,k.fabric,0x9caaa2,0xd3874e]:
  k.roll()>.5?[0x274448,0x467c79,0x8db5a8,0xe2c887,vermillion]:
   [0x303f57,0x57708d,0x9bb7be,0xe4c3a3,0xbb553f];
 for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
  const u=(i-(n-1)/2)*span*.75,v=(j-(rows-1)/2+(i%2?.25:-.25))*rise;
  const a=u/w,b=v/h,edge=.35*slope*a+.11*Math.sin(7*a+phase);
  const ridge=Math.min(Math.abs(b-edge),Math.abs(b+.36*slope*a+.24));
  if(!acoustic&&ridge>.25&&k.roll()<.6)continue;
  const band=Math.max(0,4-Math.floor(ridge*16));
  const depth=acoustic?.026+band*.014:.003+.0025*band;
  hexFace(k,colors[band],x+u,...point(v,.002+depth/2),span*.936,rise*.936,depth,tilt,acoustic);
 }
}

function chair(k){
 const {at,box,trim,disc,rod,pad,fabric}=k;
 at(0,0,k.d/2-.318,(k.roll()-.5)*.24,()=>{
  if(!k.cells){
   for(let i=0;i<5;i++)at(0,0,0,i*pi*.4,()=>{
    trim(ink,0,.071,.129,.038,.028,.249,.15);
    for(const s of [-1,1])disc(black,s*.012,.029,.242,.029,.018,0,pi/2);
   });
   disc(black,0,.18,0,.036,.204);disc(bronze,0,.321,0,.021,.078);
   pad(ink,0,.378,0,.405,.045,.385);
   pad(fabric,0,.432,0,.472,.082,.448);
   for(const s of [-1,1]){
    rod(ink,[s*.18,.36,0],[s*.246,.633,.032],.013);
    trim(oak,s*.244,.647,.022,.041,.03,.232);
    rod(ink,[s*.155,.365,.13],[s*.155,.767,.247],.015);
   }
   pad(fabric,0,.718,.203,.434,.414,.075,.12);
   for(let i=0;i<6;i++)box(i===0?oak:ash,0,.575+i*.055,.224+i*.0066,.407,.037,.014,.12);
   trim(ink,0,.737,.254,.344,.037,.024,.12);
   return;
  }
  plyBase(k,0,0,.494,.47,.372,ash,fabric);
  hex(k,fabric,0,.413,-.019,.499,.082,.425,true);
  for(const s of [-1,1]){
   box(ash,s*.101,.582,.22,.038,.42,.019);
   k.knob(ink,s*.101,.76,.233,.007,.008,pi/2);
  }
  hexFace(k,ash,0,.682,.20,.485,.362,.02);
  hexFace(k,fabric,0,.682,.164,.457,.323,.052,0,true);
 });
}

function screen(k,x,y,z,w,audio){
 const {trim,box,roll}=k,H=w*.568,Y=y+.15+H/2;
 trim(ink,x,y+.012,z-.044,w*.41,.024,.155);
 trim(ink,x,y+.135,z-.075,.047,.246,.04);
 trim(ink,x,y+.218,z-.051,.084,.085,.018);
 trim(black,x,Y,z-.026,w,H,.037);
 box(0x30444a,x,Y,z-.006,w-.024,H-.026,.006);
 const line=(c,u,v,b,h)=>box(c,x+u*w,Y+v*H,z-.001,b*w,h*H,.002);
 line(0x5d747b,-.39,0,.134,.85);
 for(let i=0;i<7;i++)line(i===1?paper:ink,-.39,.33-i*.101,.092,.032);
 if(audio){
  for(let i=0;i<5;i++)for(let j=0;j<13;j++){
   const height=.025+roll()*.1;
   line([linen,vermillion,0x77bcb3,ash,paper][i],-.268+j*.055,.307-i*.151,.034,height);
  }
 }else{
  for(let i=0;i<16;i++){
   const v=k.roll();
   line(i%4===0?ash:0x83a59e,-.255+i*.03,-.33+v*.152,.02,v*.30);
  }
  for(let i=0;i<6;i++)line(i===0?paper:0x8db6bc,.046,.33-i*.051,.44-.12*roll(),.017);
  for(let i=0;i<4;i++)line(i===1?rust:0x6a8789,.36,.289-i*.185,.141,.129);
 }
}
function office(k,z,y,b){
 const {box,trim,pad,rod,disc,side:s}=k;
 const m=s*(b/2-.106);
 screen(k,(k.roll()-.5)*.055,y,z-.438,.609,false);
 pad(0x60726e,0,y+.004,z-.153,.717,.008,.258);
 trim(paper,0,y+.018,z-.15,.42,.02,.151);
 for(let j=0;j<5;j++)for(let i=0;i<14;i++){
  if(j===4&&i>3&&i<10)continue;
  const space=j===4&&i===3;
  box(i===0&&j===0?rust:ink,(i-6.5+(space?3:0))*.028,y+.031,z-.203+j*.027,
   space?.192:.024,.008,.023);
 }
 pad(paper,.281,y+.026,z-.154,.064,.046,.104);
 // Two pinned arms and a long louvred task light.
 disc(ink,m,y+.013,z-.482,.076,.026);
 const A=[m,y+.025,z-.482],B=[m,y+.327,z-.56],C=[m,y+.515,z-.291];
 for(const p of [A,B,C])disc(bronze,...p,.018,.036,0,pi/2);
 rod(ink,A,B,.011);rod(ink,B,C,.009);
 trim(enamel,m-.093*s,y+.51,z-.291,.241,.035,.065);
 k.glow(light,m-.093*s,y+.491,z-.291,.20,.004,.046);
 cup(k,-m,y,z-.211);
 brushes(k,-m,y,z-.52,6);
 stack(k,m-s*.005,y,z-.126,.153,2);
}
function speaker(k,x,y,z){
 k.at(x,y,z,-Math.sign(x)*.145,()=>{
  k.trim(ink,0,.018,0,.177,.036,.183);
  k.trim(black,0,.177,0,.183,.284,.192);
  k.trim(0x354343,0,.177,.092,.172,.267,.015);
  for(const [r,h,d,c] of [[.072,.128,.10,ink],[.061,.128,.105,linen],[.026,.128,.11,black],
   [.034,.254,.10,black],[.019,.254,.106,bronze]])k.disc(c,0,h,d,r,.007,pi/2);
  k.glow(light,.064,.276,.102,.006,.003,.003);
 });
}
function headphones(k,x,y,z){
 const {rod,disc,trim}=k;
 trim(ink,x,y+.006,z,.134,.012,.108);
 rod(bronze,[x,y,z-.037],[x,y+.227,z-.037],.006);
 trim(ash,x,y+.227,z,.056,.014,.11);
 const points=Array.from({length:13},(_,i)=>[x+.086*Math.cos(i*pi/12),y+.15+.09*Math.sin(i*pi/12),z]);
 for(let i=1;i<points.length;i++)rod(ink,points[i-1],points[i],.009);
 for(const s of [-1,1]){
  rod(bronze,[x+s*.086,y+.15,z],[x+s*.086,y+.098,z],.005);
  for(const [u,r,b,c] of [[.084,.049,.021,ink],[.065,.044,.023,black],[.096,.031,.006,oak]]){
   disc(c,x+s*u,y+.09,z,r,b,0,pi/2);
  }
 }
}
function microphone(k,x,z,y){
 const {trim,rod,disc}=k;
 const A=[x,y+.032,z-.346],B=[x+.061,y+.549,z-.272],C=[-.225,y+.602,z-.015];
 trim(black,x,y+.015,z-.346,.051,.030,.053);
 for(const p of [A,B,C])disc(bronze,...p,.018,.036,pi/2);
 for(const d of [-.012,.012]){
  rod(ink,[A[0]+d,A[1],A[2]],[B[0]+d,B[1],B[2]],.005);
  rod(ink,[B[0],B[1]+d,B[2]],[C[0],C[1]+d,C[2]],.005);
 }
 const [u,h,v]=C;
 rod(black,C,[u,h-.051,v],.009);
 disc(ink,u,h-.082,v,.031,.087);
 disc(bronze,u,h-.147,v,.029,.045);
 for(let i=0;i<4;i++)disc(black,u,h-.126-i*.012,v,.0295,.003);
 const cable=[[u,h-.06,v],[u+.034,h+.015,v-.062],[u+.019,h+.043,v-.118],B,A];
 for(let i=1;i<cable.length;i++)rod(black,cable[i-1],cable[i],.0025);
}
function studioDesk(k,z,y){
 const {trim,knob,box}=k;
 for(const s of [-1,1]){
  if(k.cells)hex(k,reed,s*.413,y+.032,z-.514,.285,.064,.239);
  speaker(k,s*.413,y+(k.cells?.064:0),z-.514);
 }
 screen(k,0,y,z-.495,.488,true);
 headphones(k,-.447,y,z-.176);
 microphone(k,-k.w/2+.069,z,y);
 // Three octaves plus the final C. Leave the E–F and B–C gaps open.
 trim(ink,-.015,y+.028,z-.176,.615,.056,.28);
 for(let i=0;i<=21;i++){
  const x=-.222+i*.0238;
  box(cream,x,y+.063,z-.121,.0225,.017,.155);
  if([0,1,3,4,5].includes(i%7)&&i<21)box(black,x+.0119,y+.08,z-.155,.014,.021,.09);
 }
 for(let i=0;i<9;i++){
  knob(i===0?vermillion:bronze,-.299+i*.042,y+.066,z-.26,.01,.023);
  box(0x94b2a1,-.299+i*.042,y+.057,z-.221,.027,.003,.007);
 }
 for(let i=0;i<4;i++)for(let j=0;j<2;j++)trim(j?enamel:rust,.139+i*.038,y+.061,z-.288+j*.042,.03,.011,.029);
 trim(enamel,.452,y+.026,z-.18,.22,.052,.283);
 for(let i=0;i<6;i++){
  const x=.37+i*.032;
  box(black,x,y+.054,z-.134,.005,.004,.141);
  trim(cream,x,y+.063,z-.18+k.roll()*.094,.024,.017,.016);
  for(let j=0;j<3;j++)knob(j===2?rust:ink,x,y+.061,z-.281+j*.026,.008,.018);
 }
}

function desk(k){
 const {trim,box}=k;
 const w=k.w-.044,d=Math.min(.74,k.d*.5+.02),b=-k.d/2+.028,z=b+d,y=.741;
 box(ash,0,y-.009,b+d/2,w,.018,d);
 box(reed,0,y-.027,b+d/2,w-.01,.018,d-.01);
 // Different heights clear the chair and keep the two kinds of equipment
 // within reach. The centre remains free right down to the floor.
 for(const s of [-1,1]){
  if(!k.cells){
   const x=s*(w/2-.082);
   trim(ink,x,.02,b+d/2,.055,.04,d-.078);
   trim(oak,x,.367,b+d/2,.052,.659,.099);
   trim(ink,x,.663,b+d/2,.063,.084,d-.063);
   k.rod(bronze,[x,.379,b+d/2],[x,.63,b+.092],.011);
   continue;
  }
  const outer=w/2-.019,inner=.316,span=outer-inner-.036,x=s*(outer+inner)/2;
  const level=s===k.side?.292:.147;
  for(const u of [outer-.009,inner+.009])box(ash,s*u,(y-.036)/2,b+d/2,.018,y-.036,d-.065);
  box(ash,x,level-.009,z-.236,span,.018,.391);
  box(ink,x,level/2,z-.421,span,level-.018,.015);
  if(s===k.side){
   const H=level-.043;
   k.pad(k.fabric,x,H/2+.009,z-.22,span-.015,H,.32);
   box(ink,x,level*.62,z-.059,.081,.017,.007);
   stack(k,x,level,z-.223,Math.min(.207,span*.87),3);
  }else{
   const size=Math.min(.237,span-.018);
   trim(ink,x,level+.098,z-.219,size,.196,.306);
   box(black,x,level+.131,z-.064,size*.88,.084,.005);
   for(let j=0;j<7;j++)box(enamel,x+size*(j-3)*.10,level+.131,z-.061,.006,.062,.003);
   k.glow(light,x-size*.29,level+.043,z-.064,.026,.004,.004);
  }
 }
 box(ink,0,.613,b+.08,k.cells?.63:w-.12,.101,.043);
 // Cable shelf behind the knee space, with a tucked-away power brick.
 box(oak,0,.554,b+.093,k.cells?.63:w-.16,.015,.142);
 trim(black,.148,.585,b+.124,.24,.046,.063);
 if(k.purpose==='music')studioDesk(k,z,y);
 else office(k,z,y,w);
 chair(k);
}

function easel(k){
 const {side:s,trim,box,disc,rod}=k;
 const x=-s*.18,z=-k.d/2+.427,tilt=-.114;
 const w=Math.min(.766,k.w*.53),h=.687+.123*k.roll();
 const axis=y=>z+(y-.768)*Math.tan(tilt);
 // A hardwood H-frame with two ground rails, an adjustable canvas ledge
 // and a backward rake. The canvas and both clamps share this axis.
 for(const side of [-1,1]){
  const X=x+side*.206;
  trim(oak,X,.032,z-.052,.066,.064,.612);
  trim(ash,X,.8,axis(.8)-.061,.046,1.49,.051,tilt);
  rod(oak,[X,.063,z-.337],[X,.887,axis(.887)-.073],.019);
 }
 for(const y of [.178,.614,1.403])trim(reed,x,y,axis(y)-.077,.466,.059,.046,tilt);
 trim(ash,x,.911,axis(.911)-.06,.067,1.504,.048,tilt);
 for(let i=0;i<8;i++)k.knob(ink,x,.3+i*.043,axis(.3+i*.043)-.033,.006,.007,pi/2);
 trim(reed,x,.728,z+.03,w+.021,.055,.17);
 box(oak,x,.76,z+.108,w+.021,.024,.016);
 const Y=.754+h*Math.cos(tilt)/2;
 relief(k,x,Y,axis(Y),w,h,tilt);
 trim(reed,x,.757+h,axis(.757+h)-.016,.215,.039,.079,tilt);
 disc(ink,x,.766+h,axis(.766+h)+.03,.014,.026,pi/2);
 for(let i=0;i<5;i++){
  const u=x-.224+i*.079;
  trim([cream,indigo,sage,vermillion,bronze][i],u,.766,z+.071,.059,.02,.025);
  box(ink,u+.031,.765,z+.071,.009,.012,.014);
 }
 // Wheeled paint cart. Pots, palette and brushes sit on separate trays.
 const cx=s*(k.w/2-.192),cz=.052;
 for(const X of [cx-.133,cx+.133])for(const Z of [cz-.203,cz+.203]){
  disc(ink,X,.031,Z,.031,.023,0,pi/2);
  trim(enamel,X,.428,Z,.018,.76,.018);
 }
 for(const y of [.12,.435,.777]){
  trim(ash,cx,y-.012,cz,.304,.024,.47);
  for(const a of [-1,1])box(enamel,cx+a*.147,y+.014,cz,.01,.028,.47);
 }
 stack(k,cx,.12,cz,.237,4);
 for(let i=0;i<4;i++){
  const u=cx+(i%2-.5)*.117,v=cz+(i<2?-.078:.078);
  disc([rust,cream,indigo,sage][i],u,.508,v,.051,.146);
  disc(ink,u,.587,v,.053,.012);
 }
 brushes(k,cx,.777,cz-.129,11);
 k.part('seatPad',linen,cx,.786,cz+.074,.132,.018,.126);
 for(let i=0;i<6;i++)k.knob(spines[i],cx+.085*Math.cos(i*.824),.798,cz+.074-.073*Math.sin(i*.824),.013,.007);
 disc(oak,cx+.035,.795,cz+.118,.014,.002);
 // The stool stores the clean cloths separately from the paint cart.
 const v=k.d/2-.275;
 if(k.cells){
  plyBase(k,x,v,.481,.42,.408,ash,k.fabric);
  hex(k,k.fabric,x,.45,v,.475,.084,.414,true);
 }else{
  disc(oak,x,.486,v,.19,.042);
  disc(k.fabric,x,.518,v,.174,.031);
  for(let i=0;i<3;i++)k.at(x,0,v,i*2*pi/3,()=>{
   k.knob(ink,0,.009,.194,.022,.018);
   rod(ash,[0,.016,.194],[0,.476,.112],.021);
   rod(bronze,[0,.196,.162],[.141,.196,-.081],.009);
  });
 }
}

function bookLight(k,lamp){
 const {side:s,box,fabric,disc,rod}=k;
 if(!k.cells){
  const z=-k.d/2+.202;
  disc(ink,lamp,.017,z,.142,.034);
  rod(reed,[lamp,.034,z],[lamp,1.51,z],.016);
  k.trim(fabric,lamp,1.45,z,.237,.241,.205);
  k.glow(light,lamp,1.328,z,.18,.006,.15);
  disc(ink,lamp,.013,.082,.135,.026);
  disc(reed,lamp,.276,.082,.026,.51);
  disc(ash,lamp,.536,.082,.166,.027);
  cup(k,lamp-.084,.55,.109);
  stack(k,lamp+.062,.55,.064,.139,2);
  return;
 }
 const tz=.036,rear=tz-.184,y=Math.min(1.48,k.h-.21);
 // The bottom of the cantilever is fixed to the same plinth as the book
 // rest. The long diffuser reaches over the open pages from the side.
 plyBase(k,lamp,tz,.316,.461,.509,ash,fabric);
 for(const side of [-1,1])box(ash,lamp+side*.029,(y+.509)/2,rear,.018,y-.509,.049);
 box(ink,lamp,(y+.509)/2,rear,.04,y-.509,.029);
 const tip=-s*.082,middle=(tip+lamp)/2,span=Math.abs(tip-lamp);
 box(ash,middle,y+.012,rear,span+.083,.024,.059);
 box(ink,middle,y-.011,rear,span-.086,.022,.036);
 k.glow(light,middle,y-.023,rear,span-.102,.004,.028);
 for(const height of [.567,y-.039])k.knob(ink,lamp,height,rear+.023,.012,.014,pi/2);
 cup(k,lamp-.021,.509,tz+.108);
 stack(k,lamp,.509,tz-.04,.153,2);
}
function readingSeat(k){
 const {box,trim,pad,rod,fabric}=k;
 if(!k.cells){
  for(const side of [-1,1]){
   const x=side*.311;
   for(const a of [-1,1]){
    trim(oak,x,.019,a*.273,.047,.038,.049);
    rod(reed,[x,.031,a*.273],[x,.537,-a*.198],.022);
   }
   trim(ash,x,.568,0,.083,.045,.584);
   pad(fabric,x,.473,0,.107,.166,.506);
  }
  trim(oak,0,.252,0,.656,.077,.591);
  pad(fabric,0,.346,.019,.584,.154,.559);
  trim(reed,0,.668,-.298,.611,.748,.064,-.22);
  pad(fabric,0,.681,-.223,.598,.714,.145,-.22);
  pad(linen,-.028,.493,-.101,.437,.151,.148,-.25);
  return;
 }
 plyBase(k,0,0,.721,.61,.255,ash,fabric);
 hex(k,fabric,0,.336,.017,.508,.162,.543,true);
 for(const a of [-1,1]){
  const X=a*.276;
  for(const z of [-.103,.103])box(reed,X,.399,z,.028,.288,.041);
  box(ash,X,.551,-.014,.078,.018,.438);
  pad(fabric,X,.585,-.014,.084,.05,.414);
  box(ash,a*.139,.465,-.24,.045,.434,.022,-.2);
 }
 hexFace(k,ash,0,.683,-.272,.669,.724,.025,-.2);
 hexFace(k,fabric,0,.68,-.197,.637,.665,.13,-.2,true);
 pad(linen,0,.487,-.097,.414,.135,.119,-.23);
}
function reading(k){
 const {at,side:s,box,trim}=k;
 bookLight(k,s*(k.w/2-.174));
 const x=-s*.167;
 at(x,0,-.013,-s*(.026+.036*k.roll()),()=>{
  readingSeat(k);
  at(.018,.427,.126,.118,()=>{
   for(const a of [-1,1]){
    trim(indigo,a*.079,.009,0,.162,.012,.216,0,0,a*.083);
    box(cream,a*.078,.025,0,.152,.025,.209,0,0,a*.083);
    for(let i=0;i<7;i++)box(0xaa9e87,a*.078,.038,-.071+i*.02,.114,.002,.003,0,0,a*.083);
   }
   box(rust,.013,.035,.063,.01,.003,.138);
  });
 });
}

// Double-sided reference counter: two rows of folios below a standing
// work surface. Its footprint and two approach lanes are in the plan.
function atlasCase(k){
 const {w,d,box,trim,rod}=k;
 const W=w-.072,B=d-.16,span=(W-.108)/4;
 const malachite=0x284b44,walnut=0x6a462e,brass=0xb88c48;
 box(ink,0,.048,0,W-.123,.096,B-.086);
 box(walnut,0,.506,0,W-.052,.738,.024);
 for(const y of [.114,.491,.865])box(oak,0,y,0,W,.036,B);
 for(let i=0;i<5;i++){
  const x=(i-2)*(span+.021);
  for(const [a,b] of [[.132,.473],[.509,.847]])box(reed,x,(a+b)/2,0,.021,b-a,B);
 }
 // Flush stone inlay, narrow edge rail and book wells.
 box(walnut,0,.905,0,w-.018,.044,d-.02);
 box(malachite,0,.93,0,w-.075,.006,d-.066);
 for(const s of [-1,1])k.at(0,0,0,s===1?0:pi,()=>{
  for(let i=0;i<4;i++){
   const x=(i-1.5)*(span+.021);
   for(const [j,y] of [.132,.509].entries()){
    const z=B/2-.032;
    if((i+j+(s===1?1:0))%4===0){
     stack(k,x-.13,y,z-.142,.281,5);
     stack(k,x+.139,y,z-.14,.192,3);
    }else{
     volumes(k,x-.026,y,z,span-.086,.291);
     box(brass,x+span/2-.026,y+.086,z-.08,.008,.172,.158,0,0,0,'metal');
    }
   }
   box(brass,x,.49,B/2+.001,.123,.03,.002,0,0,0,'metal');
   box(cream,x,.49,B/2+.003,.096,.018,.002);
  }
  // An open folio sitting on the felt, tilted covers, stitched spine,
  // cartographic plates and a ribbon. No overlapping repeated text.
  k.at(-.203,.933,.279,s*.047,()=>{
   for(const side of [-1,1]){
    const x=side*.16;
    box(rust,x,.019,0,.322,.014,.408,0,0,side*.065);
    box(cream,x,.045,0,.317,.038,.397,0,0,side*.065);
    box(side<0?sage:indigo,x,.065,-.029,.251,.002,.246,0,0,side*.065);
    for(let i=0;i<4;i++)box(ink,x,.065,.132+i*.011,.225-i*.013,.002,.002,0,0,side*.065);
   }
   box(vermillion,.011,.058,.127,.013,.003,.218);
  });
  stack(k,.76,.933,.264,.344,5);
  stack(k,1.076,.933,.296,.218,3);
  stack(k,-.909,.933,.264,.375,2);
 });
 // Two green reading shades point down onto the paper.
 for(const x of [-.708,.708]){
  k.disc(brass,x,.943,0,.072,.020);
  rod(brass,[x,.943,0],[x,1.345,0],.014);
  trim(malachite,x,1.32,0,.46,.072,.154);
  k.glow(light,x,1.279,0,.425,.012,.124);
  for(const s of [-1,1])trim(brass,x+s*.234,1.32,0,.008,.071,.15,0,0,0,'metal');
 }
}

function files(k,x,y,z,w,h){
 const n=Math.floor(w/.074);
 for(let i=0;i<n;i++){
  const u=x+(i-(n-1)/2)*.072,b=h*(.82+.1*k.roll());
  k.trim(i%3===0?enamel:paper,u,y+b/2,z-.111,.069,b,.222);
  k.box(linen,u,y+b*.68,z+.001,.05,.077,.003);
  k.box(ink,u,y+b*.71,z+.003,.038,.007,.002);
  k.knob(black,u,y+.066,z+.002,.011,.005,pi/2);
 }
}
function archive(k,x,y,z,w){
 for(let i=0;i<2;i++){
  const Y=y+i*.12;
  k.trim(i?linen:sage,x,Y+.053,z-.123,w-.01,.106,.23);
  k.trim(i?reed:enamel,x,Y+.113,z-.123,w,.014,.246);
  k.trim(bronze,x,Y+.056,z-.006,.096,.037,.006);
  k.box(paper,x,Y+.056,z-.002,.079,.023,.003);
 }
}
function herb(k,x,y,z){
 k.disc(rust,x,y+.05,z,.068,.10);
 k.disc(0x534035,x,y+.101,z,.063,.003);
 for(let i=0;i<9;i++)k.at(x,y+.10,z,i*2.39,()=>{
  const h=.053+k.roll()*.094;
  k.rod(sage,[0,0,0],[.063,h,0],.003);
  k.pad(i%2?sage:enamel,.068,h,0,.106,.014,.051,0,0,.42);
 });
}
function pinboard(k,x,y,z,w,h){
 k.trim(0xb78f65,x,y+h/2,z,w,h,.027);
 for(let i=0;i<2;i++){
  const X=x+(i-.5)*w*.45,Y=y+h*(i?.46:.54),b=w*.395,H=Math.min(b*1.22,h*.76);
  k.box(i?linen:cream,X,Y,z+.018,b,H,.005);
  k.knob(vermillion,X,Y+H*.41,z+.024,.008,.01,pi/2);
  if(i)for(let j=0;j<5;j++)k.box(0x82755e,X,Y+H*(.24-j*.103),z+.021,b*(.54+k.roll()*.26),.001,.005);
  else{
   for(let j=0;j<6;j++){
    const a=pi*j/3,beta=a+pi/3,R=Math.min(b,H)*.33;
    const point=t=>[X+R*Math.sin(t),Y+R*Math.cos(t),z+.022];
    k.rod(enamel,point(a),point(beta),.002);
    k.rod(enamel,point(a),[X,Y,z+.022],.0012);
   }
  }
 }
}
function album(k,x,y,z,w,h){
 const b=Math.min(.30,w*.86,h-.014);
 k.trim(k.pick([indigo,rust,ink]),x,y+b/2,z-.016,b,b,.032);
 k.disc(black,x,y+b/2,z+.002,b*.42,.004,pi/2);
 k.disc(0x454947,x,y+b/2,z+.005,b*.317,.002,pi/2);
 k.disc(ink,x,y+b/2,z+.007,b*.311,.002,pi/2);
 k.disc(vermillion,x,y+b/2,z+.009,b*.12,.002,pi/2);
 k.knob(cream,x,y+b/2,z+.011,.005,.002,pi/2);
}
function turntable(k,x,y,z,w){
 const b=Math.min(w,.436);
 k.trim(oak,x,y+.032,z,b,.064,.292);
 k.disc(black,x-.025,y+.074,z,.128,.021);
 k.disc(vermillion,x-.025,y+.086,z,.044,.004);
 k.knob(bronze,x-.025,y+.092,z,.005,.013);
 k.disc(ink,x+.129,y+.086,z-.093,.027,.044);
 k.rod(bronze,[x+.129,y+.106,z-.093],[x+.094,y+.106,z+.058],.004);
 k.trim(paper,x+.09,y+.10,z+.065,.018,.018,.03);
}

function wall(k){
 const {w,d,h,box,trim,purpose,wcReturn}=k;
 // A case scribed to the WC has no freestanding clearance behind the
 // back. Keep the pulls inside the footprint and both bays at the frieze.
 const W=wcReturn?w:w-.03,D=wcReturn?d:d-.04,cap=wcReturn?h:h-.015;
 const base=.417,front=D/2-(wcReturn?.022:.012),rear=-D/2;
 const delta=(k.roll()-.5)*W*.092;
 const rise=k.cells&&!wcReturn?{library:.132,work:.107,art:.176,music:.141}[purpose]:0;
 // The display bay takes the full height. Step down over the smaller
 // storage bay, but preserve two rows of usable shelf openings.
 box(ink,0,.036,0,W-.095,.072,D-.058);
 trim(ash,0,.084,0,W,.024,D);
 trim(ash,0,base-.012,0,W,.024,D);
 box(ash,delta,(cap+base)/2,0,.022,cap-base,D-.018);
 for(const side of [-1,1]){
  const X=side*(W/2-.012);
  trim(ash,X,.2445,0,.024,.297,D);
  const x=side*(W-.048)/4,width=(W-.048)/2-.006;
  box(k.cells?ash:reed,x,.245,front-.009,width,.29,.018);
  const u=x-side*(width/2-.064);
  if(k.cells){
   k.pad(k.fabric,u,.314,front+.007,.041,.092,.014);
   k.knob(ink,u,.342,front+.017,.006,.008,pi/2);
  }else trim(ink,u,.245,front+.007,.018,.113,.014);
 }
 for(const side of [-1,1]){
  const H=side===k.side?cap:Math.max(1.16,cap-rise);
  const rows=Math.floor((H-base-.012)/.354),pitch=(H-base-.012)/rows;
  const l=side<0?-W/2+.024:delta+.011,r=side<0?delta-.011:W/2-.024;
  const x=(l+r)/2,b=r-l-.022,z=front-.033,hero=side===k.side&&purpose!=='library';
  trim(ash,side*(W/2-.012),(H+base)/2,0,.024,H-base,D);
  trim(ash,x,H-.012,0,r-l,.024,D);
  box(purpose==='music'?ink:reed,x,(H+base-.024)/2,rear+.01,r-l,H-base-.024,.02);
  const shelves=hero?1:rows;
  for(let i=0;i<shelves;i++){
   const y=base+i*pitch,h=pitch-.038;
   if(i+1<rows)trim(ash,x,y+pitch-.012,.001,r-l,.024,D-.038);
   const shift=side>0?1:0;
   if(purpose==='library'){
    if((i+shift)%3===1){
     stack(k,x-b*.19,y,z-.139,Math.min(.26,b*.5),5);
     if(b>.44)herb(k,x+b*.245,y,z-.132);
    }else volumes(k,x,y,z,b,h);
   }else if(purpose==='work'){
    if(hero)files(k,x,y,z,b,h);
    else if(i%2)volumes(k,x,y,z,b,h);
    else archive(k,x,y,z,b);
   }else if(purpose==='art'){
    if(hero||i%2){
     brushes(k,x-b*.24,y,z-.134);
     stack(k,x+b*.171,y,z-.144,Math.min(.247,b*.493),4);
    }else{
     const n=Math.floor(b/.121);
     for(let j=0;j<n;j++){
      const u=x+(j-(n-1)/2)*.121,H=.113+.079*k.roll();
      k.disc(k.pick(spines),u,y+H/2,z-.085,.05,H);
      k.disc(ink,u,y+H+.009,z-.085,.052,.018);
      box(cream,u,y+H*.53,z-.035,.039,.037,.003);
     }
    }
   }else if(hero)turntable(k,x,y,z-.15,b);
   else if(i%2)volumes(k,x,y,z,b,h);
   else album(k,x,y,z,b,h);
  }
  if(!hero)continue;
  const y=base+pitch,room=H-y-.042;
  if(purpose==='art'){
   const width=Math.min(b*.89,room*.81);
   relief(k,x,y+room*.5,rear+.038,width,width*1.17);
  }else if(purpose==='work')pinboard(k,x,y+.012,rear+.034,b,room-.021);
  else relief(k,x,y+room*.5,rear+.038,b,room,0,true);
  k.glow(light,x,H-.027,front-.063,b*.89,.006,.012);
 }
}

export function cultureModule(item){
 const k=studio(item);
 if(item.role==='atlas')atlasCase(k);
 else if(item.kind==='wall')wall(k);
 else if(item.purpose==='music'&&item.role)recordingModule(k);
 else if(item.purpose==='art')easel(k);
 else if(item.purpose==='library')reading(k);
 else desk(k);
 const root=plyFinish(k.build());
 if(item.wcReturn)root.userData.wcReturn=true;
 return root;
}
