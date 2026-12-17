// A row and its projected outlines travel together. Coordinates here are
// still metres in the room frame. Only the web SVG driver maps them to px.
import {area,cutBox} from '../src/space-contours.js';
import {standingHead} from '../src/space-zones.js';
import {box} from './project-plan-geometry.mjs';

const units=(values,digits=2,ru='м',en='m')=>{
 const text=values.map(n=>n.toFixed(digits)).join(' × ');
 return [text.replaceAll('.',',')+' '+ru,text+' '+en];
};
const metres=(...n)=>units(n);
const cm=(...n)=>units(n.map(v=>Math.round(v*100)),0,'см','cm');
const square=n=>units([n],2,'м²','m²');
const count=n=>[String(n),String(n)];
const size=([l,r,a,b])=>[r-l,b-a];
const bedSize=b=>metres(...size(b).sort((a,b)=>a-b));

// The same seated-height contour, beds, sleeve and net openings used
// by loftFit and accountFlue. A mattress can extend beyond the contour.
function loftFloor(c){
 const beds=[c.bed,...c.extraBeds??[]];
 const holes=[c.flue?.hole,...(c.hammock?.nets??[]).map(n=>n.box)].filter(Boolean);
 return [c.usable,...beds.flatMap(b=>[box(b),cutBox(c.usable,b)]),
  ...holes.map(b=>cutBox(c.usable,b))].filter(p=>p.length>=3&&area(p)>1e-8);
}

function home(add,plan,s){
 const {best:c,annex,annexTransform,link}=plan;
 if(c.familyBath){
  const {wc,shower,doors}=c.familyBath;
  add('family-bath',['Душ и туалет','Shower and WC'],['Два входа','Separate doors'],
   [box(wc),box(shower),...doors.map(door=>box(door.box))],{zones:['wc','shower']});
 }
 if(c.upper){
  add('loft',['Пол яруса','Usable loft floor'],square(s.upperArea??c.upperArea),loftFloor(c),{loft:true,compound:true});
  const net=c.hammock?.nets?.[0];
  if(net)add('net',['Сетка для отдыха','Lounge net'],metres(...(s.netSize??size(net.box))),[box(net.box)],{loft:true});
 }
 if(annex&&link){
  const toMain=annexTransform.toMain;
  const beds=annex.regions?.filter(q=>q.name==='bed')??[];
  if(beds.length){
   const kids=annex.mode==='kids';
   add('annex-bed',kids?['Кровати в детской','Children’s beds']:['Кровать во втором куполе','Second dome bed'],
    kids?count(beds.length):bedSize(beds[0].mattress),beds.map(b=>box(b.mattress).map(toMain)));
  }
  add('link',['Ширина перехода','Passage width'],metres(link.width),[link.strip]);
  const sofa=annex.living?.sofa;
  if(sofa)add('annex-sofa',['Диван во втором куполе','Second dome sofa'],metres(sofa.width),
   sofa.modules.map(m=>m.shape.map(toMain)));
  if(c.cinema){
   const {center:[x,,z],width}=c.cinema;
   add('screen',['Ширина экрана','Screen width'],metres(width),[[[x-width/2,z],[x+width/2,z]]],{line:true});
  }
 }
 if(c.secondary)add('lower-bed',['Кровать внизу','Ground-floor bed'],bedSize(c.secondary.bed),[box(c.secondary.bed)]);
 if(c.bed)add('bed',c.upper?['Кровать на ярусе','Loft bed']:['Кровать','Bed'],bedSize(c.bed),[box(c.bed)],{loft:!!c.upper});
 if(c.podium)add('podium',['Подиум','Platform'],metres(...size(c.podium.box)),[box(c.podium.box)]);
 if(c.kitchenShape)add('kitchen',['Кухонный ряд','Kitchen run'],metres(c.kitchen[1]-c.kitchen[0]),[c.kitchenShape]);
 if(c.sofa&&!c.podium)add('sofa',['Длина дивана','Sofa length'],metres(c.sofa.width),c.sofa.modules.map(m=>m.shape));
 if(c.stair)add('stair',['Ширина лестницы','Stair width'],cm(c.stair[1]-c.stair[0]),[box(c.stair)]);
}

function bathing(add,plan){
 const {pool:p,sauna,lounger,paths}=plan.best;
 add('pool',p.sunken?['Чаша бассейна','Pool basin']:['Купель','Plunge pool'],metres(p.diameter,p.across),[p.outer]);
 if(sauna)add('sauna',['Парная','Sauna'],square(sauna.area??area(sauna.shape)),[sauna.shape]);
 // Only the pool-only layout reserves a complete circuit. The short
 // branch from the entry landing is not part of that circuit.
 const loop=paths.find(path=>path.length>3&&path.at(-1).every((v,k)=>v===path[1][k]));
 if(loop)add('pool-walk',['Ширина обхода','Clear path around pool'],cm(plan.width),[loop.slice(1)],{line:true});
 if(p.inside.length)add('water-step',['Ступени в воде','Steps in water'],count(p.inside.length),p.inside);
 if(lounger)add('lounger',['Длина лежака','Lounger length'],metres(lounger.length),[lounger.shape]);
}

function activities(add,c){
 const items=c.items??[];
 const select=(purpose,kind='station')=>items.filter(i=>i.kind===kind&&i.purpose===purpose&&!i.role);
 const group=(key,label,list,n=list.length)=>{
  if(list.length)add(key,label,count(n),list.map(i=>i.shape));
 };
 for(const [role,label] of [
  ['atlas',['Стол для атласов','Atlas table']],['console',['Зона пульта','Console area']],
  ['drums',['Зона ударных','Drum area']],['vocal',['Зона вокала','Vocal area']]
 ]){
  const q=items.find(i=>i.role===role);
  if(q)add(role,label,metres(q.w,q.d),[q.shape]);
 }
 group('library',['Кресла','Reading chairs'],select('library'));
 group('wall-library',['Стеллажи','Bookcases'],select('library','wall'));
 group('art',['Мольберты','Easels'],select('art'));
 group('work',['Рабочие столы','Desks'],select('work'));
 group('music',['Места для музыки','Music stations'],select('music'));
 group('yoga',['Коврики','Yoga mats'],select('yoga'));
 group('garden',['Островки растений','Plant islands'],select('garden'));
 if(c.gantry)group('gantry',['Подвесные лотки','Hanging trays'],c.gantry.trays);
 group('wall-garden',['Модули с кашпо','Planter units'],select('garden','wall'));
 const tea=select('tea');
 group('tea',['Места за столиками','Seats at tea tables'],tea,tea.reduce((a,b)=>a+b.seats,0));
 for(const key of ['tea','work','yoga']){
  const cabinets=select(key,'wall');
  if(cabinets.length===1&&key==='tea'){
   add('wall-tea',['Длина буфета','Sideboard length'],metres(cabinets[0].w),[cabinets[0].shape]);
  }else group('wall-'+key,['Шкафы','Cabinets'],cabinets);
 }
}

export function planTargets({item,plan,stats:s={}}){
 if(item?.shape||!plan?.best)return [];
 const {best:c,canopy}=plan,rows=[];
 const add=(key,label,value,rings,options={})=>{
  if(rows.length<5&&rings.length)rows.push({key,label,value,rings,zones:[key],...options});
 };
 const wc=c.publicWC;
 if(wc){
  add('public-wc',['Санузел с раковиной','WC with hand basin'],cm(wc.w,wc.d),[wc.shape]);
  if(wc.serviceShape?.length)add('wc-service',['Ниша вдоль стены','Fitted wall recess'],
   square(s.publicWC?.serviceArea??area(wc.serviceShape)),[wc.serviceShape],{zones:['public-wc']});
 }
 if(!c.activity)home(add,plan,s);
 else if(c.pool)bathing(add,plan);
 else activities(add,c);
 if(canopy){
  // Vertical pieces of the flap project to a line on the floor.
  add('flap',['Входной полог','Entry flap'],metres(canopy.hi-canopy.lo,canopy.top),
   (canopy.door??[]).map(f=>f.p.map(([x,,z])=>[x,z])).filter(p=>area(p)>1e-8));
  add('floor',['Под тентом','Covered floor'],square(plan.shell.area),[plan.shell.floor]);
  if(!c.items?.length)add('standing',['Пол при высоте от '+standingHead+' м','Floor with ≥ '+standingHead+' m headroom'],
   square(plan.standingArea),[plan.bands.standing]);
 }
 return rows;
}

export function planFacts(source){
 return planTargets(source).map(({label,value,key})=>[label,value,key]);
}
