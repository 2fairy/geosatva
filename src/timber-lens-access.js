import {add,sub,mul,mean,unit} from './geometry.js';

const up=[0,1,0],side=[1,0,0],forward=[0,0,1];
const shift=(p,h)=>add(p,[0,h,0]);
const along=(p,u,t)=>add(p,mul(u,t));
const mix=(p,q,t)=>along(p,sub(q,p),t);
const width=1.155,blade=.038,cap=.99,handWidth=.054,handDepth=.045,board=.056,depth=.15;

function deckJoist(b,p,q){
 b.edge(shift(p,-board),shift(q,-board),up,'base','Подбалка входа',.095,depth);
}

// A folded, opaque ribbon from the sole of the stringer to the oak cap.
// Each blank follows one straight chord. The profile stays continuous at
// each fold, including the flat return along the front of the threshold.
function parapet(b,p,q,out,rise,ground=false){
 const a=shift(p,cap),d=shift(q,cap);
 b.edge(a,d,up,'wood','Поручень лестницы',handWidth,handDepth);
 const base=[shift(q,-rise)];
 if(ground)base.push([.63*q[0]+.37*p[0],0,.63*q[2]+.37*p[2]]);
 base.push(shift(p,-rise));
 b.panel([shift(a,-.042),shift(d,-.042),...base],'metal','Глухой борт лестницы',
  {normal:out,rim:false,thickness:.003});
 return base;
}

// The only landing is level with the threshold. A clipped outside corner
// reduces the projection in front of the door. Its two brackets bear on
// the actual decagonal ring instead of requiring a separate pair of legs.
function porch(b,{inner,sill,ring},r,a,d,rise){
 const x=-sill[0],floor=sill[1],edge=[x,floor,sill[2]];
 const front=[.34,floor,d[2]],bevel=[x,floor,r+.815],back=[x,floor,r+.014];
 b.panel([sill,edge,bevel,front,d,a],'floor','Входная площадка',{normal:up,thickness:board});
 parapet(b,d,front,forward,rise);
 parapet(b,front,bevel,[1,0,1],rise);
 parapet(b,bevel,back,side,rise);
 const rear=inner[2]+.16,lip=r+.866;
 for(const z of [rear,lip])deckJoist(b,[-.51,floor,z],[.51,floor,z]);
 for(const x of [-.51,.51]){
  deckJoist(b,[x,floor,rear],[x,floor,lip]);
  const bearing=ring.flatMap((v,i)=>{
   const q=ring.at(i-1),t=(x-v[0])/(q[0]-v[0]);
   return t>=0&&t<=1?[mix(v,q,t)]:[];
  }).sort((a,d)=>d[2]-a[2])[0];
  const anchor=shift(bearing,-.08);
  const tip=[x,floor-board-depth,lip-.18];
  let end=tip;
  for(let i=0;i<6;i++)end=shift(tip,-.06/Math.hypot(1,(end[1]-anchor[1])/(tip[2]-anchor[2])));
  b.beam(anchor,end,.09,.12,'base','Подкос входа');
 }
}

// The entry opens towards +Z. The flight wraps around the -X side with
// a constant going at the walking line. Treads and steel side plates use
// the very same chord planes, not tangent approximations to those planes.
export function lensAccess(b,floor,r,entry){
 const stairCount=Math.ceil(floor/.172),rise=floor/stairCount,run=.29;
 const x=-entry.sill[0],inner=Math.hypot(x,r+.038),outer=inner+width;
 const mid=(inner+outer)/2,start=Math.asin(x/inner);
 const step=2*Math.asin(run/(2*mid)),cos=Math.cos(step/2);
 const radial=i=>[-Math.sin(start+i*step),0,Math.cos(start+i*step)];
 const point=(i,radius,y=floor-i*rise)=>shift(mul(radial(i),radius),y);
 const accessPaths=[{centres:[[0,floor,r+.56]],across:side}];
 porch(b,entry,r,point(0,inner),point(0,outer),rise);
 for(let i=0;i<stairCount-1;i++){
  const j=i+1,y=floor-j*rise,ground=j===stairCount-1;
  const across=radial(i+.5);
  const tread=[point(i,inner+blade,y),point(j,inner+blade,y),point(j,outer-blade,y),point(i,outer-blade,y)];
  b.panel(tread,'deck','Проступь по дуге',{normal:up,thickness:board});
  accessPaths.push({centres:[mean(tread)],across});
  for(const s of [-1,1]){
   const radius=s<0?inner:outer,out=mul(across,s);
   const p=point(i,radius),q=point(j,radius);
   const base=parapet(b,p,q,out,rise,ground);
   const offset=mul(out,-.003);
   const web=[shift(p,-.022),shift(q,-.022),...base].map(v=>add(v,offset));
   b.panel(web,'steel','Тетива по дуге',{normal:out,thickness:blade*cos-.003});
   if(ground||i===0){
    const end=ground?q:p;
    b.edge(shift(end,cap),shift(end,-.022),out,'steel','Торец борта',.023,.035);
   }
  }
 }
 return {stairCount,rise,run,treadWidth:(width-2*blade)*cos,clearWidth:(width-2*blade)*cos-.01,
  innerGoing:2*(inner+blade)*Math.sin(step/2),outerGoing:2*(outer-blade)*Math.sin(step/2),
  turnAngle:(stairCount-1)*step*180/Math.PI,accessPaths};
}
