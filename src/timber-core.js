// Centred vehicle bay, enclosed stair arrival and a balcony on the living level.
// All dimensions are finished design coordinates in metres (Y up).
import {raisedGate} from './timber-lookout-entrance.js';
import {buildHexa,localAssembly} from './timber-hexa.js';
import {footprint,loftShaft} from './timber-lookout-plan.js';
const up=[0,1,0];
export function garageCore(b,h){
 const top=h-.27,gate=2.36,rz=-3.405;
 const wall=(axis,pos,a,d,y,v,kind,name,t=.12,sign=1)=>{
  const p=(s,k)=>axis==='x'?[pos,k,s]:[s,k,pos];
  return b.panel([p(a,y),p(d,y),p(d,v),p(a,v)],kind,name,{normal:axis==='x'?[sign,0,0]:[0,0,sign],thickness:t});
 };
 const pad=(a,d,c,e)=>b.panel([[a,0,c],[d,0,c],[d,0,e],[a,0,e]],'concrete','Плита гаража',{normal:up,thickness:.13});
 pad(-3.21,1.14,-3.63,-3.47);pad(-3.21,1.14,-3.34,1.78);
 pad(-3.21,-.235,-3.47,-3.34);pad(-.025,1.14,-3.47,-3.34);
 for(const x of [-3.13,-1.9,1.06])for(const z of [-3.55,1.7])
  b.beam([x,0,z],[x,top,z],.16,.16,'base','Стойка гаражного ядра');
 wall('x',1.14,-3.47,1.62,0,top,'plaster','Стена гаража');
 wall('x',-1.82,-3.47,1.62,0,top,'plaster','Стена мастерской');
 wall('x',-3.21,-3.47,1.62,0,top,'plaster','Боковая стена',.12,-1);
 wall('z',-3.63,-3.21,1.14,0,top,'plaster','Задняя стена',.16,-1);
 wall('z',1.78,-3.21,-3.05,0,top,'plaster','Простенок');
 wall('z',1.78,-2.2,-1.82,0,top,'plaster','Простенок');
 wall('z',1.78,-3.05,-2.2,2.1,top,'plaster','Над дверью');
 wall('z',1.73,-3.05,-2.2,0,2.1,'door','Дверь мастерской',.04);
 raisedGate(b,-1.82,.98,gate,top);
 wall('z',1.792,.98,1.14,0,top,'plaster','Правый простенок',.012);
 wall('z',1.78,-1.82,.98,gate,top,'plaster','Над воротами');
 b.beam([-1.82,gate+.09,1.54],[.98,gate+.09,1.54],.16,.18,'base','Ригель ворот');
 // Riser is at the back, beyond the marked vehicle envelope.
 for(const [x,w,k] of [[-.186,.068,'water'],[-.089,.09,'steel']]){
  b.beam([x,-.4,-3.7],[x,-.4,rz-w/2],w,w,k,'Подвод под гаражом').service=true;
  b.beam([x,-.4-w/2,rz],[x,2.46-w/2,rz],w,w,k,'Стояк').service=true;
  b.beam([x,2.46,rz-w/2],[x,2.46,-2.835+w/2],w,w,k,'Отвод').service=true;
  b.beam([x,2.46+w/2,-2.835],[x,h+1.1,-2.835],w,w,k,'Подача к санузлу').service=true;
 }
 return {garageArea:4.35*5.41,garageWidth:2.8,garageHeight:gate,riser:[-.13,rz],
  driveArea:2.8*2.12,rooms:{parking:2.8*5.09,workshop:1.11*5.09,boiler:0},
  openings:[{name:'Подъезд к воротам',from:[-.42,0,5.4],to:[-.42,0,1.81],width:2.8,height:gate},
   {name:'Место автомобиля',from:[-.42,.005,1.475],to:[-.42,.005,-3.325],width:2.4,height:2.14},
   {name:'К лестнице',from:[1.84,0,4],to:[1.84,0,0],width:1,height:2.2}]};
}
export function closedCrown(c,b){
 const h=c.height,y=2*h;
 const edge=[[-4.5,2.9],[-4.5,4.15],[-4.28,4.98],[-3.65,5.63],[-2.65,5.98],[0,6.12],
  [2.65,5.98],[3.65,5.63],[4.28,4.98],[4.5,4.15],[4.5,2.9]];
 const inner=[[-4.5,2.9],[-3.5,3.9],[3.5,3.9],[4.5,2.9]];
 const slab=edge.concat(inner.slice(1,-1).reverse());
 const deckArea=footprint(slab);
 const at=([x,z],v)=>[x,h+v,z];
 b.panel(slab.map(v=>at(v,0)),'deck','Балкон гостиной',{normal:up,thickness:.20});
 // Return both ends to the recessed corner posts.
 const rail=[[-4.23,2.79],...edge,[4.23,2.79]];
 let railLength=0;
 for(let i=1;i<rail.length;i++){
  const a=rail[i-1],d=rail[i];
  if(i>1&&i<rail.length-1)railLength+=Math.hypot(a[0]-d[0],a[1]-d[1]);
  const strip=(lo,hi,k,name,t)=>b.panel([at(a,lo),at(d,lo),at(d,hi),at(a,hi)],k,name,{thickness:t});
  strip(-.2,.06,'base','Обвязка балкона',.065);
  strip(.06,.68,'siding','Нижний пояс балкона',.065);
  strip(.68,.704,'dark','Теневой шов',.034);
  strip(.704,1.08,'siding','Верхний пояс балкона',.065);
  strip(1.08,1.14,'base','Поручень балкона',.083);
 }
 const terrace=deckArea-railLength*.065;
 b.beam([-3.12,h+.18,4.64],[-.96,h+.18,4.64],.55,.36,'furniture','Скамья с хранением');
 b.beam([-3.12,h+.41,4.64],[-.96,h+.41,4.64],.55,.1,'fabric','Подушка скамьи');
 // Reuse every original HD6 face, including the closed entrance sector.
 // Only the stair penetrates the floor. No door opens onto the upper roof.
 const cx=0,cz=0,local=localAssembly(b,cx,cz,1,1,false,y);
 const dome=buildHexa(local,'hd6',[],c.glass);
 const landing=loftShaft.back-.455;
 const rim=dome.ring.map(local.point);
 return {closedRoof:true,studioCenter:[cx,cz],domeOutline:rim.map(([x,,z])=>[x,z]),
  domeArea:dome.area,domeHeight:dome.dim.h,domeWidth:dome.dim.w,domeLength:dome.dim.l,
  terrace,freeArea:terrace-2.16*.55,furnitureArea:2.16*.55,deckArea,
  openings:[{name:'На террасу гостиной',from:[2.81,h,2.2],to:[2.81,h,4.7],width:.86,height:2.1},
   {name:'В студию',from:[1.795,y,loftShaft.back-.02],to:[1.795,y,landing],width:.88,height:2.1},
   {name:'От лестницы в купол',from:[1.795,y,landing],to:[.25,y,landing],width:.84,height:2.1}]};
}
