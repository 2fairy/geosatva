import {entrySheetDrawings} from './entry-sheet-drawings.js';
import {add,cross,dist,dot,mag,mean,sub,unit} from './geometry.js';
import {basis,projection} from './sheets.js';
import {constructionBase} from './construction-base.js';
import {foundationSheets,skinSheets} from './construction-sheets.js';
import {deckPlan,deckTop,deckGround} from './deck.js';

const ringLines=ring=>ring.map((a,i)=>[a,ring[(i+1)%ring.length]]);
export function frontOf(opening){
 if(!opening)return [0,0,1];
 const {local}=opening.cut,origin=local([0,0,0])[2];
 return unit([local([1,0,0])[2]-origin,0,local([0,0,1])[2]-origin]);
}

export function drawingAssembly(m){
 const faces=m.faces.filter(f=>!f.bottom);
 const parts=[...(m.opening?.members.flatMap(q=>q.surfaces)??[]),...(m.opening?.skins.flat()??[]),
  ...(m.opening?.fillings?.flatMap(q=>q.surfaces)??[]),
  ...(m.postStudy?.posts.flatMap(q=>q.surfaces)??[])];
 const extra=parts.flatMap(p=>{
  const normal=cross(sub(p[1],p[0]),sub(p[2],p[0]));
  return mag(normal)>1e-10?[{p,n:unit(normal)}]:[];
 });
 // Suppress triangulation seams inside the same flat skin or timber face.
 const seams=new Map(),key=p=>p.map(x=>Math.round(x*1e6)).join('/');
 for(const {p,n} of extra)for(const [a,b] of ringLines(p)){
  const id=[key(a),key(b)].sort().join('|');
  if(!seams.has(id))seams.set(id,{a,b,normals:[]});
  seams.get(id).normals.push(n);
 }
 const edges=[...seams.values()].filter(({normals})=>normals.length!==2||dot(...normals)<.999999);
 return {faces:[...faces,...extra],edges:[...m.edges,...edges]};
}

export function assemblyDrawings(m,api,accessories,cat){
 const {head,text,line,poly,fit,fmt,ink,muted,green,paper}=api;
 const body=drawingAssembly(m);
 if(!body.faces.length)return;
 const pts=body.faces.flatMap(f=>f.p);
 const base=accessories?constructionBase(m,accessories):null;
 const stairs=base&&m.opening?.approach;
 const supports=base?[...base.parts,...(stairs?.parts??[])]:[];
 const supportFaces=supports.flatMap(q=>q.surfaces.map(p=>({p,base:true})));
 const sectionFaces=body.faces.concat(supportFaces);
 const sectionPoints=pts.concat(supports.flatMap(q=>[q.p[0],[q.p[0][0],q.bottom,q.p[0][2]]]),
  stairs?.parts.flatMap(q=>q.p)??[]);
 const front=frontOf(m.opening),side=cross([0,1,0],front);
 const direction=(horizontal,up,depth)=>add(add(side.map(x=>x*horizontal),[0,up,0]),front.map(x=>x*depth));
 function draw(dir,rect){
  const view=projection(body,dir),map=fit(pts.map(view.to),rect);
  for(const f of view.faces)poly(f.q.map(map),m.glassCells?.has(f.faceKey)?[180,220,229]:paper);
  for(const [a,b] of view.lines)line(map(a),map(b),ink,.28);
 }
 head('Общий вид конструкции','СБОРКА');
 draw(direction(-1.65,.57,1),[17,43,173,133]);
 draw(direction(1.65,.57,-1),[204,62,73,87]);
 text(m.opening?'Со стороны входа':'Передний вид',18,180,10,muted);
 text('С обратной стороны',204,155,9,muted);
 head('Фасады и сечение','СБОРКА');
 draw(front,[16,47,122,53]);
 draw(side,[158,47,122,53]);
 text('Фасад',16,106,10,muted);
 text('Боковой вид',158,106,10,muted);

 const roots=m.parts.filter(p=>p.dir!=='top').map(p=>[p.x,0,p.z]);
 let ends=null,distance=0;
 for(const [i,a] of roots.entries())for(const b of roots.slice(i+1)){
  const d=dist(a,b);if(d>distance){ends=[a,b];distance=d}
 }
 const sectionFront=!m.opening&&ends?unit(sub(ends[1],ends[0])):front;
 const sectionSide=cross([0,1,0],sectionFront),origin=m.opening?.cut.local([0,0,0])[0];
 const at=origin==null?dot(mean(ends??pts),sectionSide):-origin;
 function slice(sectionFront,sectionSide,at,rect){
 const toSection=p=>[dot(p,sectionFront),p[1]];
 const section=sectionPoints.map(toSection),map=fit(section,rect);
 for(const {p,base} of sectionFaces){
  const points=[];
  for(const [a,b] of ringLines(p)){
   const sa=dot(a,sectionSide)-at,sb=dot(b,sectionSide)-at;
   if(Math.abs(sa)<1e-7)points.push(a);
   if(sa*sb< -1e-14)points.push(a.map((x,i)=>x+(b[i]-x)*sa/(sa-sb)));
  }
  const unique=points.filter((p,i)=>!points.slice(0,i).some(q=>dist(p,q)<1e-7));
  const segments=unique.length===2?[unique]:unique.length>2?ringLines(unique):[];
  for(const [a,b] of segments)line(map(toSection(a)),map(toSection(b)),base?ink:green,base ? .19 : .53);
 }

 const extent=pts.map(toSection);
 const span=axis=>{
  let low=Infinity,high=-Infinity;
  for(const p of extent){low=Math.min(low,p[axis]);high=Math.max(high,p[axis])}
  return fmt(1000*(axis===1?high:high-low),0)+' мм';
 };
 return [span(0),span(1)];
 }
 const span=slice(sectionFront,sectionSide,at,[20,116,149,58]);
 text('Продольное сечение',16,181,10,muted);
 text('Глубина сборки '+span[0],185,130,10);
 text('Высота над полом '+span[1],185,141,10);
 text('Габариты без основания',185,159,9,muted);
 if(m.cutHeight>0)text('Срез снизу '+fmt(m.cutHeight*1000)+' мм',185,170,10,green);
 if(m.skirtHeight>0)text('Юбка '+fmt(m.skirtHeight*1000)+' мм',185,149,10,green);
 head('Обратные фасады и поперечное сечение','СБОРКА');
 draw(direction(0,0,-1),[16,47,122,53]);
 draw(direction(-1,0,0),[158,47,122,53]);
 text('Задний фасад',16,106,10,muted);
 text('Противоположный боковой вид',158,106,10,muted);
 const centre=roots[0]??mean(pts);
 const across=slice(sectionSide,sectionFront,dot(centre,sectionFront),[20,116,149,58]);
 text('Поперечное сечение через центр первого купола',16,181,10,muted);
 text('Ширина сборки '+across[0],185,140,10);
 text('Высота над полом '+across[1],185,151,10);
 for(const joint of m.joints??[]){
  const centres=[joint.a,joint.b].map(id=>m.parts.find(p=>p.id===id)).filter(Boolean).map(p=>[p.x,0,p.z]);
  if(centres.length!==2||dist(...centres)<1e-6)continue;
  const axis=unit(sub(centres[1],centres[0])),normal=cross([0,1,0],axis);
  head('Сечение по осям куполов '+joint.a+' и '+joint.b,'СОЕДИНЕНИЯ');
  slice(axis,normal,dot(centres[0],normal),[18,46,261,110]);
  text('Сечение всей сборки в плоскости центров двух куполов. Высота прохода проверяется отдельно.',16,177,9,muted);
 }
 if(cat){
  api.guide?.section('Ведомость панелей оболочки');
  skinSheets(m,cat,api);
 }
 if(!accessories)return;
 api.guide?.section('Основание и опоры');
 foundationSheets(base,api);
 const plans=deckPlan(m.source??m,accessories.deck??0);
 if(!plans.length)return;
 api.guide?.section('План основания и террасы');
 head('План основания и террасы','ОСНОВАНИЕ');
 const horizontal=p=>[dot(p,side),dot(p,front)],toPlan=p=>horizontal([p.x,0,p.y]);
 const walking=stairs?.parts.filter(q=>['landing','tread','apron'].includes(q.kind))??[];
 const mapPlan=fit(plans.flatMap(p=>p.rim.map(toPlan)).concat(walking.flatMap(q=>q.p.map(horizontal))),[16,47,158,125]);
 for(const {rim,ring,piles} of plans){
  const project=p=>mapPlan(toPlan(p));
  poly(rim.map(project),[234,222,194]);
  poly(ring.map(project),accessories.heatedFloor===false?paper:[220,224,222]);
  for(const [a,b] of ringLines(rim))line(project(a),project(b),ink,.26);
  for(const [a,b] of ringLines(ring))line(project(a),project(b),green,.47);
  api.doc.setDrawColor(...ink);
  for(const p of accessories.deck>0?piles:[])api.doc.circle(...project(p),.8,'S');
 }
 for(const board of base.terrace.boards){
  const points=board.p.map(p=>mapPlan(horizontal(p)));
  for(const [a,b] of ringLines(points))line(a,b,muted,.09);
 }
 for(const part of walking){
  const points=part.p.map(p=>mapPlan(horizontal(p)));
  poly(points,[234,222,194]);
  for(const [a,b] of ringLines(points))line(a,b,ink,.18);
 }
 if(stairs?.hinge){
  const {pivot,width}=stairs.hinge,[x,z]=horizontal(pivot);
  let end=mapPlan([x+width,z]);
  for(let i=1;i<=16;i++){
   const angle=Math.PI*i/32,next=mapPlan([x+width*Math.cos(angle),z+width*Math.sin(angle)]);
   line(end,next,green,.16);end=next;
  }
  line(mapPlan([x,z]),end,green,.38);
 }
 text('Зелёный контур · стены',185,56,10);
 if(accessories.deck>0)text('Точки · опоры террасы',185,67,10);
 text(stairs&&!accessories.deck?'Без круговой террасы':'Выступ настила '+fmt(accessories.deck??0)+' м',185,84,10);
 text('Отметка настила '+fmt(deckTop*1000,0)+' мм',185,95,10);
 text('Отметка земли '+fmt(deckGround*1000,0)+' мм',185,106,10);
 text(accessories.heatedFloor===false?'Заливной пол выключен':'Заливной пол включён',185,123,10);
 if(stairs){
  const {width,rises,rise,tread,run}=stairs,mm=v=>fmt(v*1000,0);
  text('Лестница · '+(rises-1)+' проступей, '+rises+' подъёмов',185,138,10,green);
  text('Ширина '+mm(width)+' мм · вылет '+mm(run)+' мм',185,148,9);
  text('Проступь '+mm(tread)+' мм · подъём '+fmt(rise*1000,1)+' мм',185,158,9);
  const landing=walking.find(p=>p.kind==='landing');
  if(landing)text('Площадка '+mm(landing.width)+' × '+mm(landing.depth)+' мм',185,168,9);
 }

 text('Несущие опоры дома показаны на отдельном плане основания.',16,181,9,muted);
}

export function moduleAxonometry(panel,api,rect){
 const {line,poly,fit,ink,paper}=api;
 const edge=panel.edges[0];
 if(!edge)return;
 const u=unit(sub(edge.b,edge.a)),v=cross(panel.n,u);
 const project=basis(unit(add(add(u.map(x=>.46*x),v.map(x=>-.68*x)),panel.n)));
 const map=fit(panel.fragments.flat().map(project),rect);
 for(const fragment of panel.fragments)poly(fragment.map(p=>map(project(p))),paper);
 for(const {a,b} of panel.edges)line(map(project(a)),map(project(b)),ink,.32);
}

export function entryPanelDrawings(opening,api){
 const {head,text,line,poly,fit,fmt,ink,paper,muted}=api;
 const labels={centre:'Центральная часть',header:'Перемычка','shoulder--1':'Левое плечо','shoulder-1':'Правое плечо'};
 const sides=['левый','правый','нижний','верхний','левый скос','правый скос'];
 const sideLabel=key=>labels[key]??key
  .replace(/^wing-([01])-(upper|lower)$/,(all,side,part)=>(side==='0'?'Левое крыло':'Правое крыло')+' · '+(part==='upper'?'верх':'низ'))
  .replace(/^(return|cheek)-(\d+)$/,(all,kind,i)=>(kind==='return'?'Внутренняя плоскость':'Наружная плоскость')+' · '+sides[i]);
 if(opening.reference)entrySheetDrawings(opening,api);
 for(const [name,panels] of [['Откосы входа',opening.reference?null:opening.panels?.reveals],['Козырёк',opening.panels?.canopy]]){
  if(!panels?.length)continue;
  for(const panel of panels){
   const triangles=panel.triangles;
   if(!triangles.length)continue;
   const [a,b,c]=triangles[0].points,n=unit(cross(sub(b,a),sub(c,a)));
   const project=basis(n),map=fit(triangles.flatMap(t=>t.points.map(project)),[18,58,136,104]);
   for(let start=0;start<triangles.length;start+=14){
    head(name+' · '+sideLabel(panel.kind),'ПАНЕЛИ ВХОДА');
    for(const t of triangles)poly(t.points.map(p=>map(project(p))),paper);
    for(const e of panel.edges)line(map(project(e.a)),map(project(e.b)),ink,.33);
    text('Контур в проекции по первой грани',18,176,9,muted);
    text('Грань       Стороны, мм',161,50,9,muted);
    text('Углы, °',228,50,9,muted);
    text('Площадь '+fmt(panel.area,3)+' м²',161,176,9,muted);
    triangles.slice(start,start+14).forEach((t,i)=>{
     const y=59+i*8,index=start+i;
     text(index+1,161,y,9);
     text(t.sides.map(s=>fmt(s*1000)).join(' / '),176,y,8);
     text(t.angles.map(a=>fmt(a)).join(' / '),228,y,8);
     const [x,z]=map(project(mean(t.points)));
     text(index+1,x,z,7,ink,'center')
    });
   }
  }
 }
}
