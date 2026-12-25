import {bearer,pile,up,floor} from './timber-hexa.js';

const steps=(a,d,n)=>Array.from({length:n+1},(_,i)=>a+(d-a)*i/n);
const block=(b,x,z,w,d,y,h,kind,name)=>b.beam([x-w/2,y+h/2,z],[x+w/2,y+h/2,z],d,h,kind,name);
const plank=(b,x,z,w,d,y,h,name)=>block(b,x,z,w,d,y,h,'deck',name);

export function stairs(b,width,z,offset=0){
 const n=Math.max(1,Math.ceil((width-.32)/2.2));
 const feet=steps(offset-width/2+.16,offset+width/2-.16,n);
 for(const i of [1,2]){
  const center=z+.37*(i-.5),y=-i*.12,reach=width+.17*i;
  for(const dz of [-.0925,.0925])plank(b,offset,center+dz,reach,.181,y-.048,.048,'Террасная ступень');
  for(const x of feet)b.beam([x,-floor,center],[x,y-.048,center],.124,.29,'steel','Опора ступени');
 }
}

// Trace the real south rim all the way to each threshold. Each run of
// boards terminates on one straight chord, including the angled returns.
export function apron(b,ring,half,front,wing,stepWidth,sunDeck){
 const vertices=ring.filter(([,y,z])=>z>0).sort((a,d)=>a[0]-d[0]);
 const runs=[];
 for(const [i,p] of vertices.entries()){
  if(!i)continue;
  const [x,,z]=vertices[i-1],[u,,v]=p;
  const a=Math.max(x,-half),d=Math.min(u,half);
  if(d-a<.00001)continue;
  runs.push({a,d,back:t=>z+(t-x)*(v-z)/(u-x)});
 }
 if(wing){
  const reach=vertices.at(-1)[0];
  runs.push({a:-half,d:-reach,back:()=>wing},{a:reach,d:half,back:()=>wing});
 }
 if(sunDeck){
  runs.push({a:-sunDeck.half,d:-half,back:()=>sunDeck.back},
   {a:half,d:sunDeck.half,back:()=>sunDeck.back});
 }
 let area=0;
 for(const {a,d,back} of runs){
  area+=(d-a)*(front-(back(a)+back(d))/2);
  const boards=steps(a,d,Math.ceil((d-a)/.148));
  for(let i=1;i<boards.length;i++){
   const x=boards[i-1]+.002,u=boards[i]-.002;
   b.panel([[x,0,back(x)],[u,0,back(u)],[u,0,front],[x,0,front]],'deck','Доска общего настила',{normal:up,thickness:.04});
  }
  const spans=Math.ceil((d-a)/1.44);
  for(let j=0;j<spans;j++){
   const x=a+(j+.5)*(d-a)/spans,slope=(back(d)-back(a))/(d-a);
   const start=Math.max(back(x-.07),back(x+.07))+.071*Math.hypot(1,slope);
   if(front-start<.39)continue;
   bearer(b,x,start,x,front-.08,'Лага общего настила');
   const supports=steps(start+.09,front-.175,Math.ceil((front-start)/2.3));
   for(const z of supports)pile(b,x,z);
  }
 }
 block(b,0,front-.04,2*(sunDeck?.half??half),.08,-.18,.14,'base','Торец общего настила');
 stairs(b,stepWidth,front);
 return area;
}

// The same three-track frame fits both ends. Two moving leaves stack
// behind the fixed light. On the bedroom side a high sill protects the
// head of the bed and a short screen filters the view from the deck.
export function courtSliders(b,lo,hi,{bedroom,opened}){
 const length=hi-lo,mid=(lo+hi)/2,base=bedroom?.76:0;
 const profile=(x,z,w,d,y,h,name)=>block(b,x,z,w,d,y,h,'dark',name);
 const face=(a,c,y,h,z)=>[[a,y,z],[c,y,z],[c,h,z],[a,h,z]];
 if(bedroom){
  const xs=steps(lo,hi,Math.ceil(length/.145));
  for(let i=1;i<xs.length;i++){
   const board=b.panel(face(xs[i-1],xs[i],0,base,0),'siding','Доска под окном',{normal:[0,0,1]});
   if(i===1)b.finishFace(board,{p:face(lo,hi,0,base,-.124),n:[0,0,-1]});
   else board.skipLining=true;
  }
  profile(mid,-.062,length,.124,base-.034,.034,'Подоконник раздвижного окна');
 }else{
  const rail=b.panel([[lo,0,0],[hi,0,0],[hi,0,-.124],[lo,0,-.124]],'floor','Утопленная направляющая',{normal:up});
  rail.finish='dark';
 }
 const jamb=.033,left=lo+jamb,right=hi-jamb,top=2.19;
 profile(mid,-.062,length,.124,top,2.23-top,'Верхняя направляющая');
 for(const x of [lo+jamb/2,hi-jamb/2])profile(x,-.062,jamb,.124,base,top-base,'Боковая рама витража');
 const pitch=(right-left-jamb)/3,width=pitch+jamb,low=base+.004;
 for(let i=0;i<3;i++){
  const a=left+i*(opened?.026:pitch),d=a+width,z=-.019-i*.041;
  const pane=b.panel(face(a+jamb,d-jamb,low+jamb,top-jamb,z+.004),'glass',
   i?'Сдвижное стекло террасы':'Неподвижное стекло террасы',{normal:[0,0,1],thickness:.008,rim:false});
  pane.skipLining=true;
  for(const x of [a+jamb/2,d-jamb/2])profile(x,z,jamb,.032,low,top-low,'Стойка створки');
  for(const y of [low,top-jamb])profile((a+d)/2,z,pitch-jamb,.032,y,jamb,'Обвязка створки');
  if(i===2){
   const x=d-jamb/2;
   for(const y of [.94,1.18])profile(x,z-.034,.02,.036,y,.015,'Крепление скобы');
   profile(x,z-.06,.02,.016,.915,.305,'Скоба раздвижного окна');
  }
 }
 if(bedroom){
  const end=left+width+.087;
  for(const y of [.805,2.16])block(b,(lo+end)/2,.019,end-lo,.038,y,.04,'portal','Рейка экрана окна');
  for(const x of steps(lo+.035,end-.035,8))
   b.beam([x,.744,.065],[x,2.284,.065],.041,.054,'wood','Ламель окна спальни',[0,0,1]);
 }
 return {clear:opened?right-left-width-.052:0,height:top-base,axis:(left+width+.052+right)/2};
}

// Repeated slatted seats leave the centre of the summer deck free.
export function deckSeats(b,{half,front,back}){
 const z=(front+back)/2;
 for(const side of [-1,1]){
  const x=side*(half-.36);
  for(const dx of [-.146,0,.146]){
   b.beam([x+dx,.421,z-.88],[x+dx,.421,z+.88],.139,.048,'furniture','Доска садовой скамьи');
  }
  for(const dz of [-.68,.68]){
   block(b,x,z+dz,.42,.046,.362,.035,'dark','Опора садовой скамьи').interior=true;
   for(const dx of [-.17,.17])block(b,x+dx,z+dz,.034,.046,0,.362,'dark','Нога садовой скамьи').interior=true;
  }
 }
}

export function sleepingPlace(b,length,half){
 const x=length-.89,z=-half+1.24;
 block(b,x,z,1.42,2.04,0,.24,'furniture','Основание кровати');
 block(b,x,z,1.4,2,.24,.21,'linen','Матрас');
 block(b,x,z+.55,1.408,.85,.45,.042,'fabric','Покрывало');
 for(const dx of [-.35,.35])block(b,x+dx,z-.70,.59,.36,.45,.105,'linen','Подушка');
 block(b,x,z-1.065,1.42,.09,0,.87,'furniture','Изголовье');
}

// An exterior timber screen covers only the private part of a glazed bay.
// Offset the door on the opposite wing so there is no straight sight line
// between the two doorways and the sleeping place.
export function screen(b,length,half){
 const begin=Math.max(1.7,length-1.72),end=length-.12;
 for(const y of [.22,2.21])block(b,(begin+end)/2,half+.028,end-begin,.056,y,.065,'portal','Ригель экрана');
 const count=Math.ceil((end-begin)/.145);
 for(const x of steps(begin+.035,end-.035,count-1)){
  b.beam([x,.11,half+.102],[x,2.36,half+.102],.06,.092,'wood','Ламель спальни');
 }
}

export function planter(b,x,z){
 block(b,x,z,.45,.45,0,.34,'furniture','Кашпо');
 block(b,x,z,.41,.41,.34,.025,'dark','Грунт').interior=true;
 for(let i=0;i<13;i++){
  const t=i*2.4,r=.20+.105*Math.sin(i*1.16),s=Math.sin(t),c=Math.cos(t);
  const root=[x+.04*c,.365,z+.04*s],tip=[x+r*c,.76+.14*Math.cos(i*1.16),z+r*s];
  const mid=[x+.44*r*c,.64,z+.44*r*s];
  for(const sign of [-1,1]){
   const edge=[mid[0]+sign*.052*s,mid[1]-.02,mid[2]-sign*.052*c];
   for(const end of [root,tip])b.panel([mid,edge,end],'plant','Лист',{normal:up});
  }
 }
}
