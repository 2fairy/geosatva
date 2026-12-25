import {clip} from './room-envelope.js';
import {localAssembly,buildHexa,up,pile,bearer,floor,supportTop} from './timber-hexa.js';
import {stairs,apron,screen,sleepingPlace,planter,courtSliders,deckSeats} from './timber-court.js';

const eave=2.52, ridge=2.86, lintel=2.21, jamb=.94;
const zFace=[0,0,1];
// The final point is a shared jamb or corner. Preserve that exact node even
// at fractional lengths so it cannot acquire a second, coincident post.
const positions=(a,d,n)=>Array.from({length:n+1},(_,i)=>i===n?d:a+(d-a)*i/n);
const spans=xs=>xs.slice(1).map((x,i)=>[xs[i],x]);
const path=(name,x,z,u,v,width=1,height=2.1)=>({name,from:[x,floor,z],to:[u,floor,v],width,height});
const flat=(x,u,z,v,y=0)=>[[x,y,z],[u,y,z],[u,y,v],[x,y,v]];
const post=(b,x,z,lo,hi,w,d,kind,name)=>b.beam([x,lo,z],[x,hi,z],w,d,kind,name,zFace);
const rail=(b,x,u,z,y,w,h,kind,name)=>b.beam([x,y,z],[u,y,z],w,h,kind,name);

// The common plane contains one return around a real opening. Add the
// pieces of the gable that lie outside the polygon of the dome separately.
// Only hull edges above the low belt can meet the roof of the extension.
function connection(b,profile,half){
 const ring=profile.map(([,y,z])=>[0,y,z]);
 const cover=(p,kind,name,sign=1)=>b.panel(p,kind,name,{normal:[sign,0,0]});
 for(const sign of [-1,1]){
  const cheek=clip(ring,2,sign*jamb,sign);
  const reach=Math.max(...cheek.map(q=>q[2]*sign));
  let first;
  for(const [a,d] of spans(positions(jamb,reach,Math.ceil((reach-jamb)/.165)))){
   const board=cover(clip(clip(cheek,2,sign*a,sign),2,sign*d,-sign),'siding','Доска у среза');
   if(first)board.skipLining=true;
   else first=board;
  }
  // Scribe one sheet to the cut dome, not one return per facade board.
  // The posts sit on the extension side and the cut ribs on the dome side.
  const at=x=>cheek.map(([,y,z])=>[x,y,Math.abs(Math.abs(z)-jamb)<1e-6?sign*(jamb-.006):z]);
  b.finishFace(first,{p:at(-.144),n:[-1,0,0]});
  const back=clip(at(.012),2,sign*half,-sign);
  b.finishFace(first,{p:back,n:[1,0,0]});
  const face=(x,z)=>[x,0,sign*z];
  const strip=(a,d)=>[a,d,[d[0],lintel,d[2]],[a[0],lintel,a[2]]];
  b.finishFace(first,{p:strip(face(-.144,jamb-.006),face(.16,jamb-.006)),n:[0,0,-sign],join:false});
  b.finishFace(first,{p:strip(face(.16,jamb-.006),face(.16,jamb+.108)),n:[1,0,0],join:false});
  b.finishFace(first,{p:strip(face(.16,jamb+.108),face(.012,jamb+.108)),n:[0,0,sign],join:false});
  post(b,.084,sign*(jamb+.052),0,lintel,.144,.104,'portal','Стойка стыка');
 }
 const pane=clip(clip(clip(ring,2,-jamb,1),2,jamb,-1),1,lintel,1);
 const transom=cover(pane,'glass','Фрамуга над переходом');
 const at=(x,low,inset)=>pane.map(([,y,z])=>[x,y===lintel?low:y-inset,z*(jamb-inset)/jamb]);
 for(const x of [-.144,.16])b.finishFace(transom,{p:at(x,lintel,0),lip:at(x,lintel+.148,.05),
  stop:at(0,lintel+.144,.046),n:[Math.sign(x),0,0]});
 b.finishFace(transom,{p:flat(-.144,.16,-jamb,jamb,lintel-.004),n:[0,-1,0],kind:'interior_joint'});
 b.beam([.084,lintel+.07,-jamb-.104],[.084,lintel+.07,jamb+.104],.144,.14,'portal','Перемычка стыка');
 let gable=[[0,0,-half],[0,0,half],[0,eave,half],[0,ridge,0],[0,eave,-half]];
 for(const [i,[,y,z]] of ring.entries()){
  const [,h,v]=ring.at(i-1);
  if(Math.max(h,y)<1.5)continue;
  const side=([,u,w])=>(z-v)*(u-h)-(y-h)*(w-v);
  const split=sgn=>{
   const out=[];
   for(const [j,a] of gable.entries()){
    const d=gable.at(j-1),s=side(d)*sgn,t=side(a)*sgn;
    if(s*t<0)out.push(d.map((q,k)=>q+(a[k]-q)*s/(s-t)));
    if(t>=0)out.push(a);
   }
   return out;
  };
  const exposed=split(-1);
  if(exposed.length>=3)cover(exposed,'siding','Щека у ската',-1);
  gable=split(1);
 }
}

// All straight facades use coordinates along the sill, with +Z outward.
// Leave the opening clear. Its bevels step back to the inner jamb line.
function wall(b,length,{door,solid=false,sill=.44,ends=false,sliders}={}){
 const lo=ends?.12:0,hi=length-lo;
 const a=door===undefined?hi:door-.65,d=door===undefined?hi:door+.65;
 const split=(u,v)=>positions(u,v,Math.max(1,Math.ceil((v-u)/1.16)));
 const quad=(u,v,y,h,z)=>[[u,y,z],[v,y,z],[v,h,z],[u,h,z]];
 const board=(u,v,y,h,kind,name)=>b.panel(quad(u,v,y,h,0),kind,name,{normal:zFace});
 const n=[0,0,-1],depth=.124;
 const lining=(part,u,v,y,h)=>b.finishFace(part,{p:quad(u,v,y,h,-depth),n});
 function window(part,u,v,y,h,l,r,base,cap){
  b.finishFace(part,{n,p:quad(u,v,y,h,-depth),lip:quad(u+l,v-r,base,cap,-depth),
   stop:quad(u+l,v-r,base,cap,-.002)});
 }
 const opening=sliders&&courtSliders(b,lo,hi,sliders);
 const bays=sliders?[]:[...spans(split(lo,a)),...spans(split(d,hi))].filter(([u,v])=>v-u>1e-6);
 const uprights=new Set();
 for(const [u,v] of bays){
  const closed=solid===true||typeof solid==='function'&&solid((u+v)/2);
  const top=closed?2.23:sill;
  let first;
  for(const [l,r] of spans(positions(u,v,Math.ceil((v-u)/.145)))){
   const piece=board(l,r,0,top,'siding','Вертикальная доска фасада');
   if(first)piece.skipLining=true;
   else first=piece;
  }
  lining(first,u,v,0,top);
  const l=u===lo?ends?0:.12:u===d?0:.042;
  const r=v===hi?ends?0:.12:v===a?0:.042;
  if(!closed){
   const pane=board(u,v,sill,2.23,'glass','Окно до ригеля');
   window(pane,u,v,sill,2.23,l+.009,r+.009,sill+.04,2.22);
   rail(b,u+l,v-r,-.042,sill,.082,.065,'dark','Подоконная рама');
  }
  if(!ends){
   const frieze=board(u,v,2.23,eave,closed?'siding':'glass',closed?'Фриз':'Верхнее окно');
   if(closed)lining(frieze,u,v,2.23,eave);
   else window(frieze,u,v,2.23,eave,.012,.012,2.373,eave-.012);
  }
  for(const x of [u,v])if(x>lo&&x<hi&&x!==a&&x!==d)uprights.add(x);
 }
 for(const x of uprights)post(b,x,-.06,0,2.23,.084,.12,'wood','Стойка витража');
 if(!ends){
  for(const x of [.06,length-.06])post(b,x,-.06,0,2.23,.12,.12,'wood','Угловая стойка');
  rail(b,0,length,-.06,2.3,.12,.14,'wood','Продольная обвязка');
 }else{
  rail(b,lo,hi,-.06,2.3,.12,.14,'wood','Торцевая обвязка');
  for(const s of [-1,1]){
   const x=s>0?length:0;
   const frame=(u,y,v,w,z)=>[[u,y,z],[length/2,y,z],[length/2,v,z],[u,w,z]];
   const gable=b.panel(frame(x,2.23,ridge,eave,0),'glass','Фронтон',{normal:zFace});
   b.finishFace(gable,{n,p:frame(x,2.23,ridge,eave,-depth),lip:frame(x-s*.126,2.376,ridge-.176,eave-.09,-depth),
    stop:frame(x-s*.126,2.376,ridge-.14,eave-.07,-.002)});
   const end=b.panel(quad(x,x-s*lo,0,2.23,0),'siding','Торец стойки',{normal:zFace});
   end.skipLining=true;
  }
 }
 if(door===undefined)return opening;
 if(!ends)window(board(a,d,2.23,eave,'glass','Фрамуга входа'),a,d,2.23,eave,.012,.012,2.373,eave-.012);
 for(const s of [-1,1]){
  const x=door+s*.65,u=door+s*.54;
  b.panel([[x,0,0],[u,0,-.116],[u,2.13,-.116],[x,2.23,0]],'trim','Скошенный откос',{normal:[-s,0,1]});
  post(b,u+s*.04,-.174,0,2.13,.08,.116,'portal','Косяк входа');
  post(b,u-s*.013,-.181,0,2.13,.026,.072,'dark','Упор створки');
 }
 b.panel([[a,2.23,0],[d,2.23,0],[door+.54,2.13,-.116],[door-.54,2.13,-.116]],'trim','Верхний откос',{normal:[0,-1,1]});
 rail(b,door-.62,door+.62,-.174,2.18,.116,.10,'portal','Притолока входа');
}

function roof(b,length,half,freeStart,freeEnd){
 const z=half+.22,drop=(ridge-eave)/half,low=eave-.22*drop;
 const offset=.063*Math.hypot(1,drop);
 const lo=freeStart?-.24:0,hi=freeEnd?length+.24:length;
 const seams=positions(lo,hi,Math.ceil((hi-lo)/.86));
 const trusses=positions(.068,length-.068,Math.ceil(length/1.26));
 for(const side of [-1,1]){
  const n=[0,1,side*drop];
  for(const [u,v] of spans(seams)){
   const sheet=b.panel([[u,ridge,0],[u,low,z*side],[v,low,z*side],[v,ridge,0]],'metal','Карта ската',{normal:n});
   // Stop at the actual wall, leaving the drip edge and overhang outside.
   // The ridge beam drops by 154 mm plus the bearing on the two pitches.
   const a=Math.max(0,u),d=Math.min(length,v),top=ridge-.162-.06*drop;
   const edge=eave-.139;
   b.finishFace(sheet,{p:[[a,top,0],[a,edge,half*side],[d,edge,half*side],[d,top,0]],n:[0,-1,-side*drop]});
   // The transom looks into the exposed end of the roof sandwich.
   // Close that return without covering any of the glass below it.
   for(const x of [a===0&&!freeStart?-.003:null,d===length&&!freeEnd?length+.003:null]){
    if(x===null)continue;
    b.finishFace(sheet,{p:[[x,top,0],[x,edge,half*side],[x,eave,half*side],[x,ridge,0]],n:[x<0?-1:1,0,0]});
   }
   b.panel([[u,low,z*side],[v,low,z*side],[v,low-.045,z*side],[u,low-.045,z*side]],'metal','Капельник',{normal:[0,0,side]});
  }
  for(const x of trusses){
   b.beam([x,ridge-.04*drop-offset,side*.04],[x,low-offset,side*z],.1,.126,'wood','Стропило',n);
   // The sloped underside bears on a shaped seat, flush with the flat
   // wall plate over its full depth. Keep the rafter top on the sheet.
   const heel=eave-2*offset;
   b.panel([[x+.05,2.37,side*half],[x+.05,heel,side*half],
    [x+.05,heel+.12*drop,side*(half-.12)],[x+.05,2.37,side*(half-.12)]],
    'trim','Опорный клин стропила',{normal:[1,0,0],thickness:.1});
  }
  rail(b,lo,hi,side*(z+.025),low-.06,.05,.06,'steel','Кромка желоба');
  for(const x of [freeStart?lo+.037:null,freeEnd?hi-.037:null])if(x!==null){
   b.beam([x,ridge-.064,0],[x,low-.064,side*z],.074,.12,'portal','Торец свеса',n);
  }
 }
 rail(b,freeStart?lo+.074:lo,freeEnd?hi-.074:hi,0,ridge-.077-.06*drop,.12,.154,'wood','Коньковый прогон');
}

function rectangularFloor(b,length,half,freeStart,freeEnd,track=false){
 const end=track?length-.124:length;
 b.panel(flat(0,end,-half,half),'floor','Настил вставки',{normal:up});
 // A flush track replaces the end of the floor between the corner posts.
 if(track)for(const z of [-half,half-.12])
  b.panel(flat(end,length,z,z+.12),'floor','Настил под стойкой',{normal:up});
 const first=freeStart?.066:0,last=freeEnd?length-.066:length;
 const xs=positions(first,last,Math.ceil((last-first)/2.2));
 const zs=[-half+.066,0,half-.066];
 for(const x of xs){
  if(x===0||x===length)continue;
  bearer(b,x,-half,x,half);
  for(const z of zs)pile(b,x,z);
 }
 for(const [u,v] of spans(xs))for(const z of zs)bearer(b,u+(u===0?.07:.066),z,v-(v===length?.07:.066),z);
}

// Broad shallow terraces share the same finished-floor datum. Short steel
// feet sit underneath each course, clear of the main rim and the door.
function landing(b,width,depth,steps=true){
 const hw=width/2;
 const xs=positions(-hw+.16,hw-.16,Math.ceil((width-.32)/2.2));
 const courses=positions(0,depth,Math.ceil(depth/.15));
 for(const [a,d] of spans(courses))rail(b,-hw,hw,(a+d)/2,-.02,d-a-.004,.04,'deck','Доска террасы');
 for(const x of xs){
  bearer(b,x,.105,x,depth-.08,'Лага террасы');
  for(const z of [.20,depth-.18])pile(b,x,z);
 }
 rail(b,-hw,hw,depth-.04,-.109,.08,.138,'base','Лобовая доска');
 if(steps)stairs(b,width,depth);
}

function counter(b,length,depth){
 rail(b,0,length,0,.733,depth,.054,'furniture','Столешница у окна');
 for(const x of [.10,length-.10])post(b,x,0,0,.706,.066,depth-.08,'furniture','Опора столешницы');
 for(const x of [length*.25,length*.75]){
  const z=depth/2+.24;
  rail(b,x-.19,x+.19,z,.435,.38,.06,'fabric','Сиденье у окна');
  for(const s of [-1,1])post(b,x+s*.125,z,0,.405,.045,.29,'furniture','Ножка сиденья');
 }
}
function bench(b,length){
 rail(b,0,length,0,.175,.365,.35,'furniture','Ящик скамьи');
 rail(b,-.014,length+.014,0,.395,.40,.09,'linen','Подушка скамьи');
}

// The catalogue cut intersects nine HD6 or eleven HD5 cells. Moving it
// 50 mm inward from the area study avoids stubs lost to the end mitres.
function paired(b,length){
 const cut=2.5,half=1.8,edge=length/2,door=edge-.87,openings=[],domes=[];
 for(const sign of [-1,1]){
  const x=-sign*(cut+edge),joint=-sign*edge;
  const dome=buildHexa(localAssembly(b,x,0,sign),'hd5',[cut]);
  connection(localAssembly(b,joint,0,sign),dome.profiles[0],half);
  domes.push({x,z:0,r:cut,sign,area:dome.area,trimmed:dome.trimmed});
  openings.push(path(sign>0?'Левый портал':'Правый портал',joint-sign,0,joint+sign*.20,0,1.8));
 }
 const room=localAssembly(b,-edge);
 rectangularFloor(room,length,half,false,false);
 roof(room,length,half,false,false);
 for(const side of [-1,1]){
  wall(localAssembly(room,0,half*side,1,side),length,{door:length-.87,sill:.36});
  landing(localAssembly(b,0,half*side,1,side),length-.24,side>0?1.12:1.75,side>0);
 }
 const furniture=Math.min(1.7,length-1.62);
 counter(localAssembly(b,-edge+.16,-1.38),furniture,.50);
 bench(localAssembly(b,-edge+.16,1.34),furniture);
 openings.push(path('Сквозной путь между куполами',-edge-1.7,0,edge+1.7,0,1.2),
  path('Вход и выход на террасу',door,half+.93,door,-half-1.45));
 return {cut,domes,openings,insertWidth:2*half,insertArea:length*2*half,counterLength:furniture,
  terraceArea:(length-.24)*1.75};
}

function single(b,{length,profile,interior,pack,extra}){
 const exit=profile==='fine',desk=!exit&&interior==='work'&&!pack&&!extra&&length>=1.7;
 const cut=2.9,half=1.2,tip=cut+length;
 const dome=buildHexa(b,'hd6',[cut]);
 const room=localAssembly(b,cut);
 connection(room,dome.profiles[0],half);
 rectangularFloor(room,length,half,false,true);
 roof(room,length,half,false,true);
 for(const s of [-1,1])wall(localAssembly(room,0,half*s,1,s),length,{sill:.59});
 wall(localAssembly(b,tip,-half,1,1,true),half*2,{ends:true,door:exit?half:undefined,sill:.55});
 apron(b,dome.ring,1.825,dome.front+1.12,0,3.55);
 const openings=[path('Вход в HD6',0,dome.front+1,0,1.8),path('Портал эркера',cut-.85,0,cut+.18,0,1.8)];
 if(exit){
  landing(localAssembly(b,tip,0,1,1,true),3.2,1.6);
  openings.push(path('Выход на террасу',tip-.95,0,tip+1.5,0));
 }else if(!desk)counter(localAssembly(b,tip-.47,-.81,1,-1,true),1.62,.56);
 return {cut,domes:[{x:0,z:0,r:cut,sign:1,area:dome.area,trimmed:dome.trimmed}],openings,
  insertWidth:2*half,insertArea:length*2*half,counterLength:exit||desk?0:1.62,terraceArea:exit?3.2*1.6:0,
  deskAt:desk?tip-.98:null};
}

// In the first plan the long axis continues through the two cut planes.
// In the second the same frames turn 90° and acquire their own back walls.
// Both wings open directly onto the shared open-air deck in either plan.
function branches(b,{length,type,sliders,season}){
 const court=type==='court',opened=sliders==='auto'?season==='summer':sliders==='open';
 const cut=2.9,half=1.65,side=2.75,back=3.32;
 const dome=buildHexa(b,'hd6',court?[]:[-cut,cut]);
 const tip=cut+length,front=court?back+length:4.66;
 const width=court?side:tip;
 const sunDeck=court?{half:side+2*half,back:front,front:front+2.4,opened}:null;
 const edge=sunDeck?.front??front;
 const terraceArea=apron(b,dome.ring,width,edge,court?0:half,court?3.7:5.45,sunDeck);
 const openings=[path('Вход в общий зал',0,edge-.05,0,1.9)];
 for(const sign of [-1,1]){
  const bedroom=sign>0;
  const door=bedroom?.84:length-1.28;
  const room=court?localAssembly(b,sign*(side+half),back,1,-sign,true):localAssembly(b,sign*cut,0,sign);
  rectangularFloor(room,length,half,court,true,court&&!bedroom);
  roof(room,length,half,court,true);
  wall(localAssembly(room,0,half),length,{door,sill:bedroom?.76:.38});
  wall(localAssembly(room,0,-half,1,-1),length,{solid:bedroom||((x)=>x>length*.58),sill:.73});
  const opening=wall(localAssembly(room,length,-half,1,1,true),half*2,{ends:true,solid:bedroom?(v=>v<half):false,
   sill:.46,sliders:court?{bedroom,opened}:null});
  if(court){
   if(!bedroom){
    sunDeck.clear=opening.clear;
    sunDeck.exit=-sunDeck.half+opening.axis;
    if(opened)openings.push(path('Сквозной выход на летнюю террасу',sunDeck.exit,front-.55,sunDeck.exit,front+1.2,opening.clear));
   }
   wall(localAssembly(room,0,-half,1,-1,true),half*2,{ends:true,solid:true});
  }else{
   connection(room,dome.profiles[bedroom?1:0],half);
   openings.push(path(bedroom?'Переход в спальню':'Переход в прихожую',sign*(cut-.84),0,sign*(cut+.2),0,1.8));
  }
  if(bedroom){
   sleepingPlace(room,length,half);
   screen(room,length,half);
  }else{
   counter(localAssembly(room,.24,-half+.44),Math.min(1.7,length-1.6),.5);
   bench(localAssembly(room,length-1.16,-half+.42),.94);
  }
  const name=bedroom?'Вход в спальню':'Вход в прихожую';
  const x=sign*(cut+door);
  openings.push(court?path(name,0,back+door,sign*(side+half),back+door):path(name,x,front-.15,x,0));
 }
 if(!court)openings.push(path('Путь по террасе',-tip+1.28,4,cut+.84,4,1.16));
 for(const s of [-1,1])planter(b,s*(width-.42),front-.45);
 const yard=court?{courtWidth:2*side,clearWidth:3.72,clearLength:front-4.22}:null;
 if(court){
  deckSeats(b,sunDeck);
  yard.sunDeck=sunDeck;
  yard.clearLength=edge-4.22;
  openings.push(path('Свободный центр двора',0,4.18,0,edge-.04,yard.clearWidth),
   path('Вдоль террасы',-5.22,front+1.2,5.22,front+1.2,1.65));
 }
 return {cut:court?null:cut,domes:[{x:0,z:0,r:court?null:cut,area:dome.area,trimmed:dome.trimmed}],
  openings,insertWidth:2*half,insertArea:4*length*half,terraceArea,openAir:court,...yard};
}

export function buildBay(c,assembly){
 const b=localAssembly(assembly,0,0,1,1,false,floor);
 const plan=c.type==='bridge'?paired(b,c.length):c.type==='bay'?single(b,c):
  branches(b,c);
 return {floor,threshold:floor,supportTop,...plan};
}
