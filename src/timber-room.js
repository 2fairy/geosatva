import {surfaces,clearance} from './timber-checks.js';
import {roomEnvelope} from './timber-mesh.js';
import {purposes} from './space-use.js';
import {wardrobeWidth} from './space-wardrobe-plan.js';
import {activities} from './timber-design.js';
import {furnishPavilion} from './timber-pavilion.js';
export const roomNames={...Object.fromEntries(activities.map(k=>[k,purposes[k]?.[0]])),family:'Общий стол',work:'Кабинет',rest:'Отдых',empty:'Без комплекта'};

// Keep a rectangle for the chairs and the occupied side of the furniture.
// Sweep it against the actual frame, including the sloped perimeter.
function slot(model,w,d,used=[],height=1.98,storage=false,preferred){
 const {levels:l}=model,y=l.closedRoof?l.roof:l.floor;
 const faces=model.panels.filter(f=>(f.kind==='floor'||l.closedRoof&&f.kind==='deck')&&
  f.name!=='Входная площадка'&&f.p.every(p=>Math.abs(p[1]-y)<1e-5));
 const inside=(x,z)=>l.closedRoof?!(x>1&&z<l.upperShaft.front+.24)&&l.domeOutline.every(([a,c],i)=>{
   const [u,v]=l.domeOutline[(i+1)%l.domeOutline.length];
   return (x-a)*(v-c)-(z-c)*(u-a)<=1e-7;
  }):
  faces.some(({p})=>p.every(([a,,c],i)=>{
   const [u,,v]=p[(i+1)%p.length];return (x-a)*(v-c)-(z-c)*(u-a)>=-1e-7;
  }));
 const paths=l.openings.filter(o=>Math.abs(o.from[1]-y)<.02).map(({from:[a,,c],to:[u,,v],width})=>{
  const rx=(a===u?width/2:0)+.08,rz=(c===v?width/2:0)+.08;
  return [Math.min(a,u)-rx,Math.max(a,u)+rx,Math.min(c,v)-rz,Math.max(c,v)+rz];
 });
 for(const q of used)paths.push([q.x-q.w/2-.12,q.x+q.w/2+.12,q.z-q.d/2-.12,q.z+q.d/2+.12]);
 const triangles=surfaces(model).concat(model.lining).filter(t=>t.p.some(v=>v[1]>y+.001)&&t.p.some(v=>v[1]<y+height));
 const candidates=[];
 function candidate(x,z,priority){
  if(model.config.type==='garden'){
   const plants=model.config.interior==='garden'&&!used.length;
   if(plants?x-w/2<.15:x+w/2>-.15)return;
  }
  if(paths.some(([a,u,c,v])=>x+w/2>a&&x-w/2<u&&z+d/2>c&&z-d/2<v))return;
  const angle=model.config.variant*Math.PI/3;
  const alt=model.config.variant&&!storage;
  candidates.push({x,z,score:priority?-Infinity:alt?Math.hypot(x-1.6*Math.cos(angle+used.length*2),z-1.6*Math.sin(angle+used.length*2)):used.length?-Math.hypot(x,z):l.closedRoof?Math.hypot(x-.05,z+1.05):model.config.pack?Math.hypot(x+1.68,z-1.12):Math.abs(x)+Math.abs(z)});
 }
 if(preferred)candidate(...preferred,true);
 for(let i=-30;i<=30;i++)for(let j=-21;j<=21;j++)candidate(i*.24,j*.24);
 const fits=(x,z)=>{
  if(![-.5,0,.5].every(i=>[-.5,0,.5].every(j=>inside(x+w*i,z+d*j))))return false;
  const rect={from:[x,y,z-d/2],to:[x,y,z+d/2],width:w,height};
  return !clearance(rect,triangles).hits.length;
 };
 // The entire footprint includes 80 cm of space in front of sliding doors.
 // Move the back to the first solid wall, never to furniture or glazing.
 const alongX=w===1.46;
 const transparent=storage&&new Set(model.panels.filter(p=>['glass','door'].includes(p.kind)).map(p=>p.id));
 const envelope=storage?triangles.filter(({part})=>['metal','siding','wall','glass','door','wood','trim'].includes(part.kind)):[];
 let best,bestDepth=Infinity;
 for(const {x,z} of candidates.sort((a,b)=>a.score-b.score)){
  if(!fits(x,z))continue;
  if(!storage)return {x,y,z,w,d};
  for(const sign of [-1,1]){
   const nx=alongX?sign:0,nz=alongX?0:sign;
   const rear=offset=>[x-nx*(.73+offset),y,z-nz*(.73+offset)];
   const probe=distance=>clearance({from:rear(0),to:rear(distance),width:alongX?d:w,height},envelope).hits;
   const hits=probe(.28);
   if(!hits.length||hits.some(v=>transparent.has(v.split(' ')[0])))continue;
   let lo=0,hi=.28;
   for(let i=0;i<6;i++){
    const mid=(lo+hi)/2;
    if(probe(mid).length)hi=mid;else lo=mid;
   }
   const shift=Math.max(0,lo-.012),cx=x-nx*shift,cz=z-nz*shift;
   if(paths.some(([a,u,c,v])=>cx+w/2>a&&cx-w/2<u&&cz+d/2>c&&cz-d/2<v)||!fits(cx,cz))continue;
   const u=cx-nx*.4,v=cz-nz*.4,dx=alongX?.33:w/2,dz=alongX?d/2:.33;
   const box=[u-dx,u+dx,v-dz,v+dz];
   const width=alongX?d:w;
   // Compare both ends of the run. A single contact at a corner of
   // the dome can otherwise leave the opposite end out in the room.
   const wall=probe(hi)[0];
   let depth=0;
   for(const side of [-1,1]){
    const at=distance=>[cx-nx*(.73+distance)+nz*side*(width/2-.022),y,cz-nz*(.73+distance)-nx*side*(width/2-.022)];
    const contact=distance=>clearance({from:at(0),to:at(distance),width:.04,height},envelope).hits;
    let distance=.08;
    while(distance<.88&&!contact(distance).length)distance+=.08;
    if(contact(distance).some(v=>transparent.has(v.split(' ')[0])))distance=Infinity;
    depth=Math.max(depth,distance);
    if(depth>=bestDepth)break;
   }
   if(depth>=bestDepth)continue;
   bestDepth=depth;
   best={x:cx,y,z:cz,w,d,wardrobe:{box,face:[nx,nz],height,width,wall,gap:hi-shift}};
   if(depth<=.16)return best;
  }
 }
 return best;
}

// Measure a continuous return at both ends of a run. At each joint use
// the shorter of the two clear depths so the bevel stays inside both.
function returns(model,wardrobe,y){
 const {box:[l,r,a,b],face:[nx,nz],width,height}=wardrobe;
 const glazing=new Set(model.panels.filter(p=>['glass','door'].includes(p.kind)).map(p=>p.id));
 const strips=[],count=22,step=height/count;
 const triangles=surfaces(model).concat(model.lining).filter(t=>t.p.some(v=>v[1]>y+.001)&&t.p.some(v=>v[1]<y+height));
 for(const side of [-1,1]){
  const x=side*(width/2-.012);
  const u=(l+r)/2-.33*nx+x*nz,v=(a+b)/2-.33*nz-x*nx;
  const depths=[];
  for(let i=0;i<count;i++){
   const h=y+i*step;
   const hit=d=>clearance({from:[u,h,v],to:[u-d*nx,h,v-d*nz],width:.022,height:step},triangles).hits;
   let lo=0,hi=1.2;
   if(!hit(hi).length){depths.push(0);continue}
   for(let j=0;j<10;j++){
    const mid=(lo+hi)/2;
    if(hit(mid).length)hi=mid;else lo=mid;
   }
   depths.push(lo<.016||hit(hi).some(id=>glazing.has(id.split(' ')[0]))?0:lo-.005);
  }
  for(let i=0;i<count;){
   if(!depths[i]){i++;continue}
   const outline=[[depths[i],i*step]];
   while(depths[i]){
    const depth=depths[i++];
    outline.push([Math.min(depth,depths[i]||depth),i*step]);
   }
   strips.push({x,outline});
  }
 }
 return strips;
}

export function furnishRoom(model,b){
 const mode=model.config.interior;
 const mattress=model.beams.find(p=>p.name==='Матрас');
 if(mattress)model.levels.fixedBed={x:(mattress.a[0]+mattress.b[0])/2,y:model.levels.floor,z:(mattress.a[2]+mattress.b[2])/2,w:2,d:2};
 if(mode==='empty')return null;
 if(model.config.type==='saucer'&&['music','tea'].includes(mode))return furnishPavilion(model,b);
 model={...model,lining:roomEnvelope(model)};
 const {places,extra,extra2,style,seatCm,cabinetCm,bedCm,deskCm}=model.config;
 const bed=bedCm/100,desk=deskCm/100;
 const size=k=>({work:[desk+.2,1.65],rest:[2.12,1.65],family:[places===2?1.16:1.66,2.12],yoga:[1.85,2.12],
  garden:[1.66,1.24],tea:[1.72,1.52],library:[1.48,1.6]})[k]??[1.66,1.65];
 const {type,length,pack,variant}=model.config;
 // Start at the window of the half dome so the flat wing can still
 // take a bed and a kitchen. All marks use the same path/lining check.
 const deskAtWindow=type==='wing'&&mode==='work'&&pack&&!variant;
 const bay=model.levels.deskAt;
 let fit=bay?{x:bay,y:model.levels.floor,z:0,w:1.26,d:desk+.2,yaw:-Math.PI/2}:
  slot(model,...size(mode),[],1.98,false,deskAtWindow?[1.92,.36]:null);
 // On a 6 m shell the glass and the entrance leave two narrow strips
 // between the 240 mm search marks. Turn the same planter across the bay,
 // or locate both full-size mats along the centreline of the flat wing.
 if(!fit&&type==='garden'){
  if(mode==='garden'){
   fit=slot(model,1.04,1.66,[],1.98,false,[1.61,0]);
   if(fit)fit.yaw=-Math.PI/2;
  }else if(mode==='yoga')fit=slot(model,1.72,2.12,[],1.98,false,[-1.98,0]);
 }
 if(!fit)return {mode,missing:true};
 let {x,y,z,yaw}=fit;
 const box=(a,c,w,d,lo,hi,kind,name)=>{
  const h=y+(lo+hi)/2;
  const at=t=>yaw?[x-c,h,z+a+t]:[x+a+t,h,z+c];
  return b.beam(at(-w/2),at(w/2),d,hi-lo,kind,name);
 };
 function furnish(k){
  const family=k==='family',pair=family&&places===2;
  if(k==='yoga'){
   for(const a of [-.46,.46])box(a,0,.68,1.85,0,.018,'fabric','Коврик');
  }else if(k==='library'){
   for(const a of [-.6,.6])box(a,-.56,.04,.32,0,1.82,'furniture','Боковина стеллажа');
   for(let i=0;i<5;i++){
    const h=.09+i*.35;
    box(0,-.56,1.16,.31,h,h+.04,'furniture','Полка');
    for(let j=0;j<7;j++)box(-.49+.125*j,-.56,.11,.21,h+.04,h+.26+(i+j)%3*.03,j%2?'linen':'fabric','Книги');
   }
   box(0,.29,.72,.68,0,.4,'linen','Кресло');
   box(0,.56,.72,.13,.4,.85,'fabric','Спинка кресла');
  }else if(k==='tea'){
   box(0,0,.56,.8,.274,.32,'furniture','Чайный столик');
   for(const a of [-.205,.205])for(const v of [-.31,.31])box(a,v,.042,.042,0,.274,'furniture','Ножка столика');
   for(const a of [-.6,.6])box(a,0,.47,.54,0,.2,'linen','Пуф');
  }else if(k==='garden'){
   box(0,-.29,1.48,.46,0,.42,'furniture','Кашпо');
   for(let i=-2;i<=2;i++){
    const a=i*.28,h=.98+Math.abs(i)%2*.4;
    box(a,-.29,.018,.018,.42,h,'plant','Стебель');
   }
  }else if(k==='rest'){
   box(0,-.25,1.96,.84,0,.22,'furniture','Основание дивана');
   box(0,-.59,1.96,.16,.22,.85,'fabric','Спинка дивана');
   const n=seatCm?Math.round(196/seatCm):2,pitch=1.96/n;
   for(let i=0;i<n;i++)box((i-(n-1)/2)*pitch,-.17,pitch-.01,.68,.22,.44,'linen','Подушка дивана');
  }else{
   const c=family?0:-.42;
   const width=k==='work'?desk:pair?.94:1.46;
   box(0,c,width,.7,.71,.76,'furniture',family?'Семейный стол':'Рабочий стол');
   for(const a of [-(width/2-.09),width/2-.09])for(const j of [-.25,.25])box(a,c+j,.052,.052,0,.71,'furniture','Опора стола');
   for(const side of family?[-1,1]:[1])for(const a of family&&!pair?[-.36,.36]:[0]){
    const at=c+side*.65;
    box(a,at,.43,.42,.41,.46,'linen','Сиденье');
    box(a,at+side*.19,.43,.04,.665,.84,'fabric','Спинка стула');
    for(const i of [-.16,.16])box(a+i,at+side*.19,.032,.032,.46,.665,'furniture','Стойка спинки');
    for(const i of [-.16,.16])for(const j of [-.16,.16])box(a+i,at+j,.036,.036,0,.41,'furniture','Опора стула');
   }
   if(k==='art'){
    box(0,c,.76,.38,.76,.8,'furniture','Настольный мольберт');
    box(0,c,.66,.048,.8,1.45,'linen','Холст');
   }else if(k==='music'){
    box(0,c+.18,.92,.26,.76,.82,'linen','Клавиатура');
    for(const a of [-.56,.56])box(a,c-.13,.22,.21,.76,1.12,'fabric','Акустика');
   }else if(k==='work'){
    box(0,c,.36,.19,.76,.79,'furniture','Подставка');
    box(0,c,.05,.05,.79,.91,'furniture','Стойка монитора');
    box(0,c,.64,.04,.91,1.27,'fabric','Монитор');
   }
  }
 }
 furnish(mode);
 yaw=0;
 const zones=[fit],added=[],missingItems=[];
 const add=(name,w,d,height,draw)=>{
  const kitchen=name==='кухонный модуль'&&!variant;
  const mark=kitchen&&['wing','garden'].includes(type)?[-length/2+.36,.84]:
   kitchen&&type==='bridge'?[-length/2-2.06,-1.68]:null;
  let area=slot(model,w,d,zones,height,false,mark);
  if(!area&&kitchen&&type==='garden')
   area=slot(model,1.74,d,zones,height,false,[-1.96,0]);
  if(!area){missingItems.push(name);return}
  area.key=name;zones.push(area);added.push(name);
  ({x,y,z}=area);draw();
 };
 fit.key=mode;
 for(const key of [extra,extra2].filter(Boolean)){
  add(roomNames[key],...size(key),1.98,()=>{zones.at(-1).key=key;furnish(key)});
 }
 if(model.config.pack){
  if(model.config.type!=='lookout'){
   if(!mattress&&model.config.bed)add('кровать',2.24,bed+.85,1.65,()=>{
    box(0,-.35,2.08,bed+.05,0,.24,'furniture','Основание кровати');
    box(0,-.35,2,bed,.24,.46,'linen','Матрас');
    for(const a of [-bed/4,bed/4])box(-.73,a-.35,.4,bed/2-.1,.46,.54,'fabric','Подушка');
    box(.32,-.35,1.32,bed,.46,.5,'fabric','Покрывало');
   });
   if(model.config.kitchen)add('кухонный модуль',1.78,1.54,1.98,()=>{
    box(0,-.43,1.62,.58,0,.85,'furniture','Нижние шкафы');
    box(0,-.43,1.66,.61,.85,.9,'linen','Столешница');
    box(-.48,-.43,.43,.38,.9,.91,'fabric','Мойка');
    box(.53,-.43,.38,.42,.9,.91,'fabric','Варочная панель');
   });
  }
 }
 if(model.config.pack&&model.config.storage){
  const width=wardrobeWidth({people:places,cabinetCm});
  const tryWall=w=>slot(model,w,1.46,zones,2.01,true)??slot(model,1.46,w,zones,2.01,true);
  const run=tryWall(width)??tryWall(.96);
  if(run){zones.push(run);added.push('шкаф')}
  else missingItems.push('шкаф');
 }
 const wardrobe=zones.find(q=>q.wardrobe)?.wardrobe;
 if(wardrobe)wardrobe.returns=returns(model,wardrobe,fit.y);
 return {...fit,wardrobe,style,mode,seats:({family:places,rest:2,yoga:2,tea:2,garden:0})[mode]??1,added,missingItems,zones};
}
