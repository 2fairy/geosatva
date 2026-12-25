import {footprint,outline} from './timber-lookout-plan.js';

const balconyWidth=1.4;
const edgeThickness=.075;
const up=[0,1,0];

export function lookoutBalcony(b,level){
 const inner=outline(),outer=outline(-balconyWidth),deck=outline(.012-balconyWidth);
 const at=([x,z],height)=>[x,level+height,z];
 for(const [i,a] of outer.entries()){
  const j=(i+1)%outer.length,d=outer[j];
  const dx=d[0]-a[0],dz=d[1]-a[1],length=Math.hypot(dx,dz);
  const outside=[dz/length,0,-dx/length];
  const band=(lo,hi,kind,name,thickness)=>b.panel(
   [at(a,lo),at(d,lo),at(d,hi),at(a,hi)],kind,name,{normal:outside,thickness,rim:false});
  b.panel([deck[i],deck[j],inner[j],inner[i]].map(p=>at(p,0)),'deck','Кольцевой настил балкона',
   {normal:up,thickness:.20});
  band(-.22,.39,'seams','Лента балкона',edgeThickness);
  band(.39,1.08,'guard','Стеклянное ограждение балкона',.024);
  band(1.08,1.12,'seams','Поручень балкона',.044);
 }
 const deckArea=footprint(outer)-footprint(inner);
 const terrace=footprint(outline(edgeThickness-balconyWidth))-footprint(inner);
 return {balcony:{inner,outer,width:balconyWidth,guardHeight:1.12},deckArea,terrace,freeArea:terrace,furnitureArea:0};
}

export function lookoutFrontBalcony(b,h){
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
 return {deckArea,terrace,freeArea:terrace-2.16*.55,furnitureArea:2.16*.55};
}
