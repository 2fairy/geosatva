// Orthographic print coordinates. The deck, stairs, camera and crop are
// constructed once for both impressions, never fitted to the cut silhouette.
import {basis} from '../src/sheets.js';
import {frontOf} from '../src/assembly-drawings.js';
import {dot,mean} from '../src/geometry.js';
import {bounds,center,lerp} from './project-plan-geometry.mjs';
import {chart,strokesSvg,dark,paper,hatch} from './project-ink.mjs';

export const num=n=>Math.round(n*10)/10;
export const xy=([x,y])=>num(x)+','+num(y);
export const path=(p,closed=false)=>'M'+p.map(xy).join(' ')+(closed?'Z':'');
export const mark=(d,w=1,color=dark,fill='none')=>d?'<path d="'+d+'" stroke="'+color+'" stroke-width="'+num(w)+'" fill="'+fill+'"/>':'';
export const shape=(p,w=1,fill=paper,color=dark)=>mark(path(p,true),w,color,fill);
export const clip=(id,p,content)=>'<clipPath id="'+id+'"><path d="'+path(p,true)+'"/></clipPath><g clip-path="url(#'+id+')">'+content+'</g>';
export const run=fn=>{const pen=chart('plate');fn(pen);return '<g fill="none">'+strokesSvg(pen.sheet.paths)+'</g>'};
export const floor=p=>p.map(v=>[v.x,0,v.y]);
export const ring=(p,y)=>p.map(([x,,z])=>[x,y,z]);
export const edgePairs=p=>p.map((q,i)=>[p.at(i-1),q]);

function earthLines(boundary){
 const [u,v]=center(boundary);
 return Array.from({length:6},(_,i)=>boundary.map(([x,y],j)=>{
  const q=1.026+i*.019+Math.sin(j*.72+i*.5)*.032;
  return [u+(x-u)*q,v+(y-v)*q*.97];
 }));
}

export function camera({source,snapshot:m,plans,base,faces}){
 const front=frontOf(m.opening),normal=Math.atan2(front[0],front[2]);
 const joined=m.parts.length>1,library=m.system==='zome'&&source.stats.hasLayout;
 const film=source.stats.cover==='film',gallery=source.stats.width>1.3*source.stats.depth;
 // Look slightly along the joint so both volumes read. The library's
 // door is on the right, with its tall window bank on the opposite side.
 const yaw=joined?(m.system==='hexa'?.252:normal+(normal>.36?-.49:.24)):
  normal+(library||gallery?-.61:film?-.475:.61);
 const pitch=source.plan.canopy?.44:library?.465:joined?.538:.51;
 const sin=Math.sin(yaw),cos=Math.cos(yaw),rise=Math.sin(pitch),fall=Math.cos(pitch);
 const direction=[sin*fall,rise,cos*fall],to=basis(direction);
 const steps=m.opening?.approach?.parts??[];
 const support=base?[...base.piles,...base.terrace.piles]:[];
 const all=faces.flatMap(f=>f.p);
 // The plate has one world-to-paper transform for both states. Its
 // bounds include the stair cheeks down to grade and the outermost
 // earth strokes. Nothing comes from an individual ink bounding box.
 const points=[...all,...steps.flatMap(q=>[...q.p,...ring(q.p,q.bottom)]),
  ...support.flatMap(q=>[-.051,.051].map(d=>[q.x+cos*d,q.bottom,q.z-sin*d])),
  ...base?plans.flatMap(q=>floor(q.rim)):[]].map(to);
 if(!base){
  // Quadratic control points sit outside the finished ground line.
  for(const band of earthLines(source.plan.canopy.floor.map(([x,z])=>to([x,0,z])))){
   for(const [i,p] of band.entries()){
    const a=lerp(band.at(i-1),p,.5),b=lerp(band[(i+1)%band.length],p,.5);
    for(let j=0;j<=8;j++)points.push(lerp(lerp(a,p,j/8),lerp(p,b,j/8),j/8));
   }
  }
 }
 const [l,r,b,t]=bounds(points);
 const scale=756/Math.max(r-l,t-b);
 const project=([u,v])=>[400+(u-(l+r)*.5)*scale,400-(v-(t+b)*.5)*scale];
 const at=p=>project(to(p)),depth=p=>dot(p,direction);
 const side=([x,,z])=>x*sin+z*cos;
 return {at,scale,to,project,direction,depth,side,steps,support,all,rise,
  banded:joined||gallery||source.stats.hasSeating};
}

// Convex envelope of a turned, upholstered or bevelled Sculta blank.
// Discard only sub-pixel changes of direction at relief fillets.
export function hull(points,epsilon=.02){
 const ordered=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const half=list=>{
  const out=[];
  for(const c of list){
   while(out.length>1){
    const a=out.at(-2),b=out.at(-1),x=c[0]-a[0],y=c[1]-a[1];
    if((b[0]-a[0])*y-(b[1]-a[1])*x>epsilon*Math.hypot(x,y))break;
    out.pop();
   }
   out.push(c);
  }
  return out.slice(0,-1);
 };
 return [...half(ordered),...half(ordered.reverse())];
}

// A closed quadratic rail of the grain. The actual outer edge remains a
// polygon, including indents where the wings meet.
function contour(p){
 const mid=(q,i)=>xy(lerp(q,p[(i+1)%p.length],.5));
 return 'M'+mid(p.at(-1),p.length-1)+'Q'+p.map((q,i)=>xy(q)+' '+mid(q,i)).join(' ');
}
// Follow a joined terrace all the way around both wings. Work in the
// plane of the deck, then compress the fibres by the camera's elevation.
function ribbon(deck,house,rise){
 const [u,v]=center(house),n=88;
 function distance(poly,x,y){
  let span=0;
  for(const [a,b] of edgePairs(poly)){
   const side=([s,t])=>(t-v)*x-(s-u)*y;
   const l=side(a),r=side(b);
   if((l<0)===(r<0))continue;
   const [s,t]=lerp(a,b,l/(l-r));
   span=Math.max(span,((s-u)*x+(t-v)*y)/(x*x+y*y));
  }
  return span;
 }
 const samples=Array.from({length:n},(_,i)=>{
  const a=i*Math.PI*2/n,x=Math.cos(a),y=Math.sin(a)*rise;
  const inner=distance(house,x,y),span=distance(deck,x,y)-inner;
  return offset=>{
   const wave=.56+.105*Math.sin(a*6+.68)+.044*Math.sin(a*11);
   const width=.19+.245*Math.sin(3*a-.45);
   const r=inner+span*(wave+width*offset);
   return [u+x*r,v+y*r];
  };
 });
 return Array.from({length:10},(_,i)=>mark(contour(samples.map(at=>at(i/4.5-1))),i%4?.86:1.04)).join('');
}
// The fibres of a flat board fan out around a knot. Locate it in the
// strip that actually exists between the house and the edge of its deck.
function grain(deck,house,{rise,banded}){
 if(banded)return ribbon(deck,house,rise);
 const [u,v]=center(house),[l,r,t,b]=bounds(deck);
 const slope=.57*rise;
 function reach(poly){
  let span=0;
  for(const [a,b] of edgePairs(poly)){
   const y=a[1]-v-(a[0]-u)*slope,z=b[1]-v-(b[0]-u)*slope;
   if((y<0)!==(z<0))span=Math.max(span,lerp(a,b,y/(y-z))[0]-u);
  }
  return span;
 }
 const start=reach(house),end=reach(deck);
 if(end-start<5)return '';
 const x0=u+(start+end)/2,y0=v+(x0-u)*slope;
 const size=Math.min(27,(end-start)*.216),space=rise*21;
 let lines=['',''],rings='';
 for(let row=-Math.ceil((y0-t+64)/space);row<=Math.ceil((b-y0+64)/space);row++){
  const y=(row+.5)*space;
  const step=Math.max(9,Math.min(26,size*.85));
  const wave=x=>{
   const dx=x-x0;
   const bend=23*Math.sin(dx/77+y/117)+11*Math.sin(dx/46-y/80);
   const fan=Math.sign(y)*size*rise*1.52*Math.exp(-((dx/(size*2.7))**2+(y/(size*2.45))**2));
   return [x,y0+y+bend*(1-Math.exp(-((dx/95)**2+(y/85)**2)))+fan];
  };
  let p=wave(l-step);
  const k=row%4?0:1;
  lines[k]+='M'+xy(p)+'Q';
  for(let x=l;x<=r+2*step;x+=step){
   const q=wave(x);
   lines[k]+=xy(p)+' '+xy(lerp(p,q,.5))+' ';
   p=q;
  }
 }
 for(let i=1;i<=5;i++){
  const radius=size*(i/4.44)**1.35;
  const points=Array.from({length:14},(_,j)=>{
   const a=j*Math.PI/7,d=radius*(1+.085*Math.cos(a*3+i*.32));
   return [x0+d*Math.cos(a),y0+rise*d*Math.sin(a)-.12*d*Math.cos(a)];
  });
  rings+=contour(points);
 }
 return mark(lines[0],.65)+mark(lines[1],.92)+mark(rings,.98);
}

// The ends of supports sit behind the projected front fascia.
function deckFooting(view,plans,base){
 const {at,scale,support}=view;
 let pieces='';
 for(const q of support){
  const stroke=path([at([q.x,q.top,q.z]),at([q.x,q.bottom,q.z])]);
  const w=Math.max(3,scale*.101);
  pieces+=mark(stroke,w+4.4)+mark(stroke,w-.4,paper);
 }
 for(const [i,p] of plans.entries()){
  const rim=floor(p.rim),top=base.terrace.boards[0]?.top??0;
  const bottom=base.terrace.beams[0]?.bottom??base.beams[0]?.bottom??-.25;
  const upper=ring(rim,top),lower=ring(rim,bottom),border=upper.map(at);
  pieces+=shape(lower.map(at),3.7);
  for(const [k,q] of upper.entries()){
   const a=upper.at(k-1),b=lower.at(k-1),c=lower[k];
   pieces+=shape([a,b,c,q].map(at),1.55);
  }
  pieces+=shape(border,3.8);
  const house=floor(p.ring).map(at);
  let hatched='',accents='';
  for(const [a,b] of edgePairs(house)){
   const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3.72);
   for(let j=0;j<n;j++){
    const [x,y]=lerp(a,b,j/n);
    const h=7.6+2.55*Math.cos(x/44+y/37)+.73*Math.sin(1.42*j);
    hatched+=path([[x-.6,y],[x-h*.63,y+h]]);
    if(j%3===0)accents+=path([[x-.6,y],[x-h*.31,y+h*.45]]);
   }
  }
  pieces+=clip('wood'+i,border,grain(border,house,view)+mark(hatched,.77)+mark(accents,1.05)+shape(house,3.4));
  pieces+=shape(border,4.35,'none');
 }
 return pieces;
}

// Merge the two top boards of a tread only in the illustration. Draw the
// side down to the next rise; all runs come from the fitted entry approach.
function stairView(view){
 const {at,steps,depth}=view;
 const rows=new Map();
 for(const q of steps){
  if(!['tread','landing','apron','ramp'].includes(q.kind))continue;
  const key=q.kind+'/'+q.step;
  if(!rows.has(key))rows.set(key,{top:q.top,points:[]});
  rows.get(key).points.push(...q.p);
 }
 const stairs=[...rows.values()].sort((a,b)=>b.top-a.top);
 // These are the actual support pieces below the treads. Print their
 // shadow first so front boards obscure the construction behind them.
 const feet=steps.filter(q=>q.kind==='step-support'||q.kind==='landing-support');
 let out=run(pen=>{
  for(const q of feet.sort((a,b)=>depth(mean(a.p))-depth(mean(b.p)))){
   const p=hull([...ring(q.p,q.top),...ring(q.p,q.bottom)].map(at));
   pen.polygon(p,2.25,dark,paper);
   hatch(p,pen,3.1,-.65,dark,.62);
  }
 });
 for(const [i,q] of stairs.entries()){
  const top=hull(q.points.map(([x,,z])=>[x,z]),1e-6).map(([x,z])=>[x,q.top,z]);
  const foot=stairs[i+1]?.top??q.top-(i?stairs[i-1].top-q.top:.15);
  const sides=edgePairs(top).sort((a,b)=>depth(mean(a))-depth(mean(b)));
  for(const [a,b] of sides)out+=shape([a,b,...ring([b,a],foot)].map(at),2.45);
  out+=shape(top.map(at),2.82);
 }
 return out;
}

export function baseView({view,base,plans,source}){
 if(!base){
  const boundary=source.plan.canopy.floor.map(([x,z])=>view.at([x,0,z]));
  const strokes=earthLines(boundary).map(contour).join('');
  return '<g id="earth">'+mark(strokes,.83)+shape(boundary,3.5)+'</g>';
 }
 return '<g id="deck">'+deckFooting(view,plans,base)+stairView(view)+'</g>';
}
