import {props} from './site-props.js';
import {capsulePlate,ash,paper,enamel,ink,reed,light} from './space-capsule.js';
import {hex,hexFace,plyBase,plyFinish} from './space-ply.js';

const pi=Math.PI;
const cloth=[0x476964,0xb85d41,0x405971,0xca9043,0x7c895e,0x80596a];
const paleAsh=0xe6cda5;

function workshop(item){
 const {seed=0,index=0}=item;
 let key=(Math.imul(seed|0,1664525)+Math.imul(index|0,1013904223))>>>0;
 const variant=key%6,side=((seed>>>1)^index)&1?-1:1;
 const random=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296);
 const name=(item.purpose==='tea'?'Лаунж':'Йога')+(item.kind==='station'?' · место':' · хранение');
 const kit=props(name);
 const data={variant,side,purpose:item.purpose,kind:item.kind};
 const shape=id=>(...args)=>kit.part(id,...args);
 const round=(color,x,y,z,r,h,rx=0,rz=0)=>kit.part('rivet',color,x,y,z,r,h,r,rx,0,rz);
 return {...kit,data,variant,side,random,round,cells:item.style==='honeycomb',
  ply:shape('stem'),soft:shape('upholstery'),block:shape('stock')};
}

function linen(k,x,y,z,w,d,n){
 for(let i=0;i<n;i++){
  const shade=i%2?cloth[k.variant]:paper,v=y+.022+i*.044;
  k.soft(shade,x,v,z,w,.044,d);
  for(const u of [.25,.31])k.ply(i%2?ash:enamel,x+w*u,v,z+d/2,.006,.034,.002);
  k.ply(i%2?ink:0xbdb9a8,x,v-.004,z+d/2,w*.87,.002,.001);
 }
}

function flask(k,x,y,z){
 k.part('barrel',cloth[(k.variant+3)%6],x,y+.093,z,.035,.186,.035);
 k.round(ink,x,y+.191,z,.028,.012);
 k.round(paper,x,y+.208,z,.026,.023);
 k.round(ink,x,y+.022,z,.0355,.005);
 for(const side of [-1,1])k.ply(ink,x+side*.014,y+.231,z,.004,.024,.009);
 k.block(ink,x,y+.243,z,.032,.005,.009);
}

function tumbler(k,x,y,z,tint){
 if(k.cells)hex(k,reed,x,y+.003,z,.111,.006,.096);
 else k.round(reed,x,y+.003,z,.051,.006);
 k.round(tint,x,y+.055,z,.038,.098);
 k.round(ink,x,y+.104,z,.033,.002);
 k.round(0x93724d,x,y+.105,z,.031,.001);
 k.round(enamel,x,y+.045,z,.039,.028);
}

function yogaStation(k,{w,d}){
 const {side:s,variant:i,round,block,ply}=k;
 const width=Math.min(.706,w-.224),length=Math.min(1.94,d-.21);
 const z=.09,a=z-length/2,b=z+length/2;
 k.data.mat=[-width/2,width/2,a,b];
 const mat=capsulePlate('Коврик для йоги',cloth[i],width,length,.032,.006);
 mat.rotation.x=-pi/2;mat.position.set(0,.003,z);mat.userData.finish='FABRIC';
 // Paired marks for wrists and feet. Keep the centre flat, including
 // when the solver chooses the shortest mat and the narrowest station.
 for(const side of [-1,1]){
  const x=side*(width/2-.019);
  ply(paper,x,.0063,z,.003,.0006,length-.07);
  for(const edge of [a+.24,b-.24]){
   ply(paper,side*.116,.0064,edge,.091,.0008,.004,0,side*(edge<z?-.51:.51));
   for(let j=0;j<4;j++)ply(paper,x-side*.014,.0064,edge+(j-1.5)*.043,.021,.0008,.003);
  }
  for(const v of [-1,1])ply(paper,side*.024,.0064,z+v*.025,.058,.0008,.003,0,side*v*.54);
 }
 const row=-d/2+.102,x=s*(w/2-.121),roll=Math.min(.405,w-.505);
 // Independent low rests behind the head leave the central roll accessible.
 if(k.cells)for(const u of [-x,x]){
  const t=u===x?.032:.019;
  hex(k,ash,u,t/2,row,.232,t,.171);
 }
 round(cloth[(i+2)%6],0,.08,row,.079,roll,0,pi/2);
 for(const sign of [-1,1]){
  round(paper,sign*(roll/2-.021),.08,row,.08,.011,0,pi/2);
  round(ink,sign*roll/2,.08,row,.035,.002,0,pi/2);
  round(ash,sign*(roll/2+.001),.08,row,.027,.002,0,pi/2);
 }
 const count=i%3===0?2:1;
 const rise=k.cells?.032:0;
 for(let j=0;j<count;j++){
  block(j?reed:ash,x,rise+.041+j*.082,row,.18,.082,.122);
  ply(ink,x,rise+.042+j*.082,row+.062,.039,.011,.002);
 }
 const y=count*.082+rise;
 // Folded cotton strap with two sliding buckles.
 for(let j=0;j<4;j++)k.soft(cloth[(i+1)%6],x,y+.005+.01*j,row,.13,.01,.038);
 for(const offset of [.042,.054])block(ink,x+offset,y+.021,row,.005,.046,.048);
 linen(k,-x,k.cells?.019:0,row,.17,.126,i%2?2:3);
 flask(k,-s*(w/2-.05),0,-d/2+.263+.055*k.random());
 return mat;
}

// The earlier face-to-face layout remains available. Its two soft seats
// share the same floor level and have no storage or steps underneath.
function floorPair(k,{w,d}){
 const {variant:i,side:s,ply,block,soft}=k;
 const seat=Math.min(.5,w*.29),sx=w/2-seat/2-.025;
 const width=w-2*seat-.117,depth=d*.59,y=.312+(i%3)*.008;
 k.data.seats=[[-sx,.136,0],[sx,.136,0]];
 k.data.table=[width,y,depth];k.data.tableCenter=[0,y,0];
 soft(0xacc0ba,0,.005,0,w-.016,.01,d-.016);
 for(const sign of [-1,1]){
  const u=sign*sx;
  soft(cloth[(i+(sign>0?0:2))%6],u,.073,0,seat,.126,.502);
  soft(ink,u,.064,0,seat+.001,.005,.503);
  for(const a of [-1,1])block(reed,sign*(width/2-.061),y/2-.006,a*(depth/2-.062),
   .038,y-.032,.038);
  ply(reed,sign*(width/2-.061),y-.061,0,.028,.066,depth-.118);
 }
 block(ash,0,y-.011,0,width,.022,depth);
 flask(k,0,y,-.178);
 for(const sign of [-1,1])tumbler(k,sign*.134,y,-.058,sign===s?paper:ink);
 k.at(0,y,.141,s*.095,()=>{
  block(cloth[(i+2)%6],0,.005,0,.258,.01,.175);
  for(const sign of [-1,1]){
   block(paper,sign*.061,.018,0,.12,.016,.166,0,0,-sign*.066);
   for(let j=0;j<7;j++)ply(ink,sign*.062,.027,-.06+j*.017,.092-.026*k.random(),.001,.002,0,0,-sign*.066);
  }
 });
}

function teacup(k,x,y,z,tint,filled){
 k.part('tumbler',tint,x,y+.034,z,.043,.068,.043);
 if(filled)k.round(0x86552c,x,y+.062,z,.0395,.001);
}

function lounge(k,{w,d}){
 const {variant:i,side:s}=k;
 const width=Math.min(.81,w*.5-.026),depth=Math.min(.659,d*.527);
 const step=Math.min(.192,d*.158),sx=width/2+.014;
 const rear=-d/2+.034+depth/2;
 const seats=[],hatches=[];
 for(const sign of [-1,1]){
  const high=sign===s,z=rear+(high?0:step),x=sign*sx;
  const top=(high?.355:.215)+(i%3)*.006,color=cloth[(i+(high?0:2))%6];
  hatches.push(plyBase(k,x,z,width,depth,top,ash,color));
  const padD=depth-.157,padZ=z+.062,seat=top+.092;
  hex(k,ink,x,top+.006,padZ,width-.048,.012,padD+.006,true);
  hex(k,color,x,top+.052,padZ,width-.051,.08,padD,true);
  seats.push([x,seat,padZ]);
  // Turn the backs towards one another. Keep both posts behind the pad
  // and support each sitter at the same height above their own cushion.
  k.at(x,seat,z-depth/2+.081,-sign*.205,()=>{
   for(const side of [-1,1]){
    const u=side*width*.17;
    k.ply(reed,u,.112,0,.043,.408,.026);
    k.ply(ink,u,.284,-.015,.028,.049,.004);
    k.round(paper,u,.293,-.019,.004,.004,pi/2);
    k.soft(ink,u,.347,.032,.028,.025,.048);
   }
   hexFace(k,paleAsh,0,.175,.023,width*.89,.35,.02);
   hexFace(k,color,0,.175,.067,width*.842,.322,.068,0,true);
  });
 }
 // Place the sharing surface ahead of the lower tier, never over a hatch.
 const front=rear+step+depth/2,tableD=Math.min(.366,d/2-front-.05);
 const tableW=Math.min(.526,w*.327),tz=d/2-.027-tableD/2;
 const top=(seats[0][1]+seats[1][1])/2+.015;
 hex(k,reed,0,.009,tz,tableW-.07,.018,tableD-.046);
 for(const side of [-1,1])k.ply(ash,side*.068,top/2,tz,.018,top-.036,tableD-.098);
 k.ply(ink,0,top/2,tz-.044,.118,top-.037,.012);
 hex(k,paleAsh,0,top-.009,tz,tableW,.018,tableD);
 for(const side of [-1,1]){
  const x=side*.105,z=tz+(side===s?-.034:.012);
  hex(k,reed,x,top+.003,z,.121,.006,.105);
  teacup(k,x,top+.006,z,side===s?paper:ink,true);
 }
 k.data.seats=seats;k.data.hatches=hatches;k.data.table=[tableW,top,tableD];
 k.data.tableCenter=[0,top,tz];k.data.tier=[width,depth];
}

function matRack(k,x,w,d,h,base){
 const {ply,round,variant:i}=k;
 const shelf=.844+.036*(i%2),n=Math.min(4,Math.floor(w/.141));
 ply(ash,x,shelf-.009,0,w,.018,d-.058);
 for(let j=0;j<n;j++)for(const back of [0,1]){
  const u=x+w*((j+.5)/n-.5),z=d/2-.118-back*.151;
  const top=base+.572+k.random()*.051+.069*back;
  round(cloth[(j+2*back+i)%6],u,(base+top)/2,z,.063,top-base);
  for(const a of [.115,.463])round(back?ink:paper,u,base+a,z,.064,.023);
  round(ink,u,top+.001,z,.046,.002);
  round(ash,u,top+.002,z,.034,.002);
  round(ink,u,top+.003,z,.027,.002);
 }
 const levels=h>1.56?2:1;
 for(let row=0;row<levels;row++){
  const y=shelf+row*(h-.066-shelf)/levels;
  if(row)ply(ash,x,y-.009,0,w,.018,d-.058);
  const s=k.side*(row?1:-1),u=x+s*w*.184;
  linen(k,u,y,d/2-.168,w*.533,.214,4);
  if(!row)flask(k,x-s*w*.292,y,d/2-.101);
  else for(let j=0;j<2;j++)k.block(reed,x-s*w*.292,y+.057+.114*j,d/2-.155,
   Math.min(.13,w*.25),.113,.189,0,.043*j);
 }
 k.data.rolls=n*2;
}

function basket(k,x,y,z,w,d,h,color){
 k.soft(color,x,y+h/2,z,w,h,d);
 k.ply(ink,x,y+h-.018,z+d/2,w*.82,.01,.005);
 k.block(paper,x,y+h*.61,z+d/2+.004,.102,.037,.008);
 k.ply(ink,x,y+h*.61,z+d/2+.009,.064,.009,.003);
}

// Loop bands are suspended from pegs, clear of the roller and blocks.
function exercise(k,x,w,d,h,base){
 const z=-d/2+.105,n=w>.56?4:3;
 k.ply(ash,x,h-.1,z-.051,w,.084,.022);
 for(let i=0;i<n;i++){
  const u=x+w*((i+.5)/n-.5),v=h-.1,length=(h-.1-base-.225)*(.57+.36*k.random());
  const color=cloth[(k.variant+i)%6],half=.031;
  k.round(ink,u,v,z-.011,.012,.083,pi/2);
  for(const s of [-1,1]){
   k.ply(color,u+s*half,v-length/2,z,.007,length,.033);
   k.ply(color,u+s*half/2,v+.006,z,.037,.009,.033,0,0,-s*.426);
   k.ply(color,u+s*half/2,v-length-.006,z,.037,.009,.033,0,0,s*.426);
  }
  k.block(paper,u+half,v-.064,z,.01,.018,.036);
 }
 for(let j=0;j<2;j++)k.block(j?reed:ash,x-w*.259,base+.045+.09*j,d/2-.123,.175,.09,.133);
 k.round(cloth[k.variant],x+w*.21,base+.074,d/2-.122,.074,w*.45,0,pi/2);
 k.data.bands=n;
}

function teaTray(k,x,y){
 const glaze=[0x54776e,0xaa6549,0x557180,0xb78050,0x77865a,0x86635e][k.variant];
 k.at(x,y,-.021,k.side*.09,()=>{
  if(k.cells){
   hex(k,reed,0,.007,0,.43,.014,.243);
   hex(k,paper,0,.0155,0,.402,.003,.218,true);
  }else{
   k.block(reed,0,.007,0,.375,.014,.221);
   k.soft(paper,0,.0155,0,.35,.003,.196);
  }
  const u=k.side*.082;
  k.part('bathPitcher',glaze,u,.0885,-.009,.064,.143,.064);
  for(let j=0;j<3;j++)k.part('barrel',j===1?enamel:paper,-u,.023+j*.012,.011,.068,.012,.068);
  teacup(k,-u,.053,.011,paper,false);
 });
}

function sideboard(k,{w,h,d}){
 // One shared case, recessed plinth and a 24 mm ash top. Keep all of
 // the crockery inside the 160 mm allowance above the counter.
 const counter=Math.min(.72,h-.16),front=d/2-.008,inside=w/2-.026;
 const bottom=.122,top=counter-.024,y=(bottom+top)/2;
 k.ply(0x76513b,0,.052,0,w-.166,.104,d-.127);
 k.ply(ash,0,bottom-.009,0,w-.016,.018,d-.016);
 k.block(paleAsh,0,top+.012,0,w,.024,d);
 for(const s of [-1,1])k.ply(ash,s*(inside+.009),y,0,.018,top-bottom,d-.016);
 k.ply(reed,0,y,-front+.006,2*inside,top-bottom,.012);
 k.ply(ash,0,y,-.023,2*inside,.018,d-.086);
 // Two 18 mm leaves pass on separate tracks with 36 mm of overlap.
 const slides=[],width=inside+.015,height=top-bottom-.012,thickness=.018;
 for(const s of [-1,1]){
  const x=s*(inside-.021)/2,z=front-(s===k.side?.014:.036);
  const tint=s===k.side?paleAsh:0xd9bb90;
  for(const a of [-1,1])k.ply(0x71503a,0,y+a*(height/2+.003),z,2*inside,.006,.02);
  // Four boards surround a finger recess. Its floor sits 16 mm behind
  // the face, so neither pull projects into the other leaf's path.
  const pullX=x+s*(width/2-.059),slot=.026,span=.116;
  for(const a of [-1,1]){
   const strip=width/2+a*(x-pullX)-slot/2;
   k.ply(tint,pullX+a*(strip+slot)/2,y,z,strip,height,thickness);
   k.ply(tint,pullX,y+a*(height+span)/4,z,slot,(height-span)/2,thickness);
  }
  k.ply(ink,pullX,y,z-.008,slot,span,.002);
  slides.push({x,y,z,w:width,h:height,d:thickness,pullX});
 }
 teaTray(k,k.side*w*.226,counter);
 k.data.counter=counter;k.data.slides=slides;
}

function storage(k,{w,h,d}){
 const s=k.side;
 const a=w*.494,b=w-a-.006,x=s*(w-a)/2,other=-s*(w-b)/2;
 const low=k.cells?h-.155-.048*(k.variant%3):h,seat=.346;
 // The shorter bay carries exercise equipment and the tall one takes full-size rolls.
 for(const [u,width,height,base] of [[x,a,h,.074],[other,b,low,seat]]){
  k.ply(ink,u,.028,0,width-.05,.056,d-.067);
  k.ply(ash,u,.065,0,width,.018,d-.018);
  k.ply(ash,u,height-.009,0,width,.018,d-.018);
  for(const sign of [-1,1])k.ply(ash,u+sign*(width/2-.009),(height+.056)/2,0,.018,height-.092,d-.018);
  k.ply(reed,u,(height+.056)/2,-d/2+.015,width-.036,height-.092,.012);
  if(base>.074){
   k.ply(ash,u,base-.009,0,width-.036,.018,d-.044);
   for(const side of [-1,1])basket(k,u+side*(width-.036)/4,.074,d/2-.191,
    (width-.036)/2-.016,.296,.236,cloth[(k.variant+(side>0?1:0))%6]);
  }
 }
 k.ply(light,other,low-.023,d/2-.061,b-.085,.01,.014,0,0,0,'glow');
 matRack(k,x,a-.036,d,h,.074);
 exercise(k,other,b-.036,d,low,seat);
 k.data.levels=[seat,low,h];
}

// Keep the saved-project key "tea" and the solver's front (+Z).
export function retreatModule(item){
 const k=workshop(item);
 let mat;
 if(item.kind==='wall'&&item.purpose==='tea')sideboard(k,item);
 else if(item.kind==='wall')storage(k,item);
 else if(item.purpose==='yoga')mat=yogaStation(k,item);
 else if(k.cells)lounge(k,item);
 else floorPair(k,item);
 const group=plyFinish(k.build());
 if(mat)group.add(mat);
 group.userData=k.data;group.updateMatrixWorld(true);
 return group;
}
