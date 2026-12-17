// 1000-unit square shared between the bilingual web plates and A4 pages.
import {bounds,decimal,oval} from './project-plan-geometry.mjs';

const dark='#121310',paper='#ffffff',ink='#454640',grey='#898a81',light='#c7c8bf';
const metres=(n,d=2)=>[decimal(n,d)+' м',decimal(n,d,true)+' m'];
const pair=(n,ru,en)=>[n+' '+ru,n+' '+en];
const format=(n,d=1)=>[decimal(n,d)+' м²',decimal(n,d,true)+' m²'];
const trim=n=>Math.round(n*100)/100;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const flat=([x,,z])=>[x,z],plane=p=>[p.x,0,p.y];
const datum=(plan,[x,y,z])=>{const [u,v]=plan.shell.world(x,z);return [u,y,v]};
function chart(kind,title,note){
 const sheet={kind,title,note,paths:[],labels:[]};
 const line=(p,w=1,color=dark,kind='',dash,fill,closed=false)=>{
  if(p.length>1)sheet.paths.push({p,w,color,kind,dash,fill,closed});
 };
 const polygon=(p,w=1,color=dark,fill=paper,kind)=>line(p,w,color,kind,null,fill,true);
 const dotAt=(p,r=5,color=dark,fill=color)=>polygon(oval(p,r,r,16),1.6,color,fill);
 function text(p,words,size=27,align='left',hand=false,limit=220){
  sheet.labels.push({p,words,size,align,hand,limit});
 }
 function tag(y,right,name,measure,from){
  const x=right?973:27,d=right?-1:1;
  const end=x+d*198,align=right?'right':'left';
  text([x,y-9],name,38,align,true,197);
  text([x,y+34],measure,24,align,false,197);
  line([[x,y],[end,y]],1.8);
  if(from){
   line([[end,y],[end+17*d,y],from],1.3,ink);
   dotAt(from,4,dark,paper);
  }
 }
 return {sheet,line,polygon,dotAt,text,tag};
}

function project(points,[x,y,w,h]){
 const [l,r,a,b]=bounds(points),scale=Math.min(w/(r-l),h/(b-a));
 const at=([u,v])=>[x+w/2+(u-(l+r)/2)*scale,y+h/2+(v-(a+b)/2)*scale];
 return {at,scale};
}

// Engraved reflections clipped to the actual polygon, with clear white gaps.
function hatch(p,pen,spacing=8,darkFill=true){
 const p0=p.map(([x,y])=>[x+y,y-x]);
 const [lo,hi]=bounds(p0);
 for(let u=lo+spacing;u<hi;u+=spacing){
  const crossings=[];
  for(const [i,[x,y]] of p0.entries()){
   const [a,b]=p0.at(i-1);
   if((a<=u)===(x<=u))continue;
   crossings.push(y+(u-x)*(b-y)/(a-x));
  }
  crossings.sort((a,b)=>a-b);
  for(let i=1;i<crossings.length;i+=2){
   const a=crossings[i-1]+2,b=crossings[i]-2;
   if(b>a)pen.line([[(u-a)/2,(u+a)/2],[(u-b)/2,(u+b)/2]],darkFill?1.55:1,darkFill?paper:grey,'hatch');
  }
 }
}
function extremes(p){
 const edge=(sign)=>p.reduce((best,q)=>sign*q[0]>sign*best[0]?q:best);
 return [edge(-1),edge(1)];
}

export {dark,paper,ink,grey,light,metres,pair,format,trim,escape,flat,plane,datum,chart,project,hatch,extremes};
