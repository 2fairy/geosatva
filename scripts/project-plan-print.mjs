import {readFile} from 'node:fs/promises';
import {pdfTools} from '../src/pdf-runtime.js';
import {deckTop,soffit,mattress,mid} from '../src/space-zones.js';
import {spanAt,cutBox} from '../src/space-contours.js';
import {specs,limits} from './project-plan-drawing.mjs';
import {ink,lead,green,sage,stone,ash,mist,blue,water,paper,wood,leaf,decimal,box,bounds,lerp} from './project-plan-geometry.mjs';

const index=i=>String(i+1).padStart(2,'0');
const near=([x,z],[a,b])=>Math.hypot(x-a,z-b);
function pageTools(doc){
 function text(t,x,y,size=9,color=ink,align='left',max=Infinity){
  doc.setFontSize(size);
  const w=doc.getTextWidth(t);
  if(w>max)doc.setFontSize(size*max/w);
  doc.setTextColor(color);
  doc.setDrawColor(color);
  doc.setLineWidth(doc.getFontSize()*25.4/72*(size>=12?.04:.022));
  doc.text(t,x,y,{align,renderingMode:'fillThenStroke'});
 }
 function path({p,stroke,w,fill,dash,closed}){
  if(!p.length||(!stroke&&!fill))return;
  if(stroke){doc.setDrawColor(stroke);doc.setLineWidth(w)}
  if(fill)doc.setFillColor(fill);
  if(dash)doc.setLineDashPattern(dash,0);
  const delta=p.slice(1).map(([x,y],i)=>[x-p[i][0],y-p[i][1]]);
  doc.lines(delta,...p[0],[1,1],stroke?(fill?'FD':'S'):'F',closed);
  if(dash)doc.setLineDashPattern([],0);
 }
 function line(a,b,stroke=ash,w=.16,dash=null){path({p:[a,b],stroke,w,dash})}
 function disk(p,r,fill,stroke=null,w=.2){
  if(stroke){doc.setDrawColor(stroke);doc.setLineWidth(w)}
  doc.setFillColor(fill);
  doc.circle(...p,r,stroke?'FD':'F');
 }
 return {doc,text,path,line,disk};
}
function dimensions({doc,line,text},view,g){
 const {at,extents:[l,r,a,b],bounds:[x0,,y0]}=g;
 const [x,y]=at([l,a]),[u,v]=at([r,b]),top=y0-6,left=x0-7;
 const point=(k,val)=>at(view.measure.find(p=>p[k]===val));
 const tick=(x,y)=>line([x-1.08,y+1.08],[x+1.08,y-1.08],lead,.27);
 for(const i of [l,r]){
  const [sx,sy]=point(0,i);
  line([sx,sy-1.3],[sx,top-2.6],ash,.13);tick(sx,top);
 }
 for(const i of [a,b]){
  const [sx,sy]=point(1,i);
  line([sx-1.3,sy],[left-2.6,sy],ash,.13);tick(left,sy);
 }
 line([x-2,top],[u+2,top],stone,.17);
 line([left,y-2],[left,v+2],stone,.17);
 text(decimal(r-l,3)+' м',(x+u)/2,top-1.7,8.5,lead,'center');
 const h=decimal(b-a,3)+' м';
 doc.text(h,left-1.8,(y+v+doc.getTextWidth(h))/2,{angle:90,renderingMode:'fillThenStroke'});
}
function ruler({path,text},g){
 const step=g.k>16?.5:1,x=14,y=186.1,w=step*g.k;
 for(let i=0;i<4;i++)path({p:box([x+i*w/2,x+(i+1)*w/2,y-1.28,y]),stroke:ink,w:.15,fill:i%2?paper:ink,closed:true});
 for(const i of [0,1,2])text(i===2?i*step+' м':String(i*step).replace('.',','),x+i*w,y-2.55,7,lead,i===0?'left':'center');
}
function legend({line,path,text},view){
 const items=[];
 const has=k=>view.shapes.some(s=>s.kind===k);
 if(has('window'))items.push(['Проекция окон',blue,null,water]);
 if(has('route'))items.push(['Проход',sage,[1.5,1.1]]);
 if(has('standing'))items.push(['Высота от '+limits.standingHead+' м',stone,[.8,.65]]);
 if(has('headroom'))items.push(['От '+decimal(limits.landingMin,1)+' м над настилом',sage,[1.6,.95]]);
 if(has('overhead'))items.push(['Антресоль',lead,[2.2,1]]);
 if(has('tray'))items.push(['Подвесные лотки',green,[1,.65]]);
 if(has('rib'))items.push(['Проекция рёбер',stone]);
 const gap=Math.min(43,133/items.length);
 items.forEach(([name,color,dash,fill],i)=>{
  const x=55+i*gap;
  if(fill)path({p:box([x,x+6,183.65,186.1]),stroke:color,fill,w:.15,closed:true});
  else line([x,184.87],[x+6,184.87],color,.28,dash);
  text(name,x+7.7,185.87,7.5,lead,'left',gap-8.5);
 });
}
function distanceTo(a,p,q){
 const s=(q[0]-p[0])**2+(q[1]-p[1])**2;
 const k=s?Math.max(0,Math.min(1,((a[0]-p[0])*(q[0]-p[0])+(a[1]-p[1])*(q[1]-p[1]))/s)):0;
 return near(a,lerp(p,q,k));
}
function numbering(sheet,view,g){
 const {disk,text,line}=sheet;
 // Place keys close to their targets but outside the dense fixture lines.
 // A white halo keeps leader crossings legible in a monochrome print.
 const segments=[],placed=[],points=view.marks.map(m=>g.at(m.p));
 for(const s of view.shapes){
  if(!s.stroke||s.w<.14)continue;
  const p=s.p.map(g.at);
  for(let i=s.closed?0:1;i<p.length;i++)segments.push([p.at(i-1),p[i],s.w]);
 }
 for(const [i,p] of points.entries()){
  let best=Infinity,at=p;
  for(const r of [6.8,9,12,16,20]){
   for(let j=0;j<16;j++){
    const t=j*Math.PI/8,a=[p[0]+r*Math.cos(t),p[1]+r*Math.sin(t)];
    if(a[0]<g.bounds[0]-2||a[1]<g.bounds[2]-1||a[0]>184||a[1]>177)continue;
    if(placed.some(q=>near(q,a)<7)||points.some(q=>near(q,a)<4))continue;
    let score=r*.45+(j%2)*.5;
    for(const [u,v,w] of segments){
     if(a[0]<Math.min(u[0],v[0])-4||a[0]>Math.max(u[0],v[0])+4||
        a[1]<Math.min(u[1],v[1])-4||a[1]>Math.max(u[1],v[1])+4)continue;
     score+=Math.max(0,4-distanceTo(a,u,v))*w*5;
     if(score>best)break;
    }
    for(const q of placed)if(distanceTo(q,p,a)<3.6)score+=25;
    if(score<best){best=score;at=a}
   }
   if(best<=(r+1)*.45)break;
  }
  placed.push(at);
  line(p,at,paper,.78);line(p,at,green,.2);
  disk(p,.55,green,paper,.21);
 }
 placed.forEach(([x,y],i)=>{
  disk([x,y],2.96,green,paper,.36);
  text(index(i),x,y+.91,7, paper,'center');
 });
}
function section(sheet,plan,view){
 // Same orthogonal slice as the editor's section mode, through the bed,
 // through the steps of a basin, through a suspended tray, or at centre.
 const {line,text,path}=sheet,c=plan.best,loft=view.level==='loft';
 const pool=c.items?.find(q=>q.pool)?.pool;
 const gantry=view.level==='garden'&&c.gantry;
 const axis=pool||loft?0:2,k=axis/2;
 const position=pool?pool.center[0]:loft?mid(c.bed)[0]:gantry?gantry.trays[0].z:0;
 const profile=plan.bands.profile.vertical(axis,position);
 if(profile.length<3)return;
 const [l,r,,peak]=bounds(profile),low=pool?.bottom??0;
 const top=Math.max(121,86.4+(view.marks.length-1)*10+9);
 const limit=Math.min(75/(r-l),(177-top-5)/(peak-low));
 const scale=[75,80,100,125,150,175,200,250,300,400].find(n=>1000/n<=limit);
 if(!scale)return;
 const s=1000/scale,y0=177+low*s;
 const at=([u,h])=>[237+(u-(l+r)/2)*s,y0-h*s];
 const domain=(points,fill,stroke=lead,w=.18)=>path({p:points.map(at),closed:true,fill,stroke,w});
 const stroke=(u,v,color=lead,w=.18,dash)=>line(at(u),at(v),color,w,dash);
 const label=pool?'РАЗРЕЗ ЧАШИ':loft?'РАЗРЕЗ ЧЕРЕЗ КРОВАТЬ':gantry?'РАЗРЕЗ ЧЕРЕЗ ЛОТОК':'ПРОФИЛЬ ПО ЦЕНТРУ';
 line([197,top-5],[283,top-5]);
 text(label,197,top,7.8,green);
 text('1 : '+scale,283,top,7.8,lead,'right');
 domain(profile,paper,ink,.35);
 if(pool){
  const [a,b]=spanAt(pool.outer,k,position),[x,z]=spanAt(pool.inner,k,position);
  domain(box([a,b,low,pool.top]),wood);
  domain(box([x,z,pool.base,pool.top]),paper);
  domain(box([x,z,pool.base,pool.waterY]),water,blue);
  for(const [items,base] of [[pool.parts.inside,pool.base],[pool.parts.steps,0]]){
   for(const q of items){
    const cut=spanAt(q.shape,k,position);
    if(cut)domain(box([...cut,base,q.top]),paper);
   }
  }
  stroke([x,pool.waterY],[z,pool.waterY],green,.24);
 }else if(loft){
  const span=spanAt(c.deckShape,k,position);
  if(span){
   let edge=span[0];
   const cuts=(c.hammock?.nets??[]).filter(n=>n.box[0]<position&&position<n.box[1]).sort((a,b)=>a.box[2]-b.box[2]);
   for(const {box:[L,R,A,B],sag} of cuts){
    if(A>edge)domain(box([edge,A,soffit,deckTop]),wood);
    const t=Math.max(0,Math.min(1,(position-L-.019)/(R-L-.038)));
    const atWeb=q=>[A+.019+(B-A-.038)*q,deckTop-.019-sag*16*t*(1-t)*q*(1-q)];
    for(let i=0;i<16;i++)stroke(atWeb(i/16),atWeb((i+1)/16),ink,.28);
    edge=B;
   }
   if(edge<span[1])domain(box([edge,span[1],soffit,deckTop]),wood);
  }
  const q=c.bed;
  domain(box([q[2],q[3],deckTop,deckTop+mattress]),leaf,green);
  const parts=c.familyBath?[c.familyBath.hallShape,...c.familyBath.wings.map(w=>w.shape)]:[c.bathShape];
  for(const part of parts){
   const core=spanAt(part,k,position);
   if(core)domain(cutBox(profile,[...core,0,soffit]),null,stone);
  }
  stroke([l,deckTop],[r,deckTop],sage,.15,[1,.75]);
  text('+'+decimal(deckTop),281,at([0,deckTop])[1]+.9,7,green,'right');
 }else{
  if(gantry)for(const tray of gantry.trays){
   const span=spanAt(tray.shape,k,position);
   if(!span)continue;
   const y=gantry.rings[tray.level].y;
   domain(box([...span,tray.bottom,tray.bottom+tray.h]),leaf,green);
   for(const u of span)stroke([u,tray.bottom+tray.h],[u,y],stone,.18);
   stroke([span[0],y],[span[1],y],lead,.33);
  }
  const span=spanAt(profile,1,limits.standingHead);
  if(span){
   stroke([span[0],2],[span[1],2],sage,.18,[1,.75]);
   text('2 м',237,y0-2*s-1.6,7.3,green,'center');
  }
 }
}
function notes(sheet,plan,view){
 const {text,line}=sheet,x=197,r=283;
 text('ПАРАМЕТРЫ',x,39,8,green);
 specs(plan,view.level).forEach(([name,value],i)=>{
  const y=49+i*7.3;
  text(name,x,y,9,lead);text(value,r,y,9.5,ink,'right');
 });
 line([x,69],[r,69],ash,.17);
 text(view.level==='garden'?'ПОДВЕСНАЯ СИСТЕМА':'ЭКСПЛИКАЦИЯ',x,77,8,green);
 const step=Math.min(10,89/Math.max(1,view.marks.length-1));
 view.marks.forEach(({ru,detail,count},i)=>{
  const y=86.4+i*step;
  const comment=[count>1?count+' шт.':'',detail].filter(Boolean).join(' · ');
  text(index(i),x,y,8,green);
  text(ru,x+8,y,9.4,ink,'left',comment?35:65);
  text(comment,r,y,8,lead,'right',42);
  if(i<view.marks.length-1)line([x,y+step*.42],[r,y+step*.42],mist,.115);
 });
 if(view.marks.length<=6)section(sheet,plan,view);
 const pool=plan.best.items?.find(i=>i.pool)?.pool;
 if(pool)text('Глубина воды '+decimal(pool.waterDepth)+' м',x,185.9,9,green);
 else if(plan.best.hammock&&view.level==='loft')text('Сетка для отдыха · '+decimal(plan.best.hammock.area)+' м²',x,185.9,8.3,green);
 else if(plan.best.upper&&view.level==='floor')text('На листе 02 показана антресоль',x,185.9,8.3,green);
 else if(plan.best.gantry&&view.level==='floor')text('На листе 02 показаны подвесные лотки',x,185.9,8.3,green);
}
function page(doc,item,plan,view,g,i,count){
 const sheet=pageTools(doc),{text,path,line}=sheet,loft=view.level==='loft',garden=view.level==='garden';
 const title=loft?'Антресоль  /  +'+decimal(deckTop)+' м':garden?'Подвесные посадки':plan.canopy?'План на уровне земли':'План первого уровня';
 doc.setLineCap('round');doc.setLineJoin('round');
 text('ГЕОСАТВА     /     '+item.code.toUpperCase(),14,12,8.4,green);
 text(item.title[0],13.55,23,20,ink,'left',169);
 text(title,197,22.4,12,ink);
 text(index(i)+' / '+String(count).padStart(2,'0'),283,12,8.4,green,'right');
 line([14,28],[283,28],lead,.24);
 line([191,34],[191,187],ash,.16);
 for(const s of view.shapes)path({...s,p:s.p.map(g.at)});
 dimensions(sheet,view,g);
 numbering(sheet,view,g);
 notes(sheet,plan,view);
 ruler(sheet,g);
 legend(sheet,view);
 line([14,191.4],[283,191.4],lead,.24);
 const note=garden?'Лотки показаны в проекции на пол. Высоты отсчитаны от пола.':
  loft?'Размеры даны по контуру антресоли. Высота указана от поверхности настила.':
  'Габариты даны по внутреннему контуру у пола. Мебель и оборудование показаны условно.';
 text(note,14,198.8,8,lead);
 text('План 1 : '+g.denominator+'     /     Печать А4 в масштабе 100 %',283,198.8,8,green,'right');
}
let manrope;
export async function printPlans(item,plan,views,project){
 const [PDF]=await pdfTools();
 const doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 manrope??=readFile(new URL('../assets/manrope-variable.ttf',import.meta.url),'base64');
 doc.addFileToVFS('Manrope.ttf',await manrope);
 doc.addFont('Manrope.ttf','Manrope','normal');
 doc.setFont('Manrope','normal');
 doc.setProperties({author:'GeoSatva',title:'Геосатва · '+item.title[0],subject:'Схема планировки и расстановка мебели'});
 for(const [i,view] of views.entries()){
  if(i)doc.addPage();
  const g=project(view,[27,45,154,124],true);
  page(doc,item,plan,view,g,i,views.length);
 }
 return new Uint8Array(doc.output('arraybuffer'));
}
