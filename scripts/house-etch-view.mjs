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
 // A tent has no deck. A short cast shadow sits on the bare ground.
 const [u,v]=center(boundary),marks=[];
 for(const [a,b] of edgePairs(boundary)){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.055);
  for(let i=0;i<n;i++){
   const [x,y]=lerp(a,b,i/n);
   const k=.054+.007*(i%4);
   marks.push([[x,y],[x+(x-u)*k-.085,y+(y-v)*k-.066]]);
  }
 }
 return marks;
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
 const earth=base?[]:earthLines(source.plan.canopy.floor.map(([x,z])=>to([x,0,z])));
 points.push(...earth.flat());
 const [l,r,b,t]=bounds(points);
 const scale=756/Math.max(r-l,t-b);
 const project=([u,v])=>[400+(u-(l+r)*.5)*scale,400-(v-(t+b)*.5)*scale];
 const at=p=>project(to(p)),depth=p=>dot(p,direction);
 const side=([x,,z])=>x*sin+z*cos;
 const sectors=m.system==='hexa'&&!joined;
 const course=joined||gallery?0:m.system==='zome'?-Math.PI/4:
  m.system==='tria'&&source.stats.width<6.7?Math.PI/4:Math.PI/2;
 return {at,scale,to,project,direction,depth,side,steps,support,all,
  sectors,course,stagger:joined||m.system==='zome'?3:2,earth};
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

// Surface courses are laid out in metres, then projected through the
// existing camera. Clip to the actual edge, even at re-entrant joints.
// Direction and stagger are finish choices for these illustrations only.
export function boardSeams(view,border,top=0,interior=false){
 const angle=view.course+(interior?Math.PI/2:0),c=Math.cos(angle),s=Math.sin(angle);
 const local=border.map(([x,,z])=>[x*c+z*s,z*c-x*s]);
 const [l,r,a,b]=bounds(local),pitch=.166,length=3.6;
 const at=(u,v)=>view.at([u*c-v*s,top,u*s+v*c]);
 let joints='',lines='';
 for(let i=0;a+i*pitch<b;i++){
  const v=a+i*pitch;
  if(i)lines+=path([at(l,v),at(r,v)]);
  const offset=(i%view.stagger+.5)/view.stagger*length;
  for(let u=l+offset;u<r;u+=length)joints+=path([at(u,v),at(u,v+pitch)]);
 }
 return mark(lines,interior?.63:.94,interior?'#62645f':'#373834')+
  mark(joints,interior?.9:1.26,interior?'#51524f':dark);
}

// Single HEXA terraces carry the sector boards from the fabrication
// model, including short tapered infill and the cuts around the threshold.
function deckSeams(view,base,plan,rim,top,first){
 if(!plan.width)return '';
 if(!view.sectors)return boardSeams(view,rim,top);
 const boards=base.terrace.boards.filter(q=>q.sector>first&&q.sector<=first+plan.ring.length);
 return mark(boards.map(q=>path(q.p.map(view.at),true)).join(''),.61,'#444541');
}

// The ends of supports sit behind the projected front fascia.
function deckFooting(view,plans,base){
 const {at,scale,support}=view;
 let pieces='',first=0;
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
  const seams=deckSeams(view,base,p,rim,top,first);
  first+=p.ring.length;
  pieces+=clip('wood'+i,border,seams+mark(hatched,.77)+mark(accents,1.05)+shape(house,3.4));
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
  const strokes=view.earth.map(line=>path(line.map(view.project))).join('');
  return '<g id="earth">'+mark(strokes,.83)+shape(boundary,3.5)+'</g>';
 }
 return '<g id="deck">'+deckFooting(view,plans,base)+stairView(view)+'</g>';
}
