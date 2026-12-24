import {add,sub,mul,mean,unit,cross,dot} from './geometry.js';
import {outline,course,footprint,lookoutPlan} from './timber-lookout-plan.js';

const up=[0,1,0],{x:cx,z:cz}=lookoutPlan.studio;

// Each course shares its edges with the next. The nearest two nodes of
// each lower ring are on the vertical planes of the entry reveals. This
// gives the glass room a full-height slot even at its minimum diameter.
function studio(b,y,r){
 const n=10,a=Math.PI/n,center=[cx,y,cz],height=2.25+.31*r,half=.634;
 const ring=(radius,h,stagger=false)=>Array.from({length:n},(_,i)=>{
  const t=(2*i-1+(stagger?1:0))*a;
  if(!stagger&&i<2)return add(center,[i?half:-half,h,Math.sqrt(radius**2-half**2)]);
  return add(center,[radius*Math.sin(t),h,radius*Math.cos(t)]);
 });
 const base=ring(r,0),belt=ring(.94*r,1.22),head=ring(.755*r,2.34);
 const upper=ring(.425*r,2.25+.213*r,true),peak=add(center,[0,height,0]);
 function pane(p,kind='glass',name='Стеклопакет студии',normal=sub(mean(p),center)){
  const thickness=kind==='trim'?.027:0;
  const axis=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  const lift=mul(axis,dot(normal,axis)<0?-thickness:thickness);
  const {n}=b.panel(thickness?p.map(v=>add(v,lift)):p,kind,name,{normal,rim:false,thickness});
  p.forEach((v,i)=>{
   const w=p[(i+1)%p.length];
   if(v[1]===y&&w[1]===y){
    const shift=[-.05*n[0],.0375,-.05*n[2]];
    b.beam(add(v,shift),add(w,shift),.098,.075,'wood','Нижняя обвязка студии');
   }else{
    const end=(p,q)=>p[1]===y?add(p,mul(sub(q,p),.075/(q[1]-y))):p;
    const entry=v[2]===front&&w[2]===front;
    b.edge(end(v,w),end(w,v),n,entry?'base':'wood',entry?'Рама студии':'Ребро TRIA',
     entry?.082:.054,entry?.106:.092);
   }
  });
 }
 const front=base[0][2]+.16;
 for(let i=0;i<n;i++){
  const j=(i+1)%n,k=(i+n-1)%n;
  if(i){
   const [l,h]=i%2?[i,j]:[j,i];
   pane([base[l],base[h],belt[h]]);
   pane([base[l],belt[h],belt[l]]);
   pane([belt[l],belt[h],head[l]]);
   pane([belt[h],head[h],head[l]]);
  }
  pane([head[i],head[j],upper[i]]);
  pane([head[i],upper[i],upper[k]]);
  pane([upper[k],upper[i],peak]);
 }
 const toes=[0,1].map(i=>[cx+(i?half:-half),y,front]);
 const shoulders=toes.map(v=>add(v,[0,2.15,0]));
 const lintel=toes.map((v,i)=>add(v,[i?-.105:.105,2.315,0]));
 for(const i of [0,1]){
  const normal=[i?1:-1,0,0];
  pane([base[i],belt[i],head[i],shoulders[i],toes[i]],'glass','Боковой свет входа',normal);
  pane([shoulders[i],head[i],lintel[i]],'trim','Скос входа в студию',add(normal,up));
 }
 pane([head[0],head[1],lintel[1],lintel[0]],'trim','Козырёк студии',up);
 const domeOutline=[base[0],...toes,...base.slice(1)].map(([x,,z])=>[x,z]);
 return {domeOutline,domeArea:footprint(domeOutline),domeHeight:height,front,studioCenter:[cx,cz]};
}

function parapet(b,y){
 const {guardInset}=lookoutPlan;
 const corners=outline(guardInset);
 course(b,guardInset,y+1.052,.05,.036,'wood','Поручень террасы');
 for(const [i,[x,z]] of corners.entries()){
  const [u,v]=corners[(i+1)%corners.length],n=Math.ceil(Math.hypot(u-x,v-z)/1.8);
  const point=(k,h)=>[x+(u-x)*k/n,y+h,z+(v-z)*k/n];
  // Stop each cable at the actual face of the post, including the two
  // diagonal bays. The wire is represented by a 7 mm square section.
  const width=k=>!k||k===n?.034:.024;
  const margin=k=>n*width(k)/(2*Math.max(Math.abs(u-x),Math.abs(v-z)));
  for(let k=0;k<n;k++){
   const a=k+margin(k),d=k+1-margin(k+1);
   b.beam(point(k,0),point(k,.043),.035,.035,'steel','Опора стойки ограждения');
   b.beam(point(k,.043),point(k,1.034),width(k),width(k),'steel','Стойка тросового ограждения');
   for(let j=1;j<=9;j++){
    const h=1.034*j/10;
    b.beam(point(a,h),point(d,h),.007,.007,'steel','Струна ограждения');
   }
  }
 }
}

// Local coordinates are relative to the deck. Each separate furnishing
// reserves its own rectangular plan envelope, excluding the spaces between.
function furniture(b,y){
 const footprints=[];
 function reserve(name,x,z,w,d){
  footprints.push({name,x,z,w,d});
 }
 const beam=(p,q,w,d,name,kind='furniture')=>b.beam(add(p,[0,y,0]),add(q,[0,y,0]),w,d,kind,name);
 function slab(x,z,w,d,h,t,name,kind='furniture'){
  beam([x-w/2,h-t/2,z],[x+w/2,h-t/2,z],d,t,name,kind);
 }
 function legs(x,z,w,d,h,t,name){
  for(const u of [-1,1])for(const v of [-1,1]){
   const X=x+u*(w-t)/2,Z=z+v*(d-t)/2;
   beam([X,0,Z],[X,h,Z],t,t,name);
  }
 }
 for(const x of [-3.79,-2.974]){
  const z=1.846;
  reserve('Шезлонг',x,z,.72,1.82);
  legs(x,z,.68,1.56,.23,.065,'Ножка шезлонга');
  for(const s of [-1,1]){
   const X=x+s*.325;
   beam([X,.27,z-.91],[X,.27,z+.91],.07,.08,'Рама шезлонга');
   beam([X,.31,z-.68],[X,.76,z-.68],.045,.045,'Подкос спинки');
   beam([X,.31,z-.1],[X,.85,z-.79],.06,.058,'Рама спинки');
  }
  for(let k=0;k<14;k++)slab(x,z-.845+.13*k,.58,.108,.3,.04,'Рейка шезлонга');
  slab(x,z+.445,.58,.91,.39,.08,'Матрас шезлонга','linen');
  beam([x,.351,z-.07],[x,.891,z-.76],.58,.086,'Спинка шезлонга','linen');
  const cushion=t=>[x,.351+.54*t+.086*.69/Math.hypot(.54,.69),z-.07-.69*t+.086*.54/Math.hypot(.54,.69)];
  beam(cushion(.805),cushion(.965),.45,.086,'Подголовник','linen');
 }
 const tx=2.8,tz=1.91;
 reserve('Стол',tx,tz,1.06,.76);
 legs(tx,tz,.934,.65,.7,.063,'Ножка стола');
 for(let i=-3;i<=3;i++)slab(tx,tz+i*.109,1.06,.106,.75,.05,'Доска стола');
 for(const i of [-1,1])for(const v of [-1,1]){
  const x=tx+.268*i,z=tz+.6*v;
  reserve('Стул',x,z,.46,.46);
  legs(x,z,.42,.42,.405,.045,'Ножка стула');
  slab(x,z,.46,.46,.45,.045,'Сиденье');
  slab(x,z,.35,.35,.48,.03,'Подушка','linen');
  const back=(s,h)=>[x+s*.18,h,z+.2*v];
  for(const s of [-1,1])beam(back(s,.45),back(s,.87),.044,.044,'Стойка спинки');
  for(const h of [.72,.825])beam(back(-.87,h),back(.87,h),.04,.082,'Спинка стула');
 }
 for(const z of [-2.63,-.92]){
  const x=3.96;
  reserve('Кашпо',x,z,.58,1.06);
  slab(x,z,.58,1.06,.47,.47,'Кашпо','concrete');
  slab(x,z,.52,1.0,.49,.02,'Грунт','dark');
  // Folded blades of ornamental grass, rooted in three distinct clumps.
  for(let j=-1;j<=1;j++)for(let k=0;k<11;k++){
   const t=k*2.4+j+z,dir=[Math.cos(t),0,Math.sin(t)],side=mul([-dir[2],0,dir[0]],.045);
   const v=[x,y+.49,z+j*.265],h=.34+.31*(k%4)/3;
   const node=add(add(v,mul(dir,.125)),[0,h*.72,0]),tip=add(add(v,mul(dir,.27)),[0,h,0]);
   const a=add(node,side),d=sub(node,side);
   b.panel([v,a,tip],'plant','Лист',{normal:up});
   b.panel([v,tip,d],'plant','Лист',{normal:up});
  }
 }
 return {footprints,furnitureArea:footprints.reduce((sum,f)=>sum+f.w*f.d,0)};
}

export function buildTerrace(c,b){
 const y=2*c.height,dome=studio(b,y,c.diameter/2);
 parapet(b,y);
 const items=furniture(b,y);
 const passage=(name,x1,z1,x2,z2,width=1)=>({name,from:[x1,y,z1],to:[x2,y,z2],width,height:2.16});
 const openings=[
  passage('Выход на крышу',2.98,.005,2.98,.55),
  passage('Площадка крыши',2.98,.55,.98,.55),
  passage('К видовой стороне',.98,.55,.98,3.26),
  passage('К студии',.98,1.87,cx,1.87),
  passage('Вход в студию',cx,1.87,cx,cz,.94),
  passage('Видовой проход',-3.33,3.26,3.33,3.26,.96)
 ];
 const {guardInset,guardHalf,shaftGuard:s,shaft}=lookoutPlan;
 const {x0,x1,back,front}=shaft,m=(x0+x1)/2;
 const terraceOutline=outline(guardInset+guardHalf);
 // The arrival at the right-hand flight has no guard across its mouth.
 const lip=shaft.string/2+guardHalf;
 const wellOutline=[[x0-s,back-s],[x1+s,back-s],[x1+s,front+s],[x1-lip,front+s],
  [x1-lip,front],[m+lip,front],[m+lip,front+s],[x0-s,front+s]];
 const insideRail=footprint(terraceOutline);
 const shaftAndRails=footprint(wellOutline);
 const terrace=insideRail-shaftAndRails-dome.domeArea;
 return {...dome,...items,openings,terrace,terraceOutline,insideRail,shaftAndRails,
  freeArea:terrace-items.furnitureArea};
}
