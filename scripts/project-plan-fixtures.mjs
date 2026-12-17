// Occupied outlines, orientations, positions and dimensions come from
// spaceStudy. Fine lines inside reservations are conventional plan symbols.
import {mid} from '../src/space-zones.js';
import {area} from '../src/space-contours.js';
import {counterRun} from '../src/space-counter-run.js';
import {wetRoom} from '../src/space-recess-plan.js';
import {podiumLayout} from '../src/space-podium-layout.js';
import {saunaGeometry} from '../src/space-sauna-plan.js';
import {byLounger} from '../src/space-lounger-plan.js';
import {byPublicWC} from '../src/space-public-wc-plan.js';
import {wcNiche} from '../src/space-wc-lining.js';
import {activityRole} from '../src/space-use.js';
import {ink,lead,stone,ash,paper,warm,wood,green,sage,leaf,blue,water,decimal,size,center,box,oval,lerp} from './project-plan-geometry.mjs';

const rect=(x,z,w,d)=>box([x-w/2,x+w/2,z-d/2,z+d/2]);
const shrunk=(p,k)=>{const c=center(p);return p.map(a=>lerp(c,a,k))};
function stripes(d,[a,b,c,e],n,color=stone){
 for(let i=1;i<n;i++)d.line([lerp(a,b,i/n),lerp(e,c,i/n)],color,.12);
}
function bed(d,q,reverse=false){
 const [l,r,a,b]=q,[x,z]=mid(q),across=r-l>b-a;
 const w=across?b-a:r-l,h=across?r-l:b-a,n=w>1.16?2:1;
 const g=d.local(([u,v])=>{
  const y=reverse?h-v:v;
  return across?[l+y,z+u]:[x+u,a+y];
 });
 g.poly(rect(0,h/2,w,h),warm,lead,.32,null,'mattress');
 g.poly(rect(0,h/2,w-.068,h-.068),paper,stone,.15);
 for(let i=0;i<n;i++){
  const u=w*((i+.5)/n-.5);
  g.poly(rect(u,.24,w/n-.12,.31),wood,stone,.15);
 }
 g.poly([[-w/2+.033,.47],[w/2-.033,.47],[w/2-.033,h-.035],[-w/2+.033,h-.035]],warm,stone,.16);
 g.line([[-w/2+.033,.6],[w/2-.033,.6]],stone,.13);
 g.line([[w/2-.34,.47],[w/2-.034,.78]],ash,.14);
}
function chair(d,x,z,w=.44,h=.42){
 d.poly(rect(x,z,w,h),paper,lead,.19);
 d.poly(rect(x,z+h*.36,w*.93,h*.21),wood,stone,.14);
}
function sofa(d,q){
 for(const m of q.modules){
  d.poly(m.shape,wood,lead,.25,null,'sofa-module');
  d.poly(shrunk(m.shape,.85),paper,stone,.15);
 }
}
function kitchen(d,c){
 d.poly(c.kitchenShape,wood,lead,.32,null,'kitchen');
 d.poly(c.wingShape,wood,lead,.3);
 const {plate,bowl,hob,sink}=counterRun(c),{z,sign:s}=c;
 const g=d.local(([u,v])=>[s*u,z+v]);
 g.poly(rect(hob,.323,plate,.465),paper,lead,.19);
 for(const u of plate>.4?[-.124,.124]:[0])for(const v of [.208,.435])
  g.poly(oval([hob+u,v],.081),warm,lead,.15);
 g.poly(rect(sink,.328,bowl,.405),paper,lead,.17);
 g.poly(rect(sink,.328,bowl-.063,.342),warm,stone,.14);
 g.poly(oval([sink,.328],.029),lead,null);
 d.mark('kitchen',mid(c.kitchen),'Кухня','Kitchen',size(c.kitchen));
}
// The Duo has a shared washbasin and independent side doors. Its
// coordinates have already been mirrored by the family layout solver.
function familyBathroom(d,c){
 const f=c.familyBath;
 d.poly(f.hallShape,warm,lead,.4,null,'washroom');
 for(const wing of f.wings)d.poly(wing.shape,warm,lead,.4,null,'wet-wing');
 for(const [i,[l,r,a,b]] of f.dividers.entries()){
  const [,,start,end]=f.doors[i].box;
  for(const wall of [[l,r,a,start],[l,r,end,b]])d.poly(box(wall),ink,ink,.18);
  const x=(l+r)/2;
  d.line([[x,start],[x,end]],green,.2,[.94,.56],'wet-door');
 }
 d.poly(box(f.wc),paper,stone,.17);
 d.poly(box(f.wcFixture),warm,lead,.18);
 d.poly(oval(f.wcCenter,.231,.159),paper,lead,.18);
 d.poly(oval(f.wcCenter,.166,.11),warm,stone,.14);
 const tray=box(f.shower);
 d.poly(tray,water,lead,.25,null,'shower-tray');
 for(const corner of tray)d.line([corner,f.showerDrain],blue,.13);
 d.poly(oval(f.showerDrain,.036),lead,null);
 d.poly(oval(f.showerHead,.089),paper,stone,.17,[.5,.4]);
 d.poly(box(f.basin),wood,lead,.19);
 d.poly(oval(f.basinCenter,.164,.143),paper,lead,.22);
 d.poly(oval(f.basinCenter,.023),lead,null);
 if(f.machine){
  d.poly(box(f.machine.box),paper,lead,.2);
  d.poly(oval(mid(f.machine.box),.18),warm,stone,.16);
 }
 const entrance=[c.sign*c.jamb,c.sign*(c.jamb+c.door)].sort((a,b)=>a-b);
 d.poly(box([...entrance,c.z-.072,c.z+.016]),paper,null);
 d.line(entrance.map(x=>[x,c.z]),green,.2,[1,.6]);
 d.mark('wc',f.wcCenter,'Туалет','WC',size(f.wc));
 d.mark('shower',f.showerHead,'Душ','Shower',size(f.shower));
 d.mark('basin',f.basinCenter,'Раковина','Basin');
}
function bathroom(d,plan){
 if(plan.best.familyBath)return familyBathroom(d,plan.best);
 const c=plan.best,{s,l,r,a,b,split,dry}=wetRoom(plan);
 d.poly(c.bathShape,warm,lead,.4,null,'bath');
 const g=d.local(([x,z])=>[s*x,z]);
 g.poly(box([l,r,a,b]),paper,lead,.27);
 const q=box([split,r,a,dry]);
 g.poly(q,water,lead,.2);
 if(c.tub)g.poly(shrunk(q,.86),paper,blue,.17);
 else for(let i=0;i<2;i++)g.line([q[i],q[i+2]],blue,.14);
 g.poly(oval([(l+split)/2,a+.266],.183),paper,lead,.22);
 g.poly(oval([(l+split)/2,a+.266],.028),lead,null);
 const wc=c.services?.rooms?.find(q=>q.name==='utility'&&q.access==='bath');
 const wall=wc?-wc.wall:l;
 g.poly(rect(wall+.045,b-.318,.09,.52),wood,lead,.17);
 g.poly(oval([wall+.317,b-.318],.236,.165),paper,lead,.18);
 g.poly(oval([wall+.317,b-.318],.184,.114),warm,stone,.14);
 g.poly(box([c.jamb,c.jamb+c.door,b-.012,c.z+.016]),paper,null);
 g.line([[c.jamb,c.z],[c.jamb+c.door,c.z]],green,.2,[1,.6]);
 d.mark('bath',mid(c.bath),c.tub?'Ванная':'Санузел',c.tub?'Bath':'Bathroom',size(c.bath));
}
export function domestic(d,plan,loft){
 const c=plan.best;
 if(!c.upper||loft){
  if(!loft)d.poly(c.sleepShape,warm,stone,.18);
  bed(d,c.bed);
  d.mark('bed',mid(c.bed),'Кровать','Bed',size(c.bed));
 }
 if(loft)return;
 if(c.secondary){
  d.poly(c.secondary.shape,warm,stone,.16);
  bed(d,c.secondary.bed);
  d.mark('lower-bed',mid(c.secondary.bed),'Спальня','Bedroom',size(c.secondary.bed));
 }
 for(const q of c.bays??[])d.poly(q.shape,wood,stone,.19);
 d.poly(c.storage,wood,lead,.2);
 if(c.wardrobe){
  for(const q of c.wardrobe.sections)d.line(q.front,lead,.33);
  d.mark('closet',mid(c.storageBox),'Шкаф','Closet');
 }
 if(c.tech){
  d.poly(box(c.tech),wood,lead,.21);
  const [a,b,e,f]=box(c.tech);
  d.line([a,e],stone,.13);d.line([b,f],stone,.13);
  d.mark('service',mid(c.tech),c.boiler?'Котёл':'Техшкаф',c.boiler?'Boiler':'Service');
 }
 if(c.stove){
  d.poly(box(c.stove.box),wood,lead,.23);
  d.poly(oval(mid(c.stove.box),.16),warm,lead,.16);
  d.mark('stove',mid(c.stove.box),'Печь','Stove');
 }
 for(const r of c.services?.rooms??[]){
  if(r.floor)d.poly(box(r.floor),warm,lead,.24);
  if(r.machine){
   d.poly(box(r.machine.box),paper,lead,.2);
   d.poly(oval(mid(r.machine.box),.18),warm,stone,.16);
  }
  for(const row of r.rows)if(row.box)d.poly(box(row.box),wood,stone,.15);
  if(r.floor)d.mark(r.name,mid(r.floor),r.name==='utility'?'Стирка':'Гардероб',r.name==='utility'?'Laundry':'Dressing');
 }
 bathroom(d,plan);
 kitchen(d,c);
 const stage=podiumLayout(plan);
 if(stage){
  d.poly(box(stage.q.box),warm,lead,.28);
  for(const p of stage.bases)d.poly(p.outline.map(stage.at),wood,stone,.15);
  for(const p of [...stage.bays,...stage.seats])d.poly(p.shape,warm,lead,.2);
  for(const p of stage.leaves)d.poly(box(p.box),paper,ink,.23);
  d.mark('podium',mid(stage.q.box),'Подиум','Platform',size(stage.q.box));
  d.mark('table',mid(stage.leaves[0].box),'Стол','Table','откидной');
 }else{
  sofa(d,c.sofa);
  d.mark('sofa',center(c.sofa.modules.flatMap(m=>m.shape)),'Диван','Sofa',decimal(c.sofa.width)+' м');
  if(c.coffeeBox)d.poly(box(c.coffeeBox),wood,lead,.23);
 }
 for(const {open} of c.chairs??[])d.poly(box(open.box),paper,lead,.18);
 if(c.tea)d.poly(c.tea.shape,wood,lead,.21);
 for(const post of c.loft?.posts??[])d.poly(box(post.box),ink,ink,.16);
 if(c.cinema){
  const {center:[x,,z],width}=c.cinema;
  d.line([[x-width/2,z],[x+width/2,z]],ink,.49);
  d.mark('screen',[x,z],'Экран','Screen',decimal(width)+' м');
 }
}
export function annexFixtures(d,room){
 for(const r of room.returns)d.poly(r.shape,wood,stone,.18);
 if(room.play){
  d.poly(box(room.play),leaf,sage,.18,[1,.8]);
  d.mark('play',mid(room.play),'Игры','Play',size(room.play));
 }
 for(const q of room.regions){
  const {name,box:b}=q,[l,r,a,h]=b;
  if(name==='bed'){
   d.poly(box(b),wood,lead,.21);
   bed(d,q.mattress,q.reverse);
   d.mark('annex-bed',mid(q.mattress),room.mode==='kids'?'Кровати':'Спальня',room.mode==='kids'?'Beds':'Bedroom',size(q.mattress));
  }else if(name==='desk'){
   d.poly(box([l,r,a,a+.65]),wood,lead,.23);
   for(let i=0;i<(q.chairs??1);i++)chair(d,l+(r-l)*(i+.5)/(q.chairs??1),h-.29);
   d.mark('annex-desk',mid(b),room.mode==='kids'?'Занятия':'Кабинет',room.mode==='kids'?'Study':'Office');
  }else if(name==='sofa'&&room.living){
   sofa(d,room.living.sofa);
   d.mark('annex-sofa',mid(b),'Гостиная','Lounge',decimal(room.living.sofa.width)+' м');
  }else{
   d.poly(box(b),wood,lead,.2);
   if(name==='closet'||name==='library'){
    const p=box(b);
    stripes(d,r-l>h-a?p:[p[1],p[2],p[3],p[0]],name==='closet'?4:12);
    d.mark('annex-'+name,mid(b),name==='closet'?'Шкаф':'Книги',name==='closet'?'Closet':'Books');
   }
  }
 }
}
function pool(d,item,room){
 const {pool:p,lounger:q}=item,plunge=p.mode==='plunge',s=item.sauna??room.best.sauna;
 d.poly(p.landing,warm,stone,.15,[1,.65]);
 d.poly(p.outer,wood,ink,.43,null,'basin');
 d.poly(p.inner,water,green,.27,null,'water');
 // Section lines follow the actual clipped basin even on the large pool.
 const [x,z]=p.center;
 for(let k=-1;k<=1;k++){
  const y=z+.115*k;
  d.line(Array.from({length:29},(_,i)=>[x+p.innerRadius*(i-14)/38,y+.028*Math.sin(i*Math.PI/4)]),blue,.16);
 }
 for(const a of p.steps)d.poly(a,wood,lead,.19,null,'step');
 for(const a of p.inside)d.poly(a,warm,blue,.19,null,'water-step');
 for(const a of p.benches)d.poly(a,leaf,lead,.21,null,'pool-bench');
 d.mark('pool',p.center,plunge?'Купель':'Бассейн',plunge?'Plunge pool':'Pool',decimal(p.diameter)+' × '+decimal(p.across)+' м');
 if(p.inside.length)d.mark('water-step',center(p.inside[0]),'Спуск в воду','Water entry',p.inside.length+' шт.');
 if(p.benches.length)d.mark('bench',center(p.benches[0]),'Лавки','Benches',p.benches.length+' шт.');
 if(q){
  d.poly(q.shape,wood,lead,.25);
  for(let i=2;i<34;i+=2){
   const u=(i/34-.5)*q.length;
   d.line([q.front,q.ends[i]].map(t=>byLounger(q,u,t)),stone,.12);
  }
  d.mark('lounger',q.centre,'Лежак','Lounger',decimal(q.length)+' м');
 }
 if(s){
  const g=saunaGeometry(s);
  d.poly(g.outer,warm,ink,.36,null,'sauna');
  for(const a of g.walls)d.poly(a,lead,lead,.16);
  for(const a of g.benches)d.poly(a,wood,lead,.18);
  for(const a of g.reclining)d.poly(a,paper,stone,.15);
  d.poly(g.guard,null,stone,.17,[.65,.6]);d.poly(g.heater,lead,ink,.2);
  d.line(g.door,green,.25,[1,.6]);
  for(const a of g.leaves)d.line(a,green,.39);
  d.mark('sauna',center(g.outer),'Парная','Sauna',decimal(s.area??area(g.outer),1)+' м²');
 }
}
const names={
 work:['Столы','Desks'],art:['Мольберты','Easels'],library:['Кресла','Armchairs'],music:['Музыка','Music'],
 tea:['Чайная','Tea area'],yoga:['Коврики','Mats'],garden:['Посадки','Plants']
};
function station(d,item){
 const {kind,purpose,role,w,d:h}=item,wall=kind==='wall',shape=rect(0,0,w,h);
 if(kind==='divider'){
  d.poly(shape,warm,stone,.16);
  d.line(Array.from({length:13},(_,i)=>[w*(i/12-.5),h*(i%2?.32:-.32)]),lead,.19);
  d.mark('divider',[0,0],'Ширма','Divider');
  return;
 }
 const name=role?[activityRole(role,ru=>ru),activityRole(role,(_,en)=>en)]:
  wall?(purpose==='library'?['Стеллажи','Bookcases']:purpose==='garden'?['Кашпо','Planters']:purpose==='tea'?['Буфет','Sideboard']:['Шкафы','Cabinets']):names[purpose];
 if(!name)return;
 const key=role??(wall?'wall-':'')+purpose;
 d.mark(key,[0,0],...name,role?decimal(w)+' × '+decimal(h)+' м':'');
 if(role==='atlas'){
  d.poly(shape,wood,ink,.3);
  for(const x of [-.69,0,.69])for(const s of [-1,1]){
   const u=x+s*.128;
   d.poly(rect(u,0,.253,.38),paper,stone,.13);
   for(let j=0;j<3;j++)d.line([[u-.081,j*.047-.06],[u+.081,j*.047-.06]],ash,.11);
  }
  return;
 }
 if(purpose==='garden'){
  d.poly(shape,wood,lead,.2);
  d.poly(shrunk(shape,.89),leaf,sage,.15);
  const n=wall?3:2;
  for(let i=0;i<n;i++){
   const x=w*((i+.5)/n-.5),r=Math.min(w/n,h)*.38;
   d.poly(oval([x,0],r,undefined,16),paper,sage,.14);
   for(let k=0;k<6;k++){
    const a=k*Math.PI/3,at=(u,v)=>[x+r*(u*Math.cos(a)-v*Math.sin(a)),r*(u*Math.sin(a)+v*Math.cos(a))];
    d.poly([at(0,0),at(.46,.19),at(.84,0),at(.46,-.19)],leaf,sage,.105);
   }
  }
  return;
 }
 if(wall){
  d.poly(shape,wood,lead,.24,null,item.wcReturn?'wc-return':null);
  d.poly(shrunk(shape,.9),paper,stone,.13);
  stripes(d,shrunk(shape,.87),purpose==='library'?13:4);
  d.line([shape[2],shape[3]],lead,.29);
  return;
 }
 d.poly(shape,warm,ash,.14,[1,.75],'station');
 if(purpose==='yoga'){
  const width=Math.min(.706,w-.224),length=Math.min(1.94,h-.21);
  d.poly(rect(0,.09,width,length),leaf,lead,.22);
  for(const sign of [-1,1])d.line([[-width*.44,.09+sign*length*.4],[width*.44,.09+sign*length*.4]],sage,.16);
  d.poly(rect(0,-h/2+.102,Math.min(.405,w-.505),.14),wood,lead,.15);
 }else if(role==='drums'){
  for(const [x,z,r] of [[0,-.37,.32],[-.44,.02,.22],[.42,.09,.23],[-.61,-.51,.19],[.62,-.52,.23],[0,.18,.2],[0,.64,.18]]){
   d.poly(oval([x,z],r),paper,lead,.23);
   d.poly(oval([x,z],r*.79),warm,stone,.12);
  }
 }else if(role==='vocal'){
  d.poly(oval([0,0],.25),paper,lead,.17);
  d.line([[0,.19],[0,-.36]],ink,.31);
  d.poly(oval([0,-.36],.077),ink,ink,.2);
  d.line([[-w*.36,-h*.13],[-w*.36,-h*.33],[w*.36,-h*.33],[w*.36,-h*.13]],lead,.41);
 }else if(role==='console'||purpose==='music'||purpose==='work'){
  const p=rect(0,-h*.17,w*.9,h*.44);
  d.poly(p,wood,lead,.24);
  if(purpose==='work'){
   d.poly(rect(0,-h*.29,w*.42,.067),lead,lead,.16);
   d.poly(rect(0,-h*.105,w*.31,.15),paper,stone,.14);
  }else stripes(d,shrunk(p,.85),role==='console'?24:11,lead);
  chair(d,0,h*.25);
 }else if(purpose==='tea'){
  for(const s of [-1,1])chair(d,s*w*.285,0,w*.32,h*.55);
  d.poly(oval([0,0],w*.116),wood,lead,.2);
 }else if(purpose==='art'){
  d.poly([[0,-h*.32],[w*.32,h*.11],[-w*.32,h*.11]],paper,stone,.17);
  d.poly(rect(0,h*.05,w*.77,.085),wood,ink,.24);
  d.poly(oval([0,h*.312],.164),paper,lead,.17);
 }else if(purpose==='library'){
  d.poly(rect(0,0,w*.68,h*.7),wood,lead,.25);
  d.poly(rect(0,h*.06,w*.47,h*.51),paper,lead,.17);
  d.line([[-w*.28,-h*.245],[w*.28,-h*.245]],stone,.19);
 }
}
// The same cabin, door axis and fixtures are used for walking and print.
function publicWashroom(d,w){
 d.poly(w.builtInShape??w.shape,warm,lead,.25,null,'public-wc');
 if(w.serviceShape?.length){
  d.poly(w.serviceShape,wood,lead,.18,null,'wc-service');
  d.poly(wcNiche(w),paper,lead,.17,[.9,.45],'wc-niche');
 }
 if(w.towels)d.poly(w.towels.shape,warm,lead,.18,null,'wc-towels');
 for(const strip of w.walls)d.poly(strip,ink,ink,.12);
 const g=d.local(([x,z])=>byPublicWC(w,x,z));
 const {leaf:[l,r,a,b],travel,pan}=w.local;
 g.line([[l+travel,(a+b)/2],[r+travel,(a+b)/2]],paper,.19,[.62,.39],'wc-pocket');
 d.line([w.door.a,w.door.b],lead,.22,[1,.6],'wc-door');
 const face=pan[0],z=(pan[2]+pan[3])/2;
 g.poly(rect(face+.065,z,.13,.542),wood,lead,.17);
 g.poly(oval([face+.317,z],.246,.167),paper,lead,.2);
 g.poly(oval([face+.317,z],.202,.123),warm,stone,.15);
 d.poly(w.basinShape,paper,lead,.24);
 d.poly(shrunk(w.basinShape,.8),warm,stone,.15);
 d.poly(oval(w.basinCenter,.02),ink,null);
 d.mark('public-wc',w.stance,'Санузел','WC',decimal(w.w)+' × '+decimal(w.d)+' м');
}
export function activities(d,room){
 if(room.best.publicWC)publicWashroom(d,room.best.publicWC);
 for(const item of room.best.items??[]){
  if(item.pool){pool(d,item,room);continue}
  const [a,b,,e]=item.shape;
  // Respect the actual winding of each rotated reservation, including
  // a station in a room that itself has already been rotated into a pair.
  const g=d.local(([u,v])=>{
   const dx=u/item.w+.5,dz=v/item.d+.5;
   return [0,1].map(k=>a[k]+(b[k]-a[k])*dx+(e[k]-a[k])*dz);
  });
  station(g,item);
 }
}
