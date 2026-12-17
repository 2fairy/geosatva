// Plan space throughout this file is the editor's [x, z] in metres. Only
// the two output drivers change scale. Line weights are millimetres on paper.
import {mid,deckTop,standingHead,landingMin} from '../src/space-zones.js';
import {hatch} from './project-ink.mjs';
import {cords,hammockPanels} from '../src/space-hammock-plan.js';
import {spanAt} from '../src/space-contours.js';
import {roomScreens} from '../src/room-screens.js';
import {domestic,annexFixtures,activities} from './project-plan-fixtures.mjs';

import {ink,lead,stone,ash,paper,warm,wood,green,sage,leaf,water,blue,decimal,size,center,box,oval,lerp} from './project-plan-geometry.mjs';

// The paper sheet and the screen plate share all marks. Use the same
// concave polygon sweep as the elevations, here in centimetres so that
// the white reserve at the edge reads consistently on furniture.
function engrave(view,q){
 const {kind,fill,p}=q;
 if(!fill)return;
 const woodwork=fill===wood,glass=kind==='window';
 const waterwork=kind==='water'||kind==='shower-tray';
 const deck=kind==='deck',fabric=kind==='station';
 if(!woodwork&&!waterwork&&!glass&&!deck&&!fabric)return;
 const scale=100,outline=p.map(a=>a.map(v=>v*scale));
 const spacing=deck?10:glass?5.7:waterwork?8:woodwork?6:9;
 const angle=glass?-.73:waterwork?1.57:deck?0:fabric?1.07:.77;
 const pen={line:(path,w,stroke)=>view.shapes.push({
  p:path.map(a=>a.map(v=>v/scale)),w,stroke,kind:'etch'
 })};
 hatch(outline,pen,spacing,angle,glass?lead:waterwork?stone:woodwork?stone:ash,glass?.105:.09);
}

function pen(view,map=p=>p){
 function shape(p,stroke,w,fill,dash,kind,closed){
  if(!p||p.length<(closed?3:2))return;
  const shape={p:p.map(map),stroke,w,fill,dash,kind,closed};
  view.shapes.push(shape);
  if(closed)engrave(view,shape);
 }
 function mark(key,p,ru,en,detail=''){
  const prior=view.marks.find(m=>m.key===key);
  if(prior){prior.count++;return}
  view.marks.push({key,p:map(p),ru,en,detail,count:1});
 }
 return {
  mark,
  line:(p,stroke=lead,w=.22,dash,kind)=>shape(p,stroke,w,null,dash,kind,false),
  poly:(p,fill=paper,stroke=lead,w=.24,dash,kind)=>shape(p,stroke,w,fill,dash,kind,true),
  local:fn=>pen(view,p=>map(fn(p)))
 };
}

const dist=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const matches=(p,path)=>path.some((a,i)=>Math.abs(dist(a,p)+dist(p,path.at(i-1))-dist(a,path.at(i-1)))<1e-6);
function doorway(plan){
 const {threshold:[x,z],canopy,opening}=plan;
 const a=(plan.rotation??0)*Math.PI/180,u=Math.cos(a),v=Math.sin(a);
 const width=canopy?canopy.hi-canopy.lo:opening?.width??plan.width;
 const along=([X,Z])=>(X-x)*u+(Z-z)*v;
 const out=([X,Z])=>(Z-z)*u-(X-x)*v;
 const at=(i,d=0)=>[x+i*u-d*v,z+i*v+d*u];
 const l=canopy?canopy.lo-x:-width/2,r=l+width;
 const profile=plan.shell.floor.map(p=>[along(p),out(p)]);
 const jamb=i=>at(i,spanAt(profile,0,i)?.[1]??0);
 return {width,l,r,at,along,out,jamb};
}
function boundary(d,floor,other,door){
 // splitPair closes each sub-room with an analytic plane. Suppress that
 // shared edge rather than drawing a wall across the actual passage.
 for(const [i,b] of floor.entries()){
  const a=floor.at(i-1);
  if(other&&matches(a,other)&&matches(b,other)&&matches(lerp(a,b,.5),other))continue;
  const wall=(p,q)=>d.line([p,q],ink,1.02,null,'wall');
  if(!door){wall(a,b);continue}
  const {along,out,l,r}=door,x=along(a),y=along(b);
  const ts=[0,1];
  if(Math.abs(y-x)>1e-8)for(const edge of [l,r]){
   const t=(edge-x)/(y-x);
   if(t>0&&t<1)ts.push(t);
  }
  ts.sort((a,b)=>a-b);
  for(let j=1;j<ts.length;j++){
   const p=lerp(a,b,ts[j-1]),q=lerp(a,b,ts[j]),m=lerp(p,q,.5);
   if(along(m)>l&&along(m)<r&&out(m)>-1.6)continue;
   wall(p,q);
  }
 }
}
function entrance(d,plan,door){
 const {at,l,r,jamb,width}=door,{canopy,opening,threshold,entry}=plan;
 if(canopy)for(const panel of canopy.door??[])d.poly(panel.p.map(([x,,z])=>[x,z]),warm,stone,.15);
 for(const i of [l,r]){
  d.line([jamb(i),at(i)],ink,.68);
  d.poly(oval(at(i),.04),green,green,.14);
 }
 d.line([at(l),at(r)],green,.38,canopy?[1,.65]:null,'threshold');
 d.line([at(0,.40),threshold,entry],green,.39);
 d.line([at(-.115,.21),at(0,.04),at(.115,.21)],green,.42);
 const description=opening?decimal(width,3)+' × '+decimal(opening.height,3)+' м':
  canopy?decimal(width)+' × '+decimal(canopy.top)+' м':decimal(width)+' м';
 d.mark(canopy?'flap':'entry',threshold,canopy?'Полог':'Вход',canopy?'Flap':'Entry',description);
}
function glazing(d,room,upper){
 // Matches the storey bands in src/space-diagram.js. The polygons are
 // orthogonal projections of glazed facets, not openings in the floor.
 for(const f of room.windowPanels??[]){
  if(room.best?.upper&&(upper?f.y<2.1:f.y>=2.8))continue;
  d.poly(f.outline,water,blue,.2,null,'window');
 }
}
function stair(d,c,upper){
 const [l,r,a,b]=c.stair,x=(l+r)/2;
 d.poly(box(c.stair),paper,lead,.28);
 for(let i=1;i<9;i++){
  const z=a+(b-a)*i/9;
  d.line([[l,z],[r,z]],stone,.135);
 }
 const top=upper?b-.09:a+.09,t=upper?-1:1;
 d.line([[x,upper?a+.09:b-.09],[x,top]],green,.28);
 d.line([[x-.09,top+.15*t],[x,top],[x+.09,top+.15*t]],green,.28);
 d.mark('stair',mid(c.stair),upper?'Спуск':'Лестница',upper?'Down':'Stairs',decimal(r-l)+' м · 9 ступеней');
}
function screens(d,plan,loft){
 const q=roomScreens(plan);
 for(const screen of [loft===!!plan.best.upper?q.sleep:null,loft?null:q.partition]){
  for(const run of screen?.runs??[]){
   const {origin:[x,z],axis:[a,b]}=run,at=i=>[x+i*a,z+i*b];
   const joint=run.role==='joint';
   d.line([at(joint?-run.half:0),at(joint?run.half:run.length)],stone,.18,[1,.65]);
   for(const leaf of run.leaves)d.line([at(leaf.open-leaf.width/2),at(leaf.open+leaf.width/2)],ink,.42);
  }
 }
}
function loftPlan(d,plan){
 const c=plan.best;
 d.poly(c.deckShape,warm,ink,.64,null,'deck');
 d.poly(c.usable,paper,sage,.22,[1.6,.95],'headroom');
 d.poly(c.high,null,stone,.18,[.6,.65],'standing');
 for(const net of c.hammock?.nets??[]){
  const q=net.box;
  d.poly(box(q),paper,green,.28,null,'net');
  // Clip the actual hexagonal weave and ties once in the 3D source.
  cords(net,([x,,z],[u,,v],radius,kind)=>{
   if(kind==='twist')return;
   d.line([[x,z],[u,v]],kind==='web'?lead:ink,kind==='web'?.088:.15,null,kind);
  });
  d.mark('net',mid(q),'Сетка','Net',size(q));
 }
 d.poly(box(c.landing),leaf,sage,.16);
 d.mark('landing',mid(c.landing),'Площадка','Landing',size(c.landing));
 stair(d,c,true);
 domestic(d,plan,true);
 screens(d,plan,true);
}
function gantryPlan(d,g,overhead){
 if(!g)return;
 for(const ring of g.rings)d.poly(ring.points,null,overhead?lead:sage,overhead?.38:.18,[1.7,.85],'ring');
 for(const col of g.columns)d.poly(col.shape,ink,lead,.22,null,'column');
 for(const q of g.trays){
  d.poly(q.shape,overhead?leaf:null,overhead?green:sage,overhead?.3:.18,overhead?null:[1,.8],'tray');
  if(overhead){
   const [a,b,c,e]=q.shape;
   const n=Math.max(2,Math.floor(q.w/.245));
   for(let i=0;i<n;i++){
    const t=(i+.5)/n;
    d.poly(oval(lerp(lerp(a,b,t),lerp(e,c,t),.5),Math.min(q.d*.3,q.w/n*.36),undefined,12),paper,sage,.135);
   }
   d.mark('tray-'+q.level,[q.x,q.z],q.level?'Верхние лотки':'Нижние лотки',q.level?'Upper trays':'Lower trays','низ +'+decimal(q.bottom)+' м');
  }else d.mark('gantry',[q.x,q.z],'Подвесные лотки','Hanging trays');
 }
 if(overhead)for(const p of g.columns)d.mark('column',center(p.shape),'Опоры','Columns');
}
function routes(d,room){
 for(const path of room.best?.paths??[]){
  if(path.length>1)d.line(path,sage,.23,[1.5,1.1],'route');
 }
 for(const q of room.best?.items??[]){
  if(q.via&&q.approach)d.line([[0,0],q.via,q.approach],sage,.23,[1.5,1.1],'route');
 }
}
export function drawing(plan,level='floor'){
 if(!plan?.best||!plan?.shell?.floor?.length)throw new TypeError('Для схемы нужна рассчитанная планировка spaceStudy');
 const {best:c,annex,annexTransform,link}=plan;
 const loft=level==='loft',garden=level==='garden',ground=!loft&&!garden;
 const floors=[plan.shell.floor],door=ground&&plan.threshold?doorway(plan):null;
 if(ground&&annex)floors.push(annex.shell.floor.map(annexTransform.toMain));
 const measure=loft?c.deckShape:floors.flat();
 const view={level,floors,door,measure,shapes:[],marks:[]},d=pen(view);
 for(const p of floors)d.poly(p,paper,ground?null:ash,.22,ground?null:[2,1],'floor');
 if(ground||loft)glazing(d,plan,loft);
 if(ground&&annex)glazing(d.local(annexTransform.toMain),annex,false);
 if(loft){loftPlan(d,plan);return view}
 if(garden){gantryPlan(d,c.gantry,true);return view}
 if(plan.canopy&&!c.items?.length){
  for(const {a,b} of plan.canopy.bars){
   d.line([a,b].map(([x,,z])=>[x,z]),ash,.15,null,'rib');
  }
 }
 const head=(g,room)=>g.poly(room.bands.standing,null,ash,.17,[1.4,.95],'standing');
 head(d,plan);
 if(annex)head(d.local(annexTransform.toMain),annex);
 if(c.upper)d.poly(c.deckShape,null,stone,.2,[2.2,1],'overhead');
 routes(d,plan);
 for(let i=0;i<floors.length;i++)boundary(d,floors[i],floors[1-i],!i&&door);
 if(door)entrance(d,plan,door);
 if(!c.activity){
  domestic(d,plan,false);
  if(c.stair)stair(d,c,false);
  screens(d,plan,false);
 }
 activities(d,plan);
 gantryPlan(d,c.gantry,false);
 if(annex){
  const toMain=annexTransform.toMain,other=d.local(toMain);
  routes(other,annex);
  if(annex.best?.activity)activities(other,annex);
  else annexFixtures(other,annex);
  d.poly(link.strip,null,sage,.2,[1.4,.8],'passage');
  d.line([[0,0],link.end,...annex.route.map(toMain)],green,.31,[1.35,.95],'route');
  d.mark('link',link.end,'Переход','Passage',decimal(link.width)+' м');
 }
 return view;
}
export function specs(plan,level){
 const c=plan.best;
 if(level==='loft')return [
  ['Площадь настила',decimal(hammockPanels(c).hardArea,1)+' м²'],
  ['Отметка настила','+'+decimal(deckTop)+' м'],
  ['Над площадкой',decimal(c.landingHead)+' м']
 ];
 if(level==='garden'){
  const g=c.gantry;
  return [['Площадь посадок',decimal(g.plantArea,1)+' м²'],['Высота рамы',decimal(g.height)+' м'],['Под лотками',decimal(g.clearance)+' м']];
 }
 const floor=plan.totals?.floor??plan.shell.area;
 const result=[[plan.canopy?'Под тентом':'Площадь пола',decimal(floor,1)+' м²']];
 if(plan.annex)result.push(['Купола',decimal(plan.shell.area,1)+' + '+decimal(plan.annex.shell.area,1)+' м²']);
 else result.push(['Высота свода',decimal(plan.bands.profile.peak)+' м']);
 const pool=c.items?.find(i=>i.pool)?.pool;
 if(pool)result.push(['Объём воды',decimal(pool.volume,1)+' м³']);
 else if(plan.windows?.cells.size)result.push(['Остекление',decimal(plan.windows.area,1)+' м²']);
 else result.push(['Зона от '+standingHead+' м',decimal(plan.standingArea,1)+' м²']);
 return result;
}
export const limits={standingHead,landingMin};
