import {activityShapes} from './space-activity-diagram.js';
import {roomScreens} from './room-screens.js';
import {cutBox,spanAt} from './space-contours.js';
import {mid,deckTop,soffit,counterTop,mattress} from './space-zones.js';
import {TABLE,podiumLayout} from './space-podium-layout.js';
import {heatCassettePlan} from './space-underfloor.js';

const mint='#99dac7',sand='#f0c77d',blue='#a9bcff',pale='#f1eee5',light='#b1c9ca';
const line=(points,color,w=.022,dash='')=>`<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
const label=([x,y],txt,color=pale)=>`<text x="${x}" y="${y}" text-anchor="middle" dy=".32em" fill="${color}" stroke="#1b2122" stroke-width=".046" paint-order="stroke">${txt}</text>`;
const polygon=(p,color,dash='',opacity=.16)=>p.length<3?'':`<polygon points="${p.join(' ')}" stroke="${color}" stroke-width=".022" stroke-dasharray="${dash}" fill="${color}" fill-opacity="${opacity}"/>`;
const box=([l,r,a,b],color,txt='',dash='')=>polygon([[l,a],[r,a],[r,b],[l,b]],color,dash)+(txt?label([(l+r)/2,(a+b)/2],txt,color):'');
const envelope=p=>`<polygon points="${p.join(' ')}" fill="url(#sqGrid)" stroke="#d3d4c8" stroke-width=".03"/>`;

function netDiagram({box:[l,r,a,b]},t){
 let body=polygon([[l,a],[r,a],[r,b],[l,b]],'#293a3e','',.94);
 for(let i=1;i<Math.floor((r-l)/.105);i++)body+=line([[l+.105*i,a],[l+.105*i,b]],sand,.008);
 for(let j=1;j<Math.floor((b-a)/.105);j++)body+=line([[l,a+.105*j],[r,a+.105*j]],sand,.008);
 return '<g data-hammock="true">'+body+label([(l+r)/2,(a+b)/2],t('Сетка','Net'),sand)+'</g>';
}

function bathroomDiagram(c,t){
 const f=c.familyBath;
 if(!f)return polygon(c.bathShape,mint)+label(mid(c.bath),c.tub?t('Ванна','Tub'):t('Санузел','Bath'),mint);
 let body=polygon(f.hallShape,mint)+f.wings.map(w=>polygon(w.shape,mint)).join('');
 for(const [i,[l,r,a,b]] of f.dividers.entries()){
  const [,,start,end]=f.doors[i].box,x=(l+r)/2;
  body+=line([[x,a],[x,start]],mint,r-l)+line([[x,end],[x,b]],mint,r-l)
   +line([[x,start],[x,end]],'#202727',r-l+.012)+line([[x,start],[x,end]],mint,.018,'.09 .04');
 }
 if(f.machine)body+=box(f.machine.box,sand);
 return body+'<g data-wet="wc">'+box(f.wcFixture,light)+label(mid(f.wc),t('Туалет','WC'),mint)+'</g>'+
  '<g data-wet="shower">'+box(f.shower,blue,t('Душ','Shower'))+'</g>'+
  '<g data-wet="basin">'+box(f.basin,mint)+label([f.basinCenter[0],f.basin[3]+.15],t('Раковина','Basin'),mint)+'</g>';
}

function livingPlan(plan,t){
 const c=plan.best,room=podiumLayout(plan);
 if(!room)return polygon(c.loungeShape,mint)+polygon(cutBox(c.loungeShape,c.seatBox),mint,'',.11)
  +c.sofa.modules.map(m=>polygon(m.shape,mint,'',.35)).join('')
  +(c.coffeeBox?box(c.coffeeBox,sand):'')+label(mid(c.lounge),t('Отдых','Living'),mint);
 const {q,bases,bays,chest,leaves,seats}=room;
 return '<g data-living="podium">'+box(q.box,mint)
  +bases.map(m=>polygon(m.outline.map(room.at),mint)).join('')+seats.map(s=>polygon(s.shape,mint,'',.51)).join('')
  +bays.map(b=>polygon(b.shape,sand)).join('')
  +(chest?.boxes??[]).map(b=>box(b.box,sand)).join('')
  +'<g><title>'+t('Откидной стол','Folding table')+'</title>'+box(q.mount,sand)
  +leaves.map(m=>box(m.box,sand)).join('')+'</g>'
  +'<g><title>'+t('Ход створок','Leaf travel')+'</title>'+box(q.sweep,pale,'','.045 .028')+'</g>'
  +label(mid(q.box),t('Подиум','Podium'),mint)+'</g>';
}

function servicePlan(plan,t){
 const {best:c,settings}=plan;
 const name=c.boiler?t('Котёл','Boiler'):t('Техшкаф','Service');
 const unit=c.tech?box(c.tech,sand,name):'';
 const fuel=settings?.boiler;
 if(c.boiler||!['shared-wood','shared-gas'].includes(fuel))return unit;
 const heat=heatCassettePlan(plan);
 const source=fuel==='shared-gas'?t('Общий источник вне дома · газ','External shared heating · gas'):
  t('Общий источник вне дома · дрова','External shared heating · wood');
 const title=heat?source+' · '+(heat.kind==='underfloor'?t('Кассета под настилом','Cassette under deck'):
  t('Кассета в техшкафу','Cassette in service cabinet')):source;
 return '<g><title>'+title+'</title>'+(heat?polygon(heat.shape,cyan,'.045 .028',.28):'')+unit+'</g>';
}

function section(plan,through,t){
 const {best:c,bands}=plan;
 const {bed}=c,room=podiumLayout(plan);
 const across=through!=='bed'&&!(through==='living'&&room&&c.sofa.facing==='kitchen'),axis=across?2:0;
 const boxAt={bed,kitchen:c.kitchen,living:room?.q.sweep??c.lounge,access:c.stair??c.bath};
 const position=mid(boxAt[through])[across?1:0];
 const profile=bands.profile.vertical(axis,position);
 const draw=points=>points.map(([x,h])=>[x,-h]);
 function cut(r,lo,hi,color,txt=''){
  if(!r||position<r[axis]||position>r[axis+1])return '';
  const k=2-axis,a=r[k],b=r[k+1],shape=cutBox(profile,[a,b,lo,hi]);
  if(!shape.length)return '';
  const [left,right]=spanAt(shape,1,(hi+lo)/2)??[a,b];
  return polygon(draw(shape),color)+(txt&&right-left>.75?label([(left+right)/2,-(lo+hi)/2],txt,color):'');
 }
 function slice(shape,hi){
  const span=spanAt(shape,axis/2,position);
  if(!span)return '';
  return cut(across?[...span,position,position]:[position,position,...span],0,hi,sand);
 }
 const base=c.upper?deckTop:.12;
 function livingCut(){
  if(!room)return cut(c.seatBox,0,.78,mint,t('Отдых','Living'))+cut(c.coffeeBox,0,.493,sand);
  const {q,bays,chest,bases,seats,leaves}=room;
  return bases.map(m=>cut(m.box,0,q.top,mint)).join('')
   +seats.map(s=>{
    const span=spanAt(s.shape,axis/2,position);
    return span?cut(across?[...span,position,position]:[position,position,...span],q.top,s.top,mint):'';
   }).join('')
   +bays.map(b=>slice(b.shape,chest.cap)).join('')
   +[room.mount,...room.cheeks].map(b=>cut(b,chest.cap,q.mountTop,sand)).join('')
   +room.legs.map(b=>cut(b,q.top,2*TABLE.axisY-q.table[2],sand)).join('')
   +leaves.map(m=>cut(m.box,2*TABLE.axisY-q.table[2],q.table[2],sand)).join('')
   +(through==='living'?label([mid(q.box)[across?0:1],-.63],t('Подиум','Podium'),mint):'');
 }
 let body=envelope(draw(profile))
  +cut(c.bathBox,0,soffit,mint,t('Санузел','Bath'))
  +(c.hammock?c.hammock.panels.map(b=>cut(b,deckTop-.024,deckTop,blue)).join('')+
   c.hammock.nets.map(net=>{
    const a=net.box[axis],b=net.box[axis+1];
    if(position<a||position>b)return '';
    const l=net.box[2-axis],r=net.box[3-axis],s=(position-a)/(b-a);
    return line(Array.from({length:21},(_,i)=>[l+(r-l)*i/20,-deckTop+.019+16*s*(1-s)*i/20*(1-i/20)*net.sag]),sand,.019);
   }).join(''):cut(c.deckBox,soffit,deckTop,blue))
  +cut(c.kitchenBox,0,counterTop,sand,t('Кухня','Kitchen'))
  +cut(c.wingBox,0,counterTop,sand)
  +livingCut()
  +(c.wardrobe?slice(c.storage,c.wardrobe.height):cut(c.storage.length?c.storageBox:null,0,.9,sand))
  +cut(c.tech,0,2.1,sand)+cut(c.stove?.box,0,1.08,rust)
  +(c.bays??[]).map(q=>cut(q.box,0,q.name==='return'?2.01:.845,sand)).join('')
  +cut(c.secondary?.bed,0,.214,blue,t('Спальня','Bedroom'))
  +(c.loft?.posts??[]).map(q=>cut(q.box,0,q.hi,sand)).join('')
  +(c.loft?.beams??[]).map(q=>cut(q.box,q.lo,q.hi,sand)).join('')
  +cut(c.sleepBox,0,.12,blue)
  +cut(bed,base,base+mattress,blue);
 if(through==='bed'){
  const [a,b]=bed.slice(2);
  body+=label([mid(bed)[1],-base-.44],t('Сон','Sleep'),blue)
   +line([[a,-c.head],[b,-c.head]],blue,.016,'.06 .04')
   +label([mid(bed)[1],-c.head+.14],t('Мин. ','Min. ')+(c.head-base-mattress).toFixed(2)+' m',blue);
 }
 if(c.stair&&position>=c.stair[axis]&&position<=c.stair[axis+1]){
  const [l,r,a,b]=c.stair;
  if(across){
   const h=(b-position)/(b-a)*deckTop;
   body+=line([[l,-h],[r,-h]],sand,.07);
  }else body+=line([[a,-deckTop],[b,0]],sand,.04,'.1 .05');
 }
 const level=spanAt(profile,1,2);
 if(level)body+=line(level.map(x=>[x,-2]),'#ced4d162',.015,'.05 .05');
 return body;
}

export function diagram(plan,mode,supply,heat,opt,t,through){
 const {best:c,shell,bands}=plan;
 const {bed,stair,lounge,foyer,z,sign:s}=c;
 const span=Math.max(...shell.floor.flat().map(Math.abs))+.53;
 let font=Math.max(.16,span*.05);
 const upper=mode==='upper',cutting=mode==='section';
 let body='';
 if(cutting)body=section(plan,through,t);
 else if(upper){
  body=polygon(shell.floor,'#858983','.07 .05',0)+openings(plan,true)
   +polygon(c.deckShape,blue,'',.12)
   +polygon(c.usable,mint,'',.23)+polygon(c.high,pale,'.065 .04',.12)
   +(c.hammock?.nets??[]).map(q=>netDiagram(q,t)).join('')
   +box(bed,blue,t('Сон','Sleep'))+box(c.landing,sand)
   +box(stair,sand,'','.05 .05')+label([mid(stair)[0],stair[3]+.19],t('Подъём','Access'),sand);
 }else{
  body=envelope(shell.floor)+polygon(bands.seated,'#d7cba34d','',.08)
   +polygon(bands.standing,'#e6d3acaa','.07 .06',.04);
  body+=openings(plan);
  if(mode==='plan'&&c.walk.strips.length){
   const inaccessible=c.walk.strips.map(([x,z,w])=>'M'+x+' '+z+'h'+w+'v'+c.walk.step+'h-'+w+'Z').join('');
   body+='<path d="'+inaccessible+'" fill="#eb8b68" opacity=".56"/>';
  }
  for(const path of c.paths)body+=line(path,'#c4cbcc12',plan.width)+line(path,'#d7e1df88',.017,'.06 .06');
  const [x,y]=plan.threshold,theta=plan.rotation*Math.PI/180;
  const tick=d=>[x+Math.cos(theta)*d,y+Math.sin(theta)*d];
  body+=line([tick(-plan.width/2),tick(plan.width/2)],pale,.06)
   +line([plan.threshold,plan.entry],pale,.018,'.05 .04');
  if(c.flue)body+=box(c.flue.riser,rust)+line(c.flue.points.map(([x,,z])=>[x,z]),rust,.032);
  if(c.tea)body+=polygon(c.tea.shape,sand,'',.5);
  for(const seat of c.chairs??[])body+=box(seat.open.box,mint,'','.044 .024');
  if(c.services){
   body+=polygon(c.services.rear,blue,'',.35);
   for(const q of c.services.niches)body+=box(q.box,sand);
   if(c.services.panel)body+=box(c.services.panel.box,blue,'','.033 .025');
  }
  if(c.work)body+=box(c.work,sand,'','.04 .06');
  for(const bay of c.bays??[])body+=polygon(bay.shape,sand,'',.12);
  body+=servicePlan(plan,t);
  if(c.stove)body+=box(c.stove.box,rust,t('Печь','Stove'));
  if(c.wardrobe)body+=line(c.wardrobe.sections[0].front,sand,.051)+label(mid(c.storageBox),t('Шкаф','Closet'),sand);
  if(c.cinema){
   const {eye,center:[x,,z],width:w}=c.cinema;
   body+=line([[x-w/2,z+.02],[x+w/2,z+.02]],blue,.06)
    +line([[x-w/2,z],[eye[0],eye[2]],[x+w/2,z]],blue,.014,'.06 .04');
  }
  if(c.sofaBed&&mode==='plan')body+=box(c.sofaBed,blue,'','.065 .043');
  body+=box(c.dressing,sand,t('Холл','Hall'))+polygon(c.storage,sand,'',.35)
   +livingPlan(plan,t)+box(foyer,pale,t('Вход','Entry'))
   +bathroomDiagram(c,t)
   +polygon(c.kitchenShape,sand)+label(mid(c.kitchen),t('Кухня','Kitchen'),sand)+polygon(c.wingShape,sand)
   +line([[s*c.jamb,z],[s*(c.jamb+c.door),z]],'#202727',.07)
   +line([[s*c.jamb,z+.03],[s*(c.jamb+c.door),z+.03]],mint,.018,'.09 .04');
  if(stair){
   body+=box(stair,blue);
   for(let i=1;i<9;i++)body+=line([[stair[0],stair[2]+i*1.25/9],[stair[1],stair[2]+i*1.25/9]],blue,.012);
   body+=polygon(c.deckShape,blue,'.08 .06',.04);
  }else{
   body+=polygon(c.sleepShape,blue)+box(bed,blue,t('Сон','Sleep'));
   for(const at of [bed[2],bed[3]])body+=line([[bed[0],at],[bed[1],at]],pale,.05);
  }
  if(c.secondary)body+=polygon(c.secondary.shape,blue)+box(c.secondary.bed,blue,t('Спальня','Bedroom'))+
   line(c.secondary.route,blue,.032,'.05 .05');
  for(const p of c.loft?.posts??[])body+=box(p.box,sand);
  if(mode==='plan')for(const q of c.services?.rooms??[]){
   if(q.floor)body+=box(q.floor,mint);
   if(q.machine)body+=box(q.machine.box,blue);
   for(const shelf of q.rows)if(shelf.box)body+=box(shelf.box,sand);
   body+=line(q.route,mint,.041,'.058 .043');
   body+=label(q.route.at(-1),q.name==='utility'?t('Стирка','Laundry'):t('Вещи','Closet'),pale);
  }
  if(mode==='resources')body+=utilities(plan);
  if(c.items?.length)body+=activityShapes(plan,t);
  if(plan.annex)body+=secondRoom(plan,t);
  if(mode==='air'){
   if(heat)body+=label(heat.p,'◉ '+opt.power+' W',sand);
   if(supply){
    const flow=points=>opt.flow?`<polyline class="airDots" style="animation-duration:${Math.max(.35,100/opt.flow)}s" points="${points.join(' ')}" fill="none" stroke="#78e0ff" stroke-width=".062" stroke-linecap="round" stroke-dasharray=".008 .22"/>`:'';
    body+=flow([supply.p,mid(lounge),...c.paths[0].slice(1)])+flow(c.paths[1].slice(1).concat([mid(c.kitchen)]))+label(supply.p,'◉ '+opt.flow+' m³/h','#78e0ff');
   }
  }
 }
 if(!cutting){
  const screens=roomScreens(plan);
  for(const item of [upper===!!c.upper?screens.sleep:null,!upper?screens.partition:null]){
   for(const run of item?.runs??[]){
    const {origin:[x,z],axis:[a,b]}=run;
    const at=i=>[x+a*i,z+b*i];
    const l=run.role==='joint'?-run.half:0,r=run.role==='joint'?run.half:run.length;
    body+=line([at(l),at(r)],blue,.034,'.06 .04');
    for(const leaf of run.leaves)body+=line([at(leaf.open-leaf.width/2),at(leaf.open+leaf.width/2)],blue,.052);
   }
  }
 }
 const top=cutting?-bands.profile.peak-.22:-span;
 let bounds=[-span,top,span*2,cutting?.4-top:span*2];
 if(plan.annex&&!upper&&!cutting){
  const pts=shell.floor.concat(plan.annex.shell.floor.map(plan.annexTransform.toMain)),x=pts.map(p=>p[0]),z=pts.map(p=>p[1]);
  bounds=[Math.min(...x)-.44,Math.min(...z)-.44,Math.max(...x)-Math.min(...x)+.88,Math.max(...z)-Math.min(...z)+.88];
  font=Math.max(font,.198);
 }
 return `<svg role="img" aria-label="${t('Зонирование дома','Home zoning')}" viewBox="${bounds.join(' ')}" style="font-size:${font}px;font-weight:650"><defs><pattern id="sqGrid" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M.5 0H0V.5" fill="none" stroke="${light}" stroke-opacity=".22" stroke-width=".014"/></pattern></defs>${body}</svg>`;
}

const cyan='#84def2',rust='#ef9f70';
function openings(room,up=false){
 return (room.windowPanels??[]).filter(f=>!room.best?.upper||(up?f.y>=2.1:f.y<2.8)).map(f=>
  '<g><title>'+f.id+'</title>'+polygon(f.outline,cyan,'',.19)+'</g>').join('');
}
function utilities(plan){
 const u=plan.underfloor;
 if(!u?.lanes?.length)return '';
 let body='';
 for(const p of u.supports)if(!p.terrace){
  body+='<circle cx="'+p.x+'" cy="'+p.z+'" r="'+Math.max(p.radius,.051)+'" stroke="#d7ccc0" stroke-width=".014" fill="#121918"/>';
 }
 const tank=u.reservoir;
 if(tank){
  const [a,b,c,d]=tank.box;
  body+=polygon([[a,c],[b,c],[b,d],[a,d]],cyan,'',.7);
 }
 for(const lane of tank?[...u.lanes,tank.connector]:u.lanes){
  const pts=lane.map(([x,,z])=>[x,z]);
  const [x,z]=pts.at(-1);
  body+=line(pts,'#65cee235',u.reserveWidth)+line(pts,cyan,.054)
   +'<circle cx="'+x+'" cy="'+z+'" r=".073" fill="'+cyan+'" stroke="#19262c" stroke-width=".023"/>';
 }
 return body;
}
function secondRoom(plan,t){
 const {annex:a,annexTransform:{toMain}}=plan;
 const contour=points=>points.map(toMain);
 const outline=([l,r,b,f])=>contour([[l,b],[r,b],[r,f],[l,f]]);
 let body=envelope(contour(a.shell.floor))+polygon(contour(a.bands.standing),'#e6d3acaa','.07 .06',.04);
 for(const p of a.windowPanels??[])body+=polygon(contour(p.outline),cyan,'',.19);
 if(a.best?.activity)body+=activityShapes(a,t,toMain);
 if(a.play)body+=polygon(outline(a.play),mint,'.08 .06',.12)+label(toMain(mid(a.play)),t('Игры','Play'),mint);
 const labels={desk:a.mode==='kids'?t('Занятия','Homework'):t('Кабинет','Study'),sofa:t('Отдых','Living'),bed:t('Сон','Sleep'),
  closet:t('Шкаф','Closet'),library:t('Книги','Books')};
 for(const r of a.returns)body+=polygon(contour(r.shape),sand,'',.12);
 for(const {box,name} of a.regions){
  const color=name==='bed'?blue:name==='sofa'?mint:sand;
  body+=polygon(outline(box),color,'',.24);
  if(labels[name])body+=label(toMain(mid(box)),labels[name],color);
 }
 const route=contour(a.route).reverse().concat([[0,0]]);
 return body+polygon(plan.link.strip,mint,'',.12)+line(route,mint,.028,'.07 .05');
}
