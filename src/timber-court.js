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
export function apron(b,ring,half,front,wing,stepWidth){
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
 block(b,0,front-.04,2*half,.08,-.18,.14,'base','Торец общего настила');
 stairs(b,stepWidth,front);
 return area;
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
 block(b,x,z,.41,.41,.34,.025,'dark','Грунт');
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
