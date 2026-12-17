// Coordinates in the plan are metres, [x, z]. Transform points instead
// of the SVG group so labels and pictograms remain upright in both domes.
import {activityRole} from './space-use.js';
import {byLounger} from './space-lounger-plan.js';
import {saunaGeometry} from './space-sauna-plan.js';
import {wcNiche} from './space-wc-lining.js';

const local=p=>p;
const number=x=>Math.round(x*10000)/10000;
const points=p=>p.map(([x,z])=>number(x)+','+number(z)).join(' ');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const middle=([x,z],[u,v],k=.5)=>[x+(u-x)*k,z+(v-z)*k];
const paper='#f1eee5',mint='#99dac7',glass='#84def2',amber='#f0c77d',ink='#1b2122';
const polygon=(p,color,alpha=.2,pen=.022)=>p.length<3?'':`<polygon points="${points(p)}" fill="${color}" fill-opacity="${alpha}" stroke="${color}" stroke-width="${pen}"/>`;
const line=(p,color,w=.022,dash='')=>`<polyline points="${points(p)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-dasharray="${dash||'none'}"/>`;
const label=([x,z],name,color,size=.19)=>`<text x="${number(x)}" y="${number(z)}" text-anchor="middle" dy=".32em" fill="${color}" font-size="${number(size)}" stroke="${ink}" stroke-width=".046" paint-order="stroke">${escape(name)}</text>`;

// Keep the line weight and 24-unit coordinates of the editor's icons.
const symbols={
 yoga:[mint,'Йога','Yoga','M12 18Q3 16 3 8q6 0 9 10Q15 8 21 8q0 8-9 10ZM8 9q1-4 4-6 3 2 4 6M4 17q8 6 16 0'],
 garden:['#bedf92','Сад','Garden','M5 18C1 7 11 6 20 3c0 11-2 19-15 15ZM3 21 15 9M9 15h6'],
 work:['#a9bcff','Кабинет','Study','M3 4h18v12H3ZM12 16v4m-5 0h10'],
 library:[amber,'Чтение','Reading','M12 7Q8 4 2 5v13q6-1 10 2 4-3 10-2V5q-6-1-10 2Zm0 0v13'],
 art:['#ef9f70','Арт','Art','M10 15C11 12 19 2 21 3s-2 7-8 14ZM10 15q-5-1-5 3l-2 2q9 2 10-3'],
 music:['#cdb7fa','Музыка','Music','M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4'],
 tea:['#f5b5af','Лаунж','Lounge','M3 9 8 6l5 3v6l-5 3-5-3ZM13 9l4-2 4 2v5l-4 2-4-2']
};
function glyph([x,z],path,color,side){
 return `<path transform="translate(${number(x-side/2)} ${number(z-side/2)}) scale(${number(side/24)})" d="${path}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"/>`;
}

function approach(item,map){
 if(item.via&&item.approach)return '<g data-approach="">'+dryPath([[0,0],item.via,item.approach].map(map),item.route.w)+'</g>';
 const route=item.route;
 if(!route?.shape||!item.approach)return '';
 const [a,b]=route.shape;
 const start=middle(a,b);
 const inset=Math.min(.5*route.w,Math.hypot(start[0]-item.approach[0],start[1]-item.approach[1]));
 const first=[start[0]+route.v*inset,start[1]+route.u*inset];
 return '<g data-approach="">'+polygon(route.shape.map(map),'#c4cbcc',.061,0)
  +line([map(first),map(item.approach)],'#b3c2c3',.016,'.055 .055')+'</g>';
}
function screen(p,t){
 const [a,b,c,d]=p;
 const pleats=Array.from({length:13},(_,i)=>middle(middle(a,b,i/12),middle(d,c,i/12),i%2?.83:.17));
 return '<g data-kind="divider"><title>'+escape(t('Ширма','Divider'))+'</title>'
  +polygon(p,paper,.16,.026)+line(pleats,paper,.022)+'</g>';
}
const dryPath=(p,width)=>line(p,'#c4cbcc12',width)+line(p,'#d7e1dfac',.018,'.06 .06');
function publicWCShape(q,t,map){
 const {door}=q;
 let body='<g data-purpose="public-wc"><title>'+escape(t('Санузел','Washroom'))+'</title>';
 body+=polygon((q.builtInShape??q.shape).map(map),mint,.09,0);
 if(q.serviceShape?.length)body+=polygon(q.serviceShape.map(map),mint,.15,.015)
  +polygon(wcNiche(q).map(map),paper,.18,.015);
 if(q.towels)body+=polygon(q.towels.shape.map(map),paper,.32,.014);
 for(const p of q.walls)body+=polygon(p.map(map),paper,.63,.016);
 body+=polygon(q.wcShape.map(map),glass,.29)+polygon(q.basinShape.map(map),glass,.29);
 body+=line([q.approach,door.center,q.stance].map(map),mint,.022,'.066 .043');
 body+=line([door.a,door.b].map(map),mint,.029,'.052 .036');
 return body+label(map([q.x,q.z]),'WC',paper,.195)+'</g>';
}
function saunaShape(s,t,map){
 const g=saunaGeometry(s),title=t('Парная','Sauna');
 let body='<g data-purpose="sauna"><title>'+escape(title)+'</title>'+polygon(g.outer.map(map),amber,.08,0);
 for(const p of g.walls)body+=polygon(p.map(map),paper,.63,.016);
 body+='<g><title>'+escape(t('Полки','Sauna benches'))+'</title>';
 for(const [i,p] of g.benches.entries())body+=polygon(p.map(map),amber,i?.24:.48);
 body+='</g><g><title>'+escape(t('Условный прибор','Schematic heater'))+'</title>'+
  polygon(g.guard.map(map),amber,.06,.017)+polygon(g.heater.map(map),'#ee8766',.81,.016)+'</g>';
 body+='<g><title>'+escape(t('Вход в парную','Sauna entrance'))+'</title>';
 if(s.approach)body+=line([s.approach,middle(...g.door)].map(map),mint,.023,'.08 .045');
 body+=line(g.door.map(map),mint,.031,'.052 .036');
 for(const leaf of g.leaves)body+=line(leaf.map(map),glass,.042);
 return body+'</g>'+label(map([s.x,s.z]),title,paper,.176)+'</g>';
}
function poolShape(item,room,t,map){
 const p=item.pool,name=(p.mode??'plunge')==='plunge'?t('Купель','Plunge pool'):t('Бассейн','Pool');
 // Large basins turn at the lobby before reaching the landing. The last
 // straight segment alone would lose the link back to the entrance.
 const paths=room.best.paths;
 let body='<g data-purpose="pool" data-kind="station"><title>'+escape(name)+'</title>';
 body+=paths?.length?paths.map(path=>dryPath(path.map(map),room.width)).join(''):approach(item,map);
 if(p.landing)body+=polygon(p.landing.map(map),mint,.065,.016);
 const entry=p.steps[0]??p.inside[0];
 if(item.approach&&entry)body+=line([item.approach,middle(entry[2],entry[3])].map(map),mint,.022,'.08 .045');
 body+=polygon(p.outer.map(map),amber,.35)+polygon(p.inner.map(map),glass,.31);
 for(const [group,title,color] of [[p.steps,t('Ступени','Steps'),amber],
  [p.inside,t('Спуск в воду','Water entry'),glass],[p.benches,t('Лавки','Benches'),mint]]){
  if(group.length)body+='<g><title>'+escape(title)+'</title>'+group.map(q=>polygon(q.map(map),color,.31)).join('')+'</g>';
 }
 return body+label(map(p.center),name,glass)+'</g>';
}

// This fragment can also be added to the existing furnished-home plan.
// It deliberately excludes the floor, facade and shared domestic aisles.
export function activityShapes(room,t,map=local){
 const items=room.best?.items??[],named=new Set();
 let body=items.map(q=>q.pool?'':approach(q,map)).join('');
 const g=room.best?.gantry;
 if(g){
  body+='<g data-garden-bridges=""><title>'+escape(t('Мосты для растений','Plant bridges'))+'</title>';
  for(const ring of g.rings)body+=line([...ring.points,ring.points[0]].map(map),mint,.023,'.09 .04');
  for(const q of g.trays)body+='<g data-tray="'+q.index+'"><title>'+
   escape(t('Лоток ','Tray ')+(q.index+1))+'</title>'+polygon(q.shape.map(map),'#a6d77e',.31,.016)+'</g>';
  for(const q of g.columns)body+=polygon(q.shape.map(map),amber,.97);
  body+='</g>';
 }
 for(const item of items){
  const {kind,purpose,shape}=item,p=shape.map(map);
  if(kind==='divider'){body+=screen(p,t);continue}
  if(item.pool){
   body+=poolShape(item,room,t,map);
   const seat=item.lounger;
   if(seat){
    const title=t('Лежак','Lounger');
    body+='<g data-purpose="lounger"><title>'+title+'</title>'+polygon(seat.shape.map(map),amber,.20);
    for(let i=2;i<34;i+=2){
     const u=(i/34-.5)*seat.length;
     body+=line([seat.front,seat.ends[i]].map(d=>map(byLounger(seat,u,d))),amber,.008);
    }
    body+=label(map(seat.centre),title,paper,.16)+'</g>';
   }
   const s=item.sauna??room.best.sauna;
   if(s)body+=saunaShape(s,t,map);
   continue;
  }
  if(!Object.hasOwn(symbols,purpose))continue;
  const [color,ru,en,path]=symbols[purpose],name=t(ru,en);
  const role=activityRole(item.role,t);
  const wall=kind==='wall',title=role||(wall?t('Полка','Shelf')+' · '+name:name);
  const [x,z]=map([item.x,item.z]),span=Math.min(item.w,item.d);
  const show=role||!wall&&!named.has(purpose);
  body+='<g data-kind="'+(wall?'wall':'station')+'" data-purpose="'+purpose+'"><title>'+escape(title)+'</title>';
  body+=polygon(p,color,wall?.26:.18,.025);
  if(wall)body+=line([p[2],p[3]],color,.045);
  body+=glyph([x,z-(show?.12:0)],path,color,wall?.26:.33);
  if(show){
   body+=label([x,z+.155],title,color,Math.min(.2,item.w/(.7*title.length)));
   named.add(purpose);
  }
  body+='</g>';
 }
 if(room.best?.publicWC)body+=publicWCShape(room.best.publicWC,t,map);
 return body;
}

function roomPlan(room,t,map){
 const {shell,bands,best:c}=room;
 let body='<polygon points="'+points(shell.floor.map(map))+'" fill="url(#activityGrid)" stroke="#d3d4c8" stroke-width=".033"/>';
 if(bands.seated)body+=polygon(bands.seated.map(map),'#d7cba34d',.08);
 body+='<g stroke-dasharray=".07 .06">'+polygon(bands.standing.map(map),'#e6d3acaa',.04)+'</g>';
 for(const win of room.windowPanels??[]){
  body+='<g><title>'+escape(t('Окно','Window')+' · '+win.id)+'</title>'+polygon(win.outline.map(map),glass,.17)+'</g>';
 }
 const pockets=c.walk?.strips??[];
 if(pockets.length){
  const step=c.walk.step;
  const d=pockets.map(([x,z,w])=>'M'+points([[x,z],[x+w,z],[x+w,z+step],[x,z+step]].map(map))+'Z').join('');
  body+='<path d="'+d+'" fill="#eb8b68" opacity=".34"/>';
 }
 for(const path of c.pool?[]:c.paths??[]){
  if(room.route&&path===c.paths[0])continue;
  const [x,z]=path.at(-1);
  if(c.items.some(q=>q.route&&q.approach?.[0]===x&&q.approach[1]===z))continue;
  body+=dryPath(path.map(map),room.width);
 }
 return body+activityShapes(room,t,map);
}

function doorway(plan,t){
 const {canopy,threshold:[x,z],entry}=plan;
 const a=(plan.rotation??0)*Math.PI/180,u=Math.cos(a),v=Math.sin(a);
 const half=(plan.opening?.width??plan.width)/2;
 const ends=canopy?[[canopy.lo,z],[canopy.hi,z]]:[[x-u*half,z-v*half],[x+u*half,z+v*half]];
 const title=canopy?t('Полог','Flap'):t('Вход','Entry');
 const color=canopy?amber:paper;
 let body='<g><title>'+escape(title)+'</title>';
 for(const panel of canopy?.door??[])body+=polygon(panel.p.map(([x,,z])=>[x,z]),color,.25);
 const at=[x-.28*v,z+.28*u];
 return body+line(ends,color,.065,canopy?'.09 .025':'')+line([[x,z],entry],color,.018,'.05 .04')
  +label(at,title,color)+'</g>';
}

export function activityDiagram(plan,t){
 if(!plan.best?.activity)return '';
 const floor=plan.shell.floor.slice();
 let body=roomPlan(plan,t,local);
 if(plan.annex?.best?.activity){
  const {annex,annexTransform:{toMain},link}=plan;
  floor.push(...annex.shell.floor.map(toMain));
  body+=roomPlan(annex,t,toMain);
  if(link){
   const route=[[0,0],link.end,...(annex.route??[annex.entry]).map(toMain)];
   body+='<g data-link=""><title>'+escape(t('Переход','Connection'))+'</title>'
    +polygon(link.strip,mint,.12)+line(route,mint,.027,'.07 .05')+'</g>';
  }
 }
 if(plan.threshold){floor.push(plan.threshold);body+=doorway(plan,t)}
 const xs=floor.map(p=>p[0]),zs=floor.map(p=>p[1]),left=Math.min(...xs),top=Math.min(...zs);
 const bounds=[left-.58,top-.58,Math.max(...xs)-left+1.16,Math.max(...zs)-top+1.16];
 const title=escape(t('План помещений','Floor plan'));
 return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}" viewBox="${bounds.map(number).join(' ')}" style="font-weight:650"><title>${title}</title><defs><pattern id="activityGrid" width=".5" height=".5" patternUnits="userSpaceOnUse"><path d="M.5 0H0V.5" fill="none" stroke="#b1c9ca" stroke-opacity=".22" stroke-width=".014"/></pattern></defs>${body}</svg>`;
}
