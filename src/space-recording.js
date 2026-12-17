import {ash,reed,ink,light} from './space-capsule.js';

// All three stations face the aisle (+Z). Use the same Sculta stock and
// finish batches as the other activity modules, including for small hardware.
const pi=Math.PI,sides=[-1,1];
const black=0x141820,slate=0x36434d,dark=0x202a33,steel=0x868884,silver=0xc6c7bc;
const wood=0x94502e,ivory=0xffedd0,teal=0x27625f,ruby=0xbc432c,gold=0xe6a43f;
const mint=0x62e2bc,amber=0xffbd47,coral=0xff6855,blue=0x5ca7ed;

function pin(k,c,x,y,z,r,h,rx=0,rz=0){
 k.part('rivet',c,x,y,z,r,h,r,rx,0,rz,c===silver?'metal':'matte');
}
function path(k,c,r,points){
 for(let i=1;i<points.length;i++)k.rod(c,points[i-1],points[i],r);
}

// Offsets on a sloping instrument face. Roll around X before the local
// yaw supplied by k.at so all the keys and fittings follow their case.
function face(y,z,tilt){
 const s=Math.sin(tilt),c=Math.cos(tilt);
 return (h,d)=>[y+c*h-s*d,z+s*h+c*d];
}

function nearfield(k,side){
 k.at(side*.84,0,-.606,-side*.39,()=>{
  k.trim(black,0,.773,0,.31,.05,.29);
  k.trim(slate,0,.883,0,.143,.17,.148);
  k.trim(black,0,.99,0,.294,.044,.27);
  k.trim(wood,0,1.235,0,.293,.446,.266);
  k.trim(black,0,1.235,.133,.294,.446,.045);
  // Driver surround, warm cone, dust cap and tweeter waveguide.
  for(const [c,y,z,r] of [[slate,1.173,.157,.122],[black,1.173,.163,.114],
   [amber,1.173,.168,.098],[gold,1.173,.17,.086],[black,1.173,.176,.045],
   [slate,1.371,.158,.061],[black,1.371,.166,.049],[silver,1.371,.173,.024]]){
   k.disc(c,0,y,z,r,.01,pi/2);
  }
  k.box(slate,0,1.038,.157,.182,.014,.006);
  k.glow(light,.113,1.415,.157,.012,.007,.005);
 });
}

function arrangeView(k){
 k.trim(black,0,.85,-.683,.079,.208,.073);
 k.trim(slate,0,1.07,-.683,.061,.254,.051);
 k.trim(black,0,1.244,-.632,1.108,.447,.06);
 const mark=(c,x,y,w,h,layer=0)=>k.box(c,x,1.244+y,-.6+layer*.002,w,h,.002);
 mark(0x101b2b,0,0,1.078,.413);
 mark(slate,0,.184,1.075,.042,1);
 for(let i=0;i<5;i++)mark([mint,coral,ivory,amber,mint][i],-.5+i*.034,.184,.023,.02,2);
 for(let i=0;i<13;i++)mark(slate,-.385+i*.067,0,.003,.316,1);
 // Stagger the start and end of clips across the eight tracks. The
 // contrasting bars inside a clip are the waveform, not a row of keys.
 const colors=[coral,gold,amber,mint,blue,0xa892f6,0xdc83cd,mint];
 for(const [row,color] of colors.entries()){
  const y=.137-row*.041;
  mark(color,-.518,y,.021,.033,1);
  mark(slate,-.452,y,.093,.033,1);
  mark(ivory,-.462,y,.049,.004,2);
  for(let col=0;col<4;col++){
   if((row*3+col*5)%7<2)continue;
   const x=-.279+.201*col,b=.19-.047*((row+col)%3);
   mark(color,x,y,b,.032,2);
   for(let j=0;j<7;j++){
    mark(dark,x+(j-3)*b/8,y,.008,.004+.021*k.roll(),3);
   }
  }
 }
 for(let i=0;i<6;i++){
  const h=.125+.15*k.roll();
  mark(mint,.449+i*.015,h/2-.155,.01,h,1);
  mark(i%3?amber:coral,.449+i*.015,h-.146,.01,.012,1);
 }
 mark(amber,-.029,.171,.352,.008,2);
 mark(ivory,.147,-.008,.004,.349,4);
 mark(slate,0,-.181,1.07,.024,1);
 mark(mint,-.28,-.181,.454,.009,2);
}

function mixer(k){
 const pitch=.196,point=face(.893,-.209,pitch);
 const plate=(c,x,v,d,w,h,l)=>k.box(c,x,...point(v,d),w,h,l,pitch);
 const dial=(c,x,z,r=.011)=>{
  pin(k,c,x,...point(.013,z),r,.026,pitch);
  plate(ivory,x,.026,z-.004,.003,.002,.009);
 };
 // The top skin is the zero plane. Its front edge meets the wrist rest
 // and its rear edge sits on the deeper rail behind the channel strips.
 k.trim(black,0,...point(-.043,0),1.547,.086,.525,pitch);
 plate(slate,0,-.004,0,1.519,.008,.512);
 for(const s of sides)k.trim(wood,s*.786,...point(-.039,0),.046,.128,.541,pitch);
 k.pad(black,0,.808,.078,1.61,.083,.086);
 k.box(dark,0,.81,-.402,1.53,.125,.121);
 const tints=[blue,mint,amber];
 for(let ch=0;ch<24;ch++){
  const bank=Math.floor(ch/8),x=-.716+.042*ch+.018*bank,color=tints[bank];
  if(!(ch%8))plate(black,x-.025,.002,0,.007,.005,.48);
  plate(dark,x,.001,-.159,.039,.002,.169);
  const peak=.024+.046*k.roll();
  plate(mint,x-.008,.003,-.242+peak/2,.01,.004,peak);
  plate(color,x+.008,.003,-.242+peak*.4,.01,.004,peak*.8);
  plate(amber,x-.008,.003,-.236+peak,.01,.004,.007);
  for(let j=0;j<3;j++)dial([color,slate,ruby][j],x,-.15+.04*j);
  for(const s of sides)plate(s<0?(ch%5?black:coral):(ch%4?ivory:amber),x+s*.01,.005,-.033,.016,.009,.017);
  plate(black,x,.002,.086,.008,.004,.158);
  for(let j=0;j<5;j++)plate(silver,x+.014,.002,.013+j*.036,.009,.003,.003);
  const fader=.034+.105*k.roll();
  plate(ivory,x,.012,fader,.033,.019,.027);
  plate(black,x,.022,fader,.027,.002,.004);
  plate(color,x,.002,.198,.039,.004,.022);
  plate(ch%4===0?mint:black,x,.004,.231,.031,.009,.018);
 }
 // Two backlit VU windows, monitor gain, transport and a stereo master.
 plate(black,.529,.002,0,.428,.004,.497);
 for(const s of sides){
  const x=.53+s*.101;
  plate(0xffcc79,x,.006,-.182,.187,.008,.099);
  for(let j=0;j<9;j++)plate(j>6?ruby:dark,x+(j-4)*.018,.011,-.21,.005,.003,.014);
  k.rod(black,[x,...point(.015,-.14)],[x+s*.035,...point(.015,-.203)],.002);
  for(let j=0;j<4;j++)dial(j===1?ruby:slate,x+(j-1.5)*.043,-.092,.014);
 }
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
  plate([teal,blue,ruby,amber][(i+j)%4],.367+i*.049,.013,-.012+.043*j,.039,.018,.033);
 }
 pin(k,slate,.438,...point(.013,.161),.071,.024,pitch);
 k.disc(silver,.438,...point(.03,.161),.058,.023,pitch);
 pin(k,black,.461,...point(.044,.144),.012,.007,pitch);
 for(const s of sides){
  const x=.641+s*.034;
  plate(slate,x,.006,.077,.012,.004,.209);
  plate(coral,x,.016,.056,.046,.023,.036);
  plate(amber,x,.009,.212,.04,.011,.021);
 }
}

function keyboard(k){
 // Pull-out shelf under the master desk, four full octaves plus high C.
 k.trim(wood,0,.614,.126,1.02,.024,.314);
 k.trim(black,0,.652,.14,.95,.052,.26);
 for(let i=0;i<29;i++){
  const x=(i-14)*.0236;
  k.box(ivory,x,.689,.185,.0224,.022,.15);
  if(i<28&&[0,1,3,4,5].includes(i%7)){
   k.box(black,x+.0118,.709,.158,.014,.022,.096);
  }
 }
 for(const s of sides){
  for(let j=0;j<3;j++)for(let i=0;i<2;i++){
   k.box([ruby,teal,gold,slate][i+j],s*(.38+i*.052),.687,.143+j*.043,.042,.018,.035);
  }
  for(let i=0;i<8;i++)pin(k,i%3?slate:amber,s*(.066+i*.047),.688,.068,.013,.025);
 }
}

function engineerSeat(k){
 k.at(.052,0,.615,-.19,()=>{
  for(let i=0;i<5;i++)k.at(0,0,0,2*pi*i/5,()=>{
   k.trim(slate,0,.096,.142,.046,.033,.303,.18);
   for(const s of sides)pin(k,black,s*.019,.035,.275,.035,.026,0,pi/2);
  });
  pin(k,black,0,.207,0,.048,.253);
  pin(k,silver,0,.351,0,.029,.103);
  k.trim(black,0,.406,0,.456,.063,.441);
  k.pad(teal,0,.475,0,.504,.093,.482);
  for(const s of sides){
   k.rod(steel,[s*.173,.397,.012],[s*.27,.657,.023],.016);
   k.pad(black,s*.27,.666,.003,.065,.044,.272);
   k.rod(steel,[s*.136,.397,.123],[s*.136,.662,.266],.015);
  }
  k.pad(black,0,.753,.226,.486,.485,.083,.136);
  k.pad(teal,0,.754,.194,.462,.454,.082,.136);
  for(let j=0;j<7;j++)k.trim(j===0?wood:slate,0,.592+j*.049,.246+j*.0067,.431,.031,.021,.136);
  k.trim(black,0,.688,.272,.091,.337,.039,.136);
 });
}

function controlRoom(k){
 // Two freestanding slatted absorbers leave the central glazing open.
 for(const s of sides){
  const x=s*.86;
  k.trim(black,x,.024,-.859,.524,.048,.19);
  k.trim(wood,x,.916,-.916,.558,1.754,.072);
  k.pad(teal,x,.928,-.873,.527,1.694,.038);
  for(let i=0;i<9;i++){
   k.box(i%3?reed:ash,x+(i-4)*.058,.927,-.848,.027,1.661,.021+(i%3)*.008);
  }
  // Two outboard racks carry the desk. A clear central footwell remains.
  const u=s*.842;
  k.trim(black,u,.031,-.367,.466,.062,.64);
  k.trim(wood,u,.384,-.367,.519,.644,.698);
  k.box(black,u,.389,-.012,.484,.606,.022);
  for(let j=0;j<6;j++){
   const y=.146+j*.096;
   k.box((j+s)%3?slate:silver,u,y,.003,.459,.084,.013);
   k.box(black,u-.122,y,.011,.161,.048,.005);
   k.box(j%2?mint:amber,u-.142,y,.014,.09,.014,.003);
   for(let i=0;i<5;i++)pin(k,i===4?ruby:dark,u-.005+i*.047,y,.019,.016,.022,pi/2);
  }
  nearfield(k,s);
 }
 k.trim(wood,0,.727,-.331,2.25,.042,.928);
 for(const s of sides)k.box(black,s*.49,.66,-.057,.029,.103,.58);
 arrangeView(k);
 mixer(k);
 k.at(0,0,.042,0,()=>keyboard(k));
 engineerSeat(k);
}

function tripod(k,x,z,ground,rise,r,finish=steel,yaw=0){
 k.at(x,ground,z,yaw,()=>{
  k.rod(finish,[0,.065,0],[0,rise,0],.012);
  for(const height of [.09,.211,rise*.69])pin(k,black,0,height,0,.022,.035);
  for(let i=0;i<3;i++)k.at(0,0,0,i*2*pi/3,()=>{
   k.rod(finish,[0,.207,0],[0,.019,r],.011);
   k.rod(finish,[0,.09,0],[0,.099,r*.57],.006);
   pin(k,black,0,.013,r,.02,.026);
  });
 });
}

function drum(k,x,y,z,r,len,tilt,color,lugs){
 const pt=face(y,z,tilt);
 const disk=(c,t,rad,depth)=>k.disc(c,x,...pt(t,0),rad,depth,tilt);
 disk(color,0,r,len);
 for(const s of sides){
  const end=s*len/2;
  disk(steel,end,r+.009,.024);
  disk(black,end+s*.013,r,.005);
  disk(ivory,end+s*.016,r-.009,.004);
  // Bolts and chromed tension lugs run parallel to the shell axis.
  for(let j=0;j<lugs;j++){
   const a=j*2*pi/lugs,dx=(r+.008)*Math.cos(a),dz=(r+.008)*Math.sin(a);
   const pos=t=>[x+dx,...pt(t,dz)];
   k.rod(steel,pos(end),pos(s*len*.18),.005);
   pin(k,silver,...pos(s*len*.223),.011,.033,tilt);
  }
 }
}

function kick(k){
 drum(k,0,.311,.298,.284,.436,pi/2,ruby,10);
 // Off-axis sound port, break in the white resonant head and player pedal.
 k.disc(wood,.13,.224,.536,.068,.005,pi/2);
 k.disc(black,.13,.224,.54,.057,.006,pi/2);
 for(let i=0;i<5;i++){
  k.box(black,(i-2)*.019,.433,.536,.011,[.024,.048,.069,.042,.026][i],.004);
 }
 for(const s of sides){
  k.rod(steel,[s*.243,.232,.404],[s*.337,.028,.534],.014);
  pin(k,black,s*.337,.023,.534,.021,.024);
 }
 k.trim(black,0,.026,-.036,.109,.029,.239);
 k.trim(steel,0,.059,-.036,.067,.017,.19,-.21);
 k.rod(steel,[0,.057,.023],[0,.297,.031],.007);
 pin(k,ivory,0,.297,.04,.027,.039,pi/2);
}

function cymbal(k,x,y,z,r,tilt,offset,hat=false){
 const post=x+offset,pt=face(y,z,tilt),end=[x,...pt(.042,0)];
 tripod(k,post,z,.011,y-.18,.183);
 k.rod(steel,[post,y-.18,z],end,.009);
 if(offset)k.rod(steel,[post,y-.18,z],[post+offset*.44,y-.278,z],.013);
 const disk=(c,h,rad,depth)=>k.part('capsuleRim',c,x,...pt(h,0),rad,depth,rad,tilt,0,0,'metal');
 // Rolled rim, bow and raised bell on the same axis, then the felt and nut.
 if(hat)disk(0xc48330,-.032,r,.009);
 disk(0xe4a43c,0,r,.007);
 disk(0xfac25c,.005,r*.95,.005);
 disk(0xe6a43b,.013,r*.295,.014);
 disk(0xf3b450,.025,r*.175,.013);
 pin(k,black,...end,.02,.026,tilt);
 pin(k,silver,x,...pt(.069,0),.008,.032,tilt);
 if(hat){
  k.trim(slate,x-.047,.032,z-.073,.07,.031,.194);
  k.rod(steel,[x,.187,z],[x-.047,.048,z-.047],.009);
 }
}

function drumKit(k){
 // Flat woven carpet, piping and two shallow, freestanding rear gobos.
 k.box(0x833b31,0,.0055,0,1.976,.011,1.836);
 for(const s of sides){
  for(const [color,d] of [[ivory,.036],[gold,.069],[dark,.097]]){
   k.box(color,s*(.988-d),.011,0,.011,.002,1.828-d*2);
   k.box(color,0,.011,s*(.918-d),1.969-d*2,.002,.013);
  }
  k.at(s*.46,.011,-.823,-s*.081,()=>{
   k.trim(wood,0,.885,0,.892,1.626,.075);
   k.pad(dark,0,.892,.035,.856,1.572,.047);
   for(let j=0;j<8;j++){
    const h=.29+.235*Math.cos(.837*j);
    k.pad(j%2?teal:ink,(j-3.5)*.101,.896,.066,.094,1.524,.044);
    k.box(j%3?reed:ash,(j-3.5)*.101,1.647-h/2,.095,.044,h,.018);
   }
   for(const a of sides){
    k.trim(black,a*.289,.019,.073,.064,.038,.263);
    k.trim(wood,a*.289,.061,.009,.05,.077,.055);
   }
  });
 }
 tripod(k,0,-.469,.011,.468,.206,steel,pi);
 k.disc(black,0,.464,-.469,.18,.051);
 k.disc(wood,0,.495,-.469,.183,.017);
 k.disc(dark,0,.536,-.469,.182,.067);
 kick(k);
 // Rack toms share a T-joint clamped to the bass drum.
 k.rod(steel,[0,.564,.292],[0,.77,.292],.018);
 k.rod(steel,[-.186,.749,.292],[.173,.749,.292],.013);
 drum(k,-.194,.758,.215,.169,.241,-.251,ruby,6);
 drum(k,.178,.773,.216,.147,.207,-.238,ruby,6);
 const fx=-.514,fz=-.124;
 for(let j=0;j<3;j++)k.at(fx,0,fz,j*2*pi/3,()=>{
  k.rod(steel,[0,.025,.236],[0,.46,.206],.011);
  pin(k,black,0,.024,.236,.017,.027);
 });
 drum(k,fx,.462,fz,.204,.381,0,ruby,8);
 tripod(k,.313,-.184,.011,.577,.157);
 drum(k,.313,.638,-.184,.174,.14,-.066,slate,8);
 const snare=face(.638,-.184,-.066);
 for(const s of sides){
  const h=.102+s*.007;
  k.rod(ash,[.133,...snare(h,s*.071)],[.493,...snare(h,-s*.071)],.007);
 }
 cymbal(k,-.646,1.124,.197,.26,-.148,-.079);
 cymbal(k,-.346,1.396,.498,.183,-.184,-.146);
 cymbal(k,.602,1.259,.32,.239,-.243,.112);
 cymbal(k,.657,.962,-.226,.183,-.026,0,true);
}

function boothScreen(k){
 // Flat hinged leaves tangent to one arc. Their inner faces stay clear
 // of the stands. The radiused footprint avoids a wide box in the aisle.
 const radius=.874,step=.314;
 for(let i=-3;i<=3;i++){
  const a=i*step;
  k.at(radius*Math.sin(a),0,.18-radius*Math.cos(a),-a,()=>{
   k.trim(wood,0,.988,0,.269,1.752,.069);
   k.pad(i%2?dark:ink,0,.988,.038,.245,1.678,.059);
   for(let j=-2;j<=2;j++){
    const depth=.032+.016*Math.cos(j*pi/2);
    k.pad(i%2?slate:teal,j*.047,.987,.067+depth/2,.043,1.609,depth);
   }
   for(const h of [.134,1.84])k.trim(ash,0,h,.048,.259,.034,.034);
   if(i%2){
    k.trim(black,0,.018,.062,.054,.036,.223);
    k.trim(wood,0,.081,0,.054,.106,.051);
   }
  });
 }
}

function cans(k){
 k.at(-.274,1.144,-.055,.56,()=>{
  const band=Array.from({length:17},(_,j)=>[.099*Math.cos(j*pi/16),.104*Math.sin(j*pi/16),0]);
  for(const z of [-.013,.013])path(k,black,.009,band.map(([x,y])=>[x,y,z]));
  for(const s of sides){
   k.rod(steel,[s*.099,.009,0],[s*.099,-.064,0],.007);
   for(const [x,r,c,w] of [[.073,.052,black,.028],[.095,.055,slate,.022],[.111,.044,gold,.013],[.12,.03,black,.008]]){
    k.disc(c,s*x,-.071,0,r,w,0,pi/2);
   }
  }
  path(k,black,.003,[[.094,-.12,0],[.104,-.219,0],[.077,-.304,-.018],[.038,-.338,-.055],
   [-.042,-.303,-.089],[-.089,-.157,-.08],[-.09,-.116,0]]);
 });
}

function condenser(k){
 tripod(k,-.274,-.183,0,1.318,.245,black,pi*.646);
 k.rod(steel,[-.274,1.207,-.183],[-.274,1.207,-.026],.009);
 k.trim(wood,-.274,1.226,-.055,.075,.026,.067);
 cans(k);
 // Counterweighted boom. Take the cable back to a four-way stage box
 // behind the stand so the space in front of the pop shield stays clear.
 const pivot=[-.274,1.318,-.183],socket=[.01,1.402,-.047];
 k.rod(black,[-.424,1.274,-.255],socket,.012);
 k.rod(steel,[-.444,1.268,-.264],[-.382,1.287,-.235],.027);
 k.disc(silver,...pivot,.027,.039,pi/2);
 k.trim(slate,0,.034,-.461,.206,.068,.107);
 for(let i=0;i<4;i++)pin(k,black,(i-1.5)*.045,.07,-.461,.014,.005);
 pin(k,silver,-.0675,.089,-.461,.012,.038);
 path(k,black,.004,[[.01,1.39,-.047],[-.023,1.339,-.068],[-.083,1.314,-.098],pivot,
  [-.266,.45,-.168],[-.278,.036,-.176],[-.268,.007,-.233],[-.215,.007,-.29],
  [-.129,.007,-.327],[-.089,.041,-.345],[-.0675,.121,-.429],[-.0675,.107,-.461]]);
 k.at(.01,1.39,-.047,0,()=>{
  pin(k,steel,0,.029,0,.017,.058);
  k.disc(black,0,.104,0,.034,.129);
  k.disc(gold,0,.115,0,.035,.092);
  k.disc(silver,0,.229,0,.042,.127);
  for(let i=0;i<8;i++)k.disc(i===7?gold:slate,0,.181+i*.016,0,.043,.004);
  for(const s of sides)k.box(gold,s*.042,.228,0,.006,.136,.013);
  // Open spider mount with crossed elastic ties between the two hoops.
  const pt=(i,h)=>[.076*Math.cos(i*pi/12),h,.076*Math.sin(i*pi/12)];
  for(const h of [.066,.144])path(k,black,.0045,Array.from({length:25},(_,i)=>pt(i,h)));
  for(let j=0;j<24;j+=3){
   k.rod(steel,pt(j,.066),pt(j+3,.144),.0025);
   k.rod(steel,pt(j,.066),pt(j-3,.144),.0025);
   if(j%6===0)k.rod(black,pt(j,.066),[0,.045,0],.005);
  }
  // Pop shield with a gooseneck and a thin mesh inside a rolled rim.
  path(k,black,.006,[[-.067,.066,0],[-.117,.039,.079],[-.114,.067,.137],[-.03,.124,.159]]);
  k.disc(black,0,.208,.16,.096,.014,pi/2);
  k.disc(slate,0,.208,.161,.086,.016,pi/2);
  for(let j=-5;j<=5;j++){
   const y=j*.014;
   k.box(ink,0,.208+y,.17,2*Math.sqrt(.085**2-y*y),.002,.002);
  }
 });
}

function score(k){
 k.at(.438,0,-.076,-.56,()=>{
  tripod(k,0,0,0,1.175,.194,black);
  const tilt=-.402,point=face(1.233,.023,tilt);
  k.trim(slate,0,1.17,.019,.053,.041,.065);
  k.trim(black,0,...point(0,0),.492,.325,.025,tilt);
  k.trim(slate,0,...point(-.164,.029),.508,.019,.082,tilt);
  for(const s of sides){
   k.box(ivory,s*.11,...point(0,.017),.213,.297,.006,tilt);
   for(let i=0;i<5;i++){
    const y=.097-i*.052;
    for(let j=0;j<5;j++)k.box(slate,s*.11,...point(y+j*.005,.021),.185,.0017,.0018,tilt);
    for(let j=0;j<7;j++){
     const x=s*.11+(j-3)*.023,h=y+.005*Math.round(k.roll()*4);
     k.box(black,x,...point(h,.023),.009,.006,.003,tilt);
     k.box(black,x+.004,...point(h+.009,.023),.002,.017,.003,tilt);
    }
   }
  }
 });
}

function amp(k){
 k.at(.535,0,.423,-.32,()=>{
  for(const x of sides)for(const z of sides)pin(k,black,x*.189,.013,z*.088,.026,.026);
  k.trim(black,0,.24,0,.502,.428,.258);
  k.trim(wood,0,.212,.126,.457,.323,.023);
  k.box(ink,0,.212,.139,.434,.298,.009);
  for(let i=0;i<34;i++)k.box(0x95836b,(i-16.5)*.0126,.212,.144,.004,.292,.003);
  for(let i=0;i<17;i++)k.box(dark,0,.078+i*.016,.146,.434,.004,.002);
  k.trim(black,0,.285,.149,.124,.04,.008);
  k.box(ash,0,.286,.154,.095,.009,.005);
  k.box(gold,0,.407,.128,.447,.051,.011);
  for(let j=0;j<8;j++)pin(k,j<6?black:ivory,-.185+j*.045,.407,.143,.015,.022,pi/2);
  k.glow(light,.187,.407,.135,.014,.014,.006);
  for(const s of sides)k.trim(steel,s*.084,.462,0,.028,.03,.046);
  k.trim(dark,0,.481,0,.174,.017,.039);
 });
}

function guitar(k){
 k.at(-.554,0,.348,.283,()=>{
  for(const s of sides){
   k.rod(black,[0,.318,-.159],[s*.152,.017,.101],.014);
   pin(k,black,s*.152,.013,.101,.023,.026);
   k.rod(black,[s*.121,.078,.049],[s*.108,.118,.129],.013);
   k.rod(black,[s*.108,.118,.129],[s*.098,.162,.13],.013);
  }
  k.rod(black,[0,.018,-.203],[0,.694,-.104],.019);
  k.trim(black,0,.016,-.203,.082,.032,.053);
  k.trim(black,0,.686,-.061,.129,.034,.128);
  const tilt=-.138,point=face(.092,.066,tilt);
  // Overlapping upper and lower bouts, dark binding and a spruce face.
  for(const [h,rx,ry,z] of [[.194,.197,.193,0],[.371,.151,.146,-.002]]){
   for(const [offset,c,scale,len] of [[0,wood,1,.107],[.055,black,.99,.007],[.061,ash,.958,.007]]){
    k.part('capsuleRim',c,0,...point(h,z+offset),rx*scale,len,ry*scale,pi/2+tilt);
   }
  }
  for(const [r,d,c] of [[.068,.066,wood],[.059,.069,ivory],[.052,.072,black]]){
   k.disc(c,0,...point(.314,d),r,.003,pi/2+tilt);
  }
  const piece=(c,x,h,d,w,b,t)=>k.box(c,x,...point(h,d),w,b,t,tilt);
  piece(wood,0,.693,.04,.059,.438,.046);
  piece(black,0,.655,.065,.057,.502,.009);
  piece(wood,0,.966,.047,.084,.144,.039);
  piece(black,0,.17,.071,.156,.036,.011);
  piece(ivory,0,.179,.078,.115,.008,.005);
  piece(ivory,0,.89,.074,.059,.009,.009);
  for(let j=1;j<=20;j++)piece(silver,0,.89-.711*(1-2**(-j/12)),.071,.058,.003,.003);
  for(const s of sides)for(let j=0;j<3;j++){
   const h=.925+j*.042;
   pin(k,silver,s*.046,...point(h,.047),.01,.026,0,pi/2);
   pin(k,ivory,s*.061,...point(h,.047),.014,.012,0,pi/2);
  }
  for(let i=0;i<6;i++)piece(silver,(i-2.5)*.0076,.534,.081,.0018,.716,.0018);
 });
}

function vocalBooth(k){
 boothScreen(k);
 condenser(k);
 score(k);
 amp(k);
 guitar(k);
}

export function recordingModule(k){
 if(k.role==='console')controlRoom(k);
 else if(k.role==='drums')drumKit(k);
 else if(k.role==='vocal')vocalBooth(k);
}
