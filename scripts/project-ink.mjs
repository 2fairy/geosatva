// One drawing in 1000-unit coordinates for the bilingual plates and A4 pages.
// Strokes, including the engraving, are plain paths in both formats.
import {bounds,decimal,oval,lerp,center} from './project-plan-geometry.mjs';

const dark='#090909',paper='#ffffff',ink='#282828',grey='#626262';
// Web plates keep the paper drawing underneath. A sheet opts in by path
// kind, so highlights follow cuts, projections and occlusion in paint order.
const olive='#8a8818',oliveText='#56550d',pale='#edecbb';
const focus={
 line:{color:olive},solid:{color:olive,fill:olive},
 tint:{fill:pale},edge:{color:olive,fill:pale},band:{color:pale}
};
const weight={fine:1.2,detail:2.4,outline:4.2,route:6};
const family='Manrope, sans-serif';
const metres=(n,d=2)=>[decimal(n,d)+' м',decimal(n,d,true)+' m'];
const pair=(n,ru,en)=>[n+' '+ru,n+' '+en];
const format=(n,d=1)=>[decimal(n,d)+' м²',decimal(n,d,true)+' m²'];
const count=n=>[String(n),String(n)];
const measure=(n,d=1,unit='м²')=>[decimal(n,d)+' '+unit,decimal(n,d,true)+' '+unit.replace('м','m')];
const trim=n=>Math.round(n*100)/100;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const flat=([x,,z])=>[x,z],plane=p=>[p.x,0,p.y];
const datum=(plan,[x,y,z])=>{const [u,v]=plan.shell.world(x,z);return [u,y,v]};
function chart(kind,title,note){
 const sheet={kind,title,note,paths:[],labels:[]};
 const keys={};
 let target,role;
 // Assign related contours, hatching and captions together, without
 // moving any path in front of the shapes that occlude it.
 function part(key,draw,ink){
  const previous=target,prevRole=role;
  target=key;role=ink;
  try{return draw()}finally{target=previous;role=prevRole}
 }
 const links=map=>Object.assign(keys,map);
 const line=(p,w=1,color=dark,kind='',dash,fill,closed=false)=>{
  if(p.length>1)sheet.paths.push({p,w,color,kind,dash,fill,closed,part:target??keys[kind],ink:role});
 };
 // A transparent interaction layer belongs to its host face. It is never
 // added to the print path list or the model's fabrication geometry.
 function overlay(p,part,ink='line',closed=false,w=ink==='pane'?weight.fine:weight.outline){
  if(p.length>1)(sheet.paths.at(-1).overlays??=[]).push({p,part,ink,closed,w});
 }
 const polygon=(p,w=1,color=dark,fill=paper,kind)=>line(p,w,color,kind,null,fill,true);
 const dotAt=(p,r=5,color=dark,fill=color,kind)=>polygon(oval(p,r,r,16),1.6,color,fill,kind);
 function web(webTitle,webNote,styles,webFacts){
  Object.assign(sheet,{webTitle,webNote,styles:{'focus-rule':focus.line,'focus-dot':focus.line,...styles}});
  if(webFacts)sheet.webFacts=webFacts;
 }
 function text(p,words,align='left',accent=false,limit=220,webWords,highlight=false,key=target){
  sheet.labels.push({p,words,align,limit,size:accent?28:18,weight:accent?650:500,webWords,highlight,part:key});
 }
 function tag(y,right,name,measure,from,web={}){
  const x=right?970:30,d=right?-1:1;
  const end=x+d*182,align=right?'right':'left',key=web.part??target;
  text([x,y-11],name,align,true,182,web.name,web.highlight,key);
  text([x,y+26],measure,align,false,182,web.value,false,web.valuePart??key);
  const rule=[[x,y],[end,y]];
  if(from)rule.push([end+16*d,y],from);
  part(web.leaderPart??key,()=>{
   line(rule,4.6,paper);
   line(rule,1.3,ink);
   line([[x,y],[x+24*d,y]],3.6,dark,web.highlight?'focus-rule':'');
   if(from)dotAt(from,4.5,dark,paper,web.highlight?'focus-dot':'');
  },'leader');
 }
 return {sheet,line,polygon,dotAt,text,tag,web,part,links,overlay};
}

function project(points,[x,y,w,h]){
 const [l,r,a,b]=bounds(points),scale=Math.min(w/(r-l),h/(b-a));
 const at=([u,v])=>[x+w/2+(u-(l+r)/2)*scale,y+h/2+(v-(a+b)/2)*scale];
 return {at,scale};
}

// Sweep parallel strokes over the polygon in a local orthonormal basis.
// Pairing the intersections also handles the concave section of the basin.
function sweep(p,angle,paint){
 const c=Math.cos(angle),s=Math.sin(angle);
 const shape=p.map(([x,y])=>[x*c+y*s,y*c-x*s]);
 const [lo,hi]=bounds(shape);
 const cut=(u,visit)=>{
  const crossings=[];
  for(const [i,[x,y]] of shape.entries()){
   const [a,b]=shape.at(i-1);
   if((a<=u)!==(x<=u))crossings.push(y+(u-x)*(b-y)/(a-x));
  }
  crossings.sort((a,b)=>a-b);
  for(let i=1;i<crossings.length;i+=2){
   const a=crossings[i-1],b=crossings[i];
   visit((v)=>[u*c-v*s,u*s+v*c],a,b);
  }
 };
 if(hi>lo)paint(lo,hi,cut);
}

function hatch(p,pen,spacing=5,angle=.72,color=ink,w=.83){
 sweep(p,angle,(lo,hi,cut)=>{
  for(let t=lo+spacing*.5;t<hi;t+=spacing)cut(t,(at,a,b)=>{
   if(b-a>3)pen.line([at(a+1.1),at(b-1.1)],w,color,'hatch');
  });
 });
}

// Black glass, a white rebate and a pair of glints. Keep the opaque
// highlight marks separate from the selectable, full-sized cassette.
function reflections(p,pen){
 const o=center(p);
 sweep(p,.71,(lo,hi,cut)=>{
  const width=hi-lo;
  if(width<8)return;
  const inner=p.map(q=>lerp(q,o,Math.min(.2,4.4/width)));
  pen.polygon(inner,1.2,paper,null,'glazing-rim');
  const step=Math.min(3.2,width*.048),mid=(hi+lo)/2;
  for(const sign of [-1,1])cut(mid+sign*step,(at,a,b)=>{
   if(b-a<12)return;
   const y=(a+b)*.5+(b-a)*sign*.025;
   const h=Math.min(width,b-a)*(sign===1?.17:.225);
   pen.line([at(y-h),at(y+h)],sign===1?1.15:1.75,paper,'reflection');
  });
 });
}

// Side light. Leave most of the paper untouched. The tapered run of
// cuts hugs the unlit end of the actual face and follows its orientation.
function shade(p,pen,strength,angle=.63){
 if(strength<.08)return;
 sweep(p,angle,(lo,hi,cut)=>{
  const span=hi-lo;
  const band=Math.min(28,span*.52)*Math.min(1,strength);
  for(let i=0,t=hi-2;t>hi-band;t-=2.7,i++)cut(t,(at,a,b)=>{
   const end=(b-a)*(.75-.45*(hi-t)/band);
   if(end>3)pen.line([at(a+1.4),at(a+end)],i%3===0?.92:.65,ink,'shade');
  });
 });
}

// Classify real projected edges. A segment belongs to the silhouette if
// only one side of its midpoint is covered by the projected assembly.
// This keeps valleys and the opening intact, even on joined domes.
function outline(polygons){
 const faces=polygons.map(p=>({p,rect:bounds(p)}));
 function inside(x,y){
  return faces.some(({p,rect:[l,r,t,b]})=>{
   if(x<l||x>r||y<t||y>b)return false;
   let hit=false;
   for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,c]=p[i],[d,e]=p[j];
    if((c>y)!==(e>y)&&x<a+(d-a)*(y-c)/(e-c))hit=!hit;
   }
   return hit;
  });
 }
 return ([a,b])=>{
  const [x,y]=lerp(a,b,.5),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  if(length<.1)return false;
  const k=.06/length;
  return inside(x-dy*k,y+dx*k)!==inside(x+dy*k,y-dx*k);
 };
}

// The terrain is below the datum. The grass grows beyond the footprint.
function ground(pen,l,r,y,margin=76){
 const span=r-l;
 for(let j=0;j<6;j++){
  const t=j/5;
  const p=Array.from({length:43},(_,i)=>{
   const q=i/42,x=l-margin*.8+(span+margin*1.6)*q;
   const d=Math.sin(Math.PI*q);
   return [x,y+3+d*(6+14*t+2.6*Math.sin(q*15+t*3)+1.4*Math.cos(q*23-t*2))];
  });
  pen.line(p,j===0?1.4:.75,ink,'terrain');
 }
 for(let x=l;x<r;x+=4.2){
  const d=2+3.7*Math.sin((x-l)/span*Math.PI);
  pen.line([[x,y+.8],[x-d,y+d]],.72,ink,'ground-shadow');
 }
 for(const sign of [-1,1]){
  const x=(sign<0?l:r)+sign*margin*.47;
  for(let i=0;i<16;i++){
   const tuft=i<8?1:-1,f=i%8/7;
   const h=margin*(.17+.28*Math.sin(Math.PI*f))*(.78+.22*Math.sin(1.7*i+sign));
   const u=x+margin*(tuft*.145+(f-.5)*.11);
   const lean=margin*((f-.5)*.36+.044);
   const stem=Array.from({length:6},(_,j)=>{
    const t=j/5;
    return [u+lean*t*t,y-h*(t+Math.abs(f-.5)*t*(1-t))];
   });
   pen.line(stem,i%5===0?1.3:.87,dark,'grass');
   if(i%5===0)pen.line(stem.slice(-2),2.6,dark,'grass');
  }
 }
}
function extremes(p){
 const edge=(sign)=>p.reduce((best,q)=>sign*q[0]>sign*best[0]?q:best);
 return [edge(-1),edge(1)];
}

const ornament=new Set(['shade','hatch','aggregate','reflection','glazing-rim','ripples']);
function inkRole(path,color){
 if(ornament.has(path.kind)||color===paper&&!path.fill)return 'detail';
 return path.ink??(path.closed&&path.fill?'area':'line');
}
const pathData=(p,closed)=>'M'+p.map(q=>q.map(trim).join(',')).join(' ')+(closed?'Z':'');
export function strokesSvg(paths,styles){
 const lines=[];
 let style='',d='';
 function flush(){
  if(!d)return;
  lines.push('<path '+style+' d="'+d+'"/>');
  d='';
 }
 // Batch adjacent strokes of the same weight. Do not combine white faces
 // with other fills, or their painter order would be lost.
 for(const path of paths){
  const paint=styles?.[path.webKind??path.kind];
  const {p,w,color,dash,closed,fill,module}=paint?{...path,...paint}:path;
  const next=`stroke="${color}" stroke-width="${w}"${fill?' fill="'+fill+'"':''}${dash?' stroke-dasharray="'+dash.join(' ')+'"':''}`;
  const attrs=next+(module?' data-module="'+escape(module)+'"':'')+
   (path.part?' data-part="'+escape(path.part)+'" data-ink="'+inkRole(path,color)+'"':'');
  if(style!==attrs||fill)flush();
  style=attrs;
  d+=pathData(p,closed);
  if(path.overlays){
   flush();
   for(const mask of path.overlays)
    lines.push('<path stroke="none" stroke-width="'+mask.w+'" fill="none" data-part="'+escape(mask.part)+'" data-ink="'+escape(mask.ink)+'" d="'+pathData(mask.p,mask.closed)+'"/>');
  }
 }
 flush();
 return lines.join('');
}

export {dark,paper,ink,grey,oliveText,focus,weight,family,metres,pair,format,count,measure,trim,escape,flat,plane,datum,chart,project,
 hatch,reflections,shade,outline,ground,extremes};
