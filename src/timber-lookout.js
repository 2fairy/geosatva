import {raisedGate,gardenEntry} from './timber-lookout-entrance.js';
import {garageCore} from './timber-core.js';
import {entryShaft,loftShaft,lookoutPlan,outline,course,footprint} from './timber-lookout-plan.js';

const up=[0,1,0];
const {half,depth,cut,shaft,ducts,garage,slab}=lookoutPlan;
const {x0,x1,z0,z1}=garage;
const plan=footprint(outline());
const garageArea=(x1-x0)*(z1-z0);
const gateLeft=-4.06,gateRight=-1.26,gateHeight=2.36;
const gateAxis=(gateLeft+gateRight)/2;
const postLocations=[[-4.17,2.68],[-1.14,3.54],[1.18,3.54],[4.15,2.68],
 [4.15,-.15],[4.15,-3.54],[1.15,-.15],[1.18,-3.54]];
const postFoot=.21;

// Board faces follow both clipped corners. The stair aperture goes through
// all layers. Only the two lower slabs are pierced by the wet riser.
function deck(b,y,roof,shaft,ribbon){
 const {back,front}=shaft;
 let soffit;
 const edge=z=>half-Math.max(0,z-depth+cut);
 function surface(a,d,lo,hi,top,t,kind,name){
  const limit=(x,z)=>Math.max(-edge(z),Math.min(x,edge(z)));
  const part=b.panel([[limit(a,lo),top,lo],[limit(d,lo),top,lo],[limit(d,hi),top,hi],[limit(a,hi),top,hi]],
   kind,name,{normal:up,thickness:t});
  // The slab rectangles already exclude the service duct and each stair
  // shaft. Reuse those cuts for the two soffits below the joists.
  if(kind!=='deck'){
   part.finishes=[{p:part.p.map(([x,,z])=>[x,y-slab-.006,z]),n:[0,-1,0]}];
   soffit??=part;
  }
 }
 const stops=[-depth,back,front,depth-cut,depth];
 for(let i=1;i<stops.length;i++){
  const lo=stops[i-1],hi=stops[i];
  const ranges=lo===back?[[-half,shaft.x0],[shaft.x1,half]]:[[-half,half]];
  for(const [a,d] of ranges){
   if(!roof){
    const floor=(x,u,z,v)=>surface(x,u,z,v,y,.06,'floor','Пол жилого этажа');
    if(a<ducts.x0&&lo<ducts.z0&&ducts.z1<hi){
     floor(a,d,lo,ducts.z0);
     floor(a,d,ducts.z1,hi);
     floor(a,ducts.x0,ducts.z0,ducts.z1);
     floor(ducts.x1,d,ducts.z0,ducts.z1);
    }else floor(a,d,lo,hi);
   }else{
    surface(a,d,lo,hi,y-.034,.026,'dark','Основание настила');
    const count=Math.round((hi-lo)/.15),step=(hi-lo)/count;
    for(let k=0;k<count;k++)surface(a,d,lo+k*step+.0015,lo+(k+1)*step-.0015,
     y,.034,'deck','Доска террасы');
   }
  }
 }

 // Fold the soffit up along the four cut edges of the stair opening.
 // The top tread and the terrace decking keep their own finished edges.
 const left=shaft.x0+.003,right=shaft.x1-.003,far=back+.003,near=front-.003;
 const reveal=(a,z,d,v,n)=>{
  const lo=y-slab-.006,hi=y-(roof?.034:.06);
  soffit.finishes.push({p:[[a,lo,z],[d,lo,v],[d,hi,v],[a,hi,z]],n,join:false});
 };
 for(const x of [left,right])reveal(x,far,x,near,[x===left?1:-1,0,0]);
 for(const z of [far,near])reveal(left,z,right,z,[0,0,z===far?1:-1]);

 // Three thin courses leave a dark undercut below the timber edge.
 if(ribbon&&roof){
  course(b,.042,y-.079,.084,.04,'seams','Верхняя кромка кровли');
  course(b,.054,y-.159,.078,.12,'seams','Лента кровли');
 }else if(!ribbon){
  course(b,.042,y-.084,.084,.048,'wood','Верхняя кромка настила');
  course(b,.054,y-.168,.078,.12,'base','Лобовая доска');
 }
 course(b,.075,y-.249,.052,.042,'steel','Теневой профиль');
 course(b,.175,y-.165,.1,.21,'base','Контурная обвязка');
 const xs=[-4.17,-1.14,.065,1.18,shaft.x1+.09,4.15],gy=y-.165;
 const end=x=>Math.min(depth-.225,half+depth-cut-.225*Math.SQRT2-Math.abs(x));
 for(const x of xs)b.beam([x,gy,-depth+.225],[x,gy,end(x)],.18,.21,'base','Продольная балка');
 const frontHeader=shaft.front+.09;
 for(let i=1;i<xs.length;i++){
  const a=xs[i-1]+.09,d=xs[i]-.09;
  for(const z of [-3.54,-2.37,-1.26,frontHeader,.86,1.7,2.68,3.54]){
   if(z+.09>Math.min(end(a),end(d)))continue;
   if(a>=shaft.x0-1e-8&&d<=shaft.x1+1e-8&&z>shaft.back&&z<shaft.front)continue;
   const header=Math.abs(z)===3.54||z===frontHeader||z===1.7;
   b.beam([a,gy,z],[d,gy,z],header?.18:.1,.21,'base',header?'Ригель настила':'Лага');
  }
 }
}

// The perimeter frame sits inside the overhang. Mullions, glazing stops
// and actual visible panes have separate cross sections and depths.
function facade(b,h,core,glass,ribbon){
 const outlineWall=outline(.27),corners=outline(.358),top=2*h-slab;
 const bottom=h+.115,head=top-.125;
 let glazingArea=0,perimeter=0;
 if(!core)course(b,.35,h+.0575,.16,.115,'base','Подоконная обвязка');
 course(b,.35,top-.0625,.16,.125,ribbon?'dark':'wood','Верхний пояс остекления');
 for(const [x,z] of corners)
  b.beam([x,bottom,z],[x,head,z],.176,.176,ribbon?'dark':'wood','Угловая стойка');
 for(const [side,[x,z]] of outlineWall.entries()){
  const [u,v]=outlineWall[(side+1)%outlineWall.length],length=Math.hypot(u-x,v-z);
  const dx=(u-x)/length,dz=(v-z)/length,n=[dz,0,-dx];
  const p=(s,y,inset=0)=>[x+dx*s-inset*n[0],y,z+dz*s-inset*n[2]];
  const pane=(a,d,lo,hi,off,t,kind,name)=>b.panel([p(a,lo,off),p(d,lo,off),p(d,hi,off),p(a,hi,off)],
   kind,name,{normal:n,thickness:t,rim:false});
  const rect=(a,d,lo,hi,off)=>[p(a,lo,off),p(d,lo,off),p(d,hi,off),p(a,hi,off)];
  const bays=[8,6,1,6,1,6][side],pitch=length/bays;
  const jamb=i=>i%2?.052:.118;
  // Trim the last pane to the square corner post. At the two chamfers
  // its projected width depends on the setback of the glazing.
  function margin(end){
   const [px,,pz]=p(end?length:0,0,.054);
   const [qx,qz]=corners[(side+Number(end))%corners.length];
   const reach=(a,q,d)=>Math.abs(d)<1e-8?Infinity:(q+Math.sign(d)*.088-a)/d;
   return Math.min(reach(px,qx,end?-dx:dx),reach(pz,qz,end?-dz:dz));
  }
  perimeter+=length;
  for(let i=0;i<bays;i++){
   const a=i*pitch,d=a+pitch;
   const start=i?a:margin(false),stop=i+1<bays?d:length-margin(true);
   const face=n.map(v=>-v),inset=.18;
   const finish=(lo,hi)=>({p:rect(a,d,lo,hi,inset),n:face});
   const wall=(lo,hi)=>{
    const count=ribbon?1:6,step=(stop-start)/count;
    for(let j=0;j<count;j++){
     pane(start+j*step+.0015,start+(j+1)*step-.0015,lo,hi,0,.022,ribbon?'plaster':'siding',
      ribbon?'Матовая панель фасада':'Вертикальная доска').skipLining=true;
    }
    const sheet=pane(start,stop,lo,hi,.16,.016,'wall','Внутренняя обшивка');
    sheet.finishes=[finish(lo,hi===head?top:hi)];
    return sheet;
   };
   const exit=core&&side===3&&i===0;
   const tall=side>0&&side<5&&(glass==='open'||side===3&&(glass!=='private'||i===1||i===4));
   if(exit){
    // The terrace door is shown fully slid behind its neighbour.
    const above=wall(h+2.28,head);
    above.finishes.push({p:[p(start,h+2.28,0),p(stop,h+2.28,0),p(stop,h+2.28,inset),p(start,h+2.28,inset)],n:[0,-1,0]});
    pane(stop+.075,stop+pitch-.055,h+.045,h+2.27,-.036,.013,'glass','Открытая дверь террасы');
    continue;
   }
   // The balcony opening alone has a flush threshold. Previously the
   // 115 mm space below every opaque wall was open on the core variant.
   const toe=core?pane(a,d,h,bottom,.01,.16,ribbon?'dark':'siding','Цоколь фасада'):null;
   const room=side===5&&[1,2,4,5].includes(i)||!tall&&side>0&&side<5&&
     (glass==='balanced'||side===3||side===1&&i===4);
   const upper=side===0&&[1,6].includes(i);
   if(tall||room||upper){
    const low=tall?bottom:room?h+.82:h+1.42,high=tall?head:head-.12;
    if(!tall){wall(bottom,low-.052);wall(high,head)}
    const s=i?a+jamb(i)/2:start,e=i+1<bays?d-jamb(i+1)/2:stop;
    const panePart=pane(s,e,low,high,.045,.009,'glass',room?'Окно спальни':
     upper?'Верхний свет':'Панорама сада');
    glazingArea+=panePart.area;
    panePart.finishes=[{n:face,p:rect(a,d,tall?bottom:low-.052,tall?top:high,inset),
     lip:rect(s+.01,e-.01,low+.01,high-.012,inset),stop:rect(s+.006,e-.006,low+.006,high-.006,.054)}];
    if(!toe)panePart.finishes.push(finish(h,bottom));
    if(!tall)b.beam(p(s,low-.026,.088),p(e,low-.026,.088),.176,.052,'base','Подоконник');
   }else{
    const sheet=wall(bottom,head);
    if(!toe)sheet.finishes.push(finish(h,bottom));
   }
   if(toe)toe.finishes=[finish(h,bottom)];
   if(i){
    const major=i%2===0;
    const setback=tall?.086:.091;
    b.beam(p(a,bottom,setback),p(a,head,setback),jamb(i),major?(tall?.16:.138):.084,
     major&&!ribbon?'wood':'dark',major?'Стойка фасада':'Импост',n);
    if(major&&tall)b.beam(p(a,bottom,-.006),p(a,head,-.006),.044,.024,'steel','Прижимной профиль',n);
   }
  }
 }
 return {glazingArea,glazingFraction:glazingArea/(perimeter*(top-h))};
}

export function buildLookout({height:h,profile,glass,balcony},b){
 const core=profile==='core';
 const ribbon=core&&balcony==='ribbon';
 const posts=core?[[-4.17,2.68],[-4.17,-3.54],[-1.98,3.54],[1.18,3.54],[4.15,2.68],[4.15,-.15],[4.15,-3.54]]:postLocations;
 const under=h-slab,ceiling=2*h-slab;
 const slabAt=(a,d,c,e,y,t,kind,name)=>b.panel([[a,y,c],[d,y,c],[d,y,e],[a,y,e]],kind,name,{normal:up,thickness:t});
 function wall(axis,at,u,v,lo,hi,kind,name,t,sign=1,rim=false){
  const p=(s,y)=>axis==='x'?[at,y,s]:[s,y,at];
  return b.panel([p(u,lo),p(v,lo),p(v,hi),p(u,hi)],kind,name,
   {normal:axis==='x'?[sign,0,0]:[0,0,sign],thickness:t,rim});
 }
 function post(x,z,lo,hi,w,name,kind='base'){
  b.beam([x,lo,z],[x,hi,z],w,w,kind,name);
 }
 deck(b,h,false,core?entryShaft:shaft,ribbon);deck(b,2*h,true,core?loftShaft:shaft,ribbon);

 // The two front corners sit back from the view. Their matching timber
 // capitals widen into the longitudinal beams above the parking envelope.
 for(const [x,z] of posts){
  post(x,z,0,.13,postFoot,'Основание опоры','concrete');
  post(x,z,.13,.215,.16,'Башмак опоры','steel');
  post(x,z,.215,under-.09,.182,'Опора жилого этажа',ribbon?'steel':'base');
  const end=z>3?z+.11:z< -3?z+.31:z+.245;
  const start=z< -3?z-.11:z>3?z-.31:z-.245;
  b.beam([x,under-.045,start],[x,under-.045,end],.19,.09,ribbon?'dark':'wood','Оголовок опоры');
 }
 const rz=(ducts.z0+ducts.z1)/2;
 const base=core?garageCore(b,h):null;
 if(!core){
 const pad=(a,d,c,e)=>slabAt(a,d,c,e,0,.13,'concrete','Плита гаража');
 pad(x0,x1,z0,ducts.z0);pad(x0,x1,ducts.z1,z1);
 pad(x0,ducts.x0,ducts.z0,ducts.z1);pad(ducts.x1,x1,ducts.z0,ducts.z1);
 for(const x of [-4.15,-1.19,.08])for(const z of [-3.55,1.7])
  b.beam([x,0,z],[x,under,z],x===-4.15?.18:.14,.16,'base','Стойка ядра');
 const rear=-3.47,front=1.62,west=-1.12,east=.01;
 wall('x',x0,rear,front,0,under,'plaster','Стена гаража',.18,-1);
 wall('x',west,rear,front,0,under,'plaster','Перегородка гаража',.14);
 wall('z',z0,gateLeft,gateRight,0,under,'plaster','Задняя стена гаража',.16,-1);
 wall('z',z0,west,east,0,under,'plaster','Задняя стена котельной',.16,-1);
 wall('z',-1.42,west,east,0,under,'plaster','Перегородка мастерской',.09);
 raisedGate(b,gateLeft,gateRight,gateHeight,under);
 wall('z',z1+.008,x0,gateLeft,0,under,'plaster','Левый простенок',.008);
 wall('z',z1+.008,gateRight,west,0,under,'plaster','Правый простенок',.008);
 b.beam([gateLeft,gateHeight+.09,1.7],[gateRight,gateHeight+.09,1.7],.16,.18,'base','Ригель ворот');
 wall('z',z1,gateLeft,gateRight,gateHeight+.18,under,'plaster','Над воротами',.16);
 wall('z',z1,west,east,0,under,'plaster','Фасад мастерской',.14);
 for(const [a,d] of [[rear,-2.52],[-1.67,-1.24],[.14,.54],[1.39,front]])
  wall('x',x1,a,d,0,under,'plaster','Боковая стена ядра',.14);
 for(const [a,name] of [[-2.52,'Дверь котельной'],[.54,'Дверь мастерской']]){
  wall('x',x1-.042,a,a+.85,0,2.1,'door',name,.05,1,true);
  wall('x',x1,a,a+.85,2.1,under,'plaster','Над дверью',.14);
 }
 wall('x',x1,-1.24,.14,0,1.1,'plaster','Под окном',.14);
 wall('x',x1-.05,-1.24,.14,1.1,2.1,'glass','Окно мастерской',.012,1,true);
 wall('x',x1,-1.24,.14,2.1,under,'plaster','Над окном',.14);
 for(const x of [gateAxis-1.2,gateAxis+1.2])slabAt(x-.02,x+.02,-3.325,1.475,.003,.003,'linen','Разметка места');
 for(const z of [-3.325,1.475])slabAt(gateAxis-1.18,gateAxis+1.18,z-.02,z+.02,.003,.003,'linen','Разметка места');
 slabAt(-1.11,-.72,-1.31,1.27,.91,.06,'furniture','Верстак');
 for(const z of [-1.22,1.18])for(const x of [-1.07,-.76])post(x,z,0,.85,.055,'Ножка верстака');
 slabAt(-1.08,-.51,-3.18,-2.48,1.44,1.44,'concrete','Место теплогенератора');
 for(const [x,size,kind,label] of [[-.186,.068,'water','Подача'],[-.089,.09,'steel','Сток']]){
  b.beam([x,-.4,z0],[x,-.4,rz-size/2],size,size,kind,label+' под гаражом').service=true;
  b.beam([x,-.4-size/2,rz],[x,1.02,rz],size,size,kind,label+' до коллектора').service=true;
  b.beam([x,1.4,rz],[x,h+1.1,rz],size,size,kind,label+' в стояке').service=true;
 }
 slabAt(-.24,-.02,rz-.14,rz+.14,1.4,.38,'water','Коллектор котельной').service=true;

 }
 gardenEntry(b,core?entryShaft:shaft,under);
 const glazing=facade(b,h,core,glass,ribbon);
 const roomWall=(z,a,d)=>wall('z',z,a,d,h,ceiling,'wall','Перегородка',.08);
 roomWall(-.7,-4.054,-1.30);roomWall(2.02,-4.054,-1.30);
 function entry(x,lo,hi,a,name){
  wall('x',x,lo,a,h,ceiling,'wall',name,.08);
  wall('x',x,a+.84,hi,h,ceiling,'wall',name,.08);
  wall('x',x,a,a+.84,h+2.15,ceiling,'wall','Над проходом',.08);
 }
 entry(-1.22,-3.454,-.7,-1.97,'Спальня 1');
 entry(-1.22,-.7,2.02,.16,'Спальня 2');
 entry(-.25,-3.454,-1.21,-2.28,'Санузел');
 wall('x',1.18,-3.454,-1.21,h,ceiling,'wall','Санузел у лестницы',.08);
 roomWall(-1.13,-.33,1.18);

 const rear=-3.47,front=1.62,west=-1.12,east=.01;
 const postsArea=posts.length*postFoot**2;
 const driveArea=base?.driveArea??(gateRight-gateLeft)*(depth-z1)-Math.max(0,cut-half-gateLeft)**2/2;
 const garageAreaUsed=base?.garageArea??garageArea;
 const aisle=core?loftShaft.front+.55:.58;
 const q=core?entryShaft:shaft;
 const stairArea=(q.x1-q.x0)*(q.front-q.back+q.landing);
 return {
  plan,outline:outline(),garageArea,garageWidth:gateRight-gateLeft,garageHeight:gateHeight,postsArea,
  ...base,...glazing,riser:[-.13,rz],driveArea,gardenOffDrive:plan-garageAreaUsed-postsArea-stairArea-driveArea,
  rooms:{...(base?.rooms??{parking:(gateRight-gateLeft)*(front-rear),workshop:(east-west)*(front+1.42),
   boiler:(east-west)*(-1.51-rear)}),bedroom1:2.754*2.674,bedroom2:2.754*2.64,bath:1.35*2.244},
  openings:[
   ...(base?.openings??[{name:'Подъезд к воротам',from:[gateAxis,0,5.4],to:[gateAxis,0,z1+.01],width:gateRight-gateLeft,height:gateHeight},
   {name:'Место автомобиля',from:[gateAxis,.005,1.475],to:[gateAxis,.005,-3.325],width:2.4,height:2.14},
   {name:'Вход с участка',from:[1.84,0,4],to:[1.84,0,0],width:1,height:2.2},
   {name:'Проход у мастерской',from:[.615,0,3.8],to:[.615,0,-2.095],width:.8,height:2.1},
   {name:'К двери котельной',from:[.615,0,-2.095],to:[.16,0,-2.095],width:.8,height:2.1},
   {name:'К двери мастерской',from:[.615,0,.965],to:[.16,0,.965],width:.8,height:2.1}]),
   {name:'С площадки в гостиную',from:[core?2.845:2.98,h,0],to:[core?2.845:2.98,h,3.22],width:core?.9:1,height:2.2},
   {name:'К спальням',from:[core?2.845:2.98,h,aisle],to:[-.775,h,aisle],width:.84,height:2.1},
   {name:'Коридор у санузла',from:[-.775,h,aisle],to:[-.775,h,-1.86],width:.84,height:2.1},
   {name:'Вход в санузел',from:[-.775,h,-1.86],to:[.4,h,-1.86],width:.82,height:2.1}
  ]
 };
}
