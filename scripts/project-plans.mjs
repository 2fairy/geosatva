import {deckTop} from '../src/space-zones.js';
import {family} from './project-ink.mjs';
import {drawing} from './project-plan-drawing.mjs';
import {planTargets} from './project-plan-facts.mjs';
import {bounds,box,decimal,green,ink,lead,stone,paper} from './project-plan-geometry.mjs';
export {planFacts} from './project-plan-facts.mjs';

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const num=v=>Math.round(v*100)/100;
const point=p=>p.map(num).join(',');
const levelOf=plan=>plan.best.upper?'loft':plan.best.gantry?'garden':null;

export function projection(view,[x,y,w,h],print=false){
 const [l,r,a,b]=bounds(view.floors.flat()),width=r-l,height=b-a;
 const limit=Math.min(w/width,h/height);
 const denominator=print?[25,30,40,50,60,65,75,80,90,100,120,125,150,200,250].find(n=>1000/n<=limit):null;
 const k=denominator?1000/denominator:limit;
 const at=([u,v])=>[x+w/2+(u-(l+r)/2)*k,y+h/2+(v-(a+b)/2)*k];
 return {at,k,denominator,extents:bounds(view.measure),bounds:bounds(view.floors.flat().map(at))};
}

function svgPath({p,stroke,w,fill,dash,closed,kind},at,weight=5.1){
 const tag=closed?'polygon':'polyline',props=kind?' data-kind="'+kind+'"':'';
 const pen=stroke?' stroke="'+stroke+'" stroke-width="'+num(w*weight)+'"':'';
 const pattern=dash?' stroke-dasharray="'+dash.map(q=>num(q*weight)).join(' ')+'"':'';
 return '<'+tag+props+' points="'+p.map(a=>point(at(a))).join(' ')+'" fill="'+(fill||'none')+'"'+pen+pattern+'/>';
}
const line=(p,stroke=stone,width=1)=>'<polyline points="'+p.map(point).join(' ')+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const dot=([x,y],r=4)=>'<circle cx="'+num(x)+'" cy="'+num(y)+'" r="'+r+'" fill="'+green+'" stroke="'+paper+'" stroke-width="1.7"/>';
function label([x,y],value,size,fill=lead,align='middle',strong=false,turn=0){
 const rotation=turn?' transform="rotate('+turn+' '+point([x,y])+')"':'';
 return '<text x="'+num(x)+'" y="'+num(y)+'" font-size="'+num(size)+'" fill="'+fill+'" font-family="'+
  family+'" font-weight="'+(strong?650:500)+'" text-anchor="'+align+'"'+rotation+'>'+escape(value)+'</text>';
}
function dimensions(g,en){
 const {at,extents:[l,r,a,b]}=g,[x,y]=at([l,a]),[u,v]=at([r,b]);
 const metres=en?' m':' м',fmt=n=>decimal(n,2,en)+metres;
 let out='';
 for(const i of [x,u])out+=line([[i,y-49],[i,y+3]])+line([[i-5,y-30],[i+5,y-40]],lead,1.8);
 for(const j of [y,v])out+=line([[x-46,j],[x+3,j]])+line([[x-39,j+5],[x-29,j-5]],lead,1.8);
 out+=line([[x-10,y-35],[u+10,y-35]])+line([[x-34,y-46],[x-34,v+10]]);
 return out+label([(x+u)/2,y-46],fmt(r-l),18,lead)+label([x-12,(y+v)/2],fmt(b-a),18,lead,'middle',false,-90);
}
function scaleBar(k,en){
 const n=k>71?1:2,x=31,y=708,w=k*n,s=w/4;
 let out='';
 for(let i=0;i<4;i++)out+=svgPath({p:box([x+i*s,x+(i+1)*s,y-6,y]),stroke:ink,w:.19,closed:true,fill:i%2?paper:ink},p=>p);
 return out+label([x,y-15],'0',18,lead,'start')+label([x+w,y-15],n+(en?' m':' м'),18,lead,'end');
}
// Web only. Keep the engraved strokes and the PDF pen unchanged; each
// target has an independent outline above the exact drawing it describes.
function zone(key,targets){
 const keys=targets.filter(t=>t.zones.includes(key)||key==='loft'&&t.loft).map(t=>t.key);
 return '<g data-zone="'+escape(key)+'"'+(keys.length?' data-part="'+keys.join(' ')+'"':'')+'>';
}
function overlays(targets,{at},loft=false){
 return targets.filter(t=>!!t.loft===loft).map(({key,rings,line,compound})=>{
  const attr=' data-overlay="" data-part="'+key+'" fill="none" stroke="none" pointer-events="none"';
  const coords=p=>p.map(a=>point(at(a))).join(' ');
  // Even-odd of A, B and their intersection is their union. The sleeve
  // and hammock cut-outs in the usable loft contour are separate rings.
  if(compound)return '<path'+attr+' fill-rule="evenodd" d="'+rings.map(p=>'M'+coords(p)+'Z').join('')+'"/>';
  return rings.map(p=>'<'+(line?'polyline':'polygon')+attr+' points="'+coords(p)+'"/>').join('');
 }).join('');
}
function leaders(view,g,en,inset,targets){
 const {at,bounds:[l,r,a,b]}=g,mid=(l+r)/2,joined=view.floors.length===2;
 const omit=new Set(['entry','flap','utility','laundry','service']);
 if(joined)omit.add('annex-closet');
 const notes=view.marks.filter(m=>!omit.has(m.key)).map(m=>({...m,p:at(m.p)}));
 const cols=[[],[]];
 for(const m of notes){
  const left=joined&&(m.key==='stair'||m.key==='link');
  cols[+(!left&&m.p[0]>mid)].push(m);
 }
 // Keep every note legible when the two domes meet at a steep angle.
 for(let i=0;i<2;i++){
  const group=cols[i],max=i&&inset?5:6;
  while(group.length>max){
   group.sort((a,b)=>Math.abs(a.p[0]-mid)-Math.abs(b.p[0]-mid));
   cols[1-i].push(group.shift());
  }
 }
 let out='';
 for(const [side,marks] of cols.entries()){
  const min=inset&&side&&!joined?291:Math.max(98,a+12);
  const max=joined&&side&&inset?448:Math.min(b+20,622);
  const step=Math.min(82,(max-min)/Math.max(1,marks.length-1));
  let prev=min-step;
  const order=m=>joined&&m.key==='link'?267:joined&&m.key==='stair'?185:m.p[1];
  marks.sort((a,b)=>order(a)-order(b));
  for(const [i,m] of marks.entries()){
   const [x,y]=m.p,name=m.key==='gantry'?(en?'Trays':'Лотки'):en?m.en:m.ru;
   let h=Math.min(max-(marks.length-i-1)*step,Math.max(order(m),prev+step));
   // Leave the vertical overall dimension clear of crossing leaders.
   if(!side&&Math.abs(h-(a+b)/2)<47){
    const above=(a+b)/2-47;
    h=above-prev>=51&&h<=(a+b)/2?above:above+94;
   }
   prev=h;
   const near=side?823:165,edge=side?974:26,elbow=side?815:175;
   const end=side?Math.min(r+13,elbow):Math.max(l-8,elbow);
   const p=[[x,y],[end,h],[edge,h]];
   out+=zone(m.key,targets)+line(p,paper,3.8)+line(p,lead,1.28)+dot([x,y]);
   out+=label([side?edge-3:edge+3,h-9],name,Math.min(28,(Math.abs(edge-near)+6)/(.63*name.length)),ink,side?'end':'start',true)+'</g>';
  }
 }
 return out;
}
function loftInset(plan,en,targets){
 const view=drawing(plan,'loft'),g=projection(view,[791,23,186,164]);
 const body=view.shapes.map(s=>svgPath(s,g.at,2.7)).join('');
 return '<g data-layer="loft"'+(plan.annex?' transform="translate(0 463)"':'')+'>'+body+overlays(targets,g,true)+
  zone('loft',targets)+label([884,212],en?'Loft':'Антресоль',24,ink,'middle',true)+
  label([884,235],'+'+decimal(deckTop,2,en)+(en?' m':' м'),18,green)+'</g></g>';
}

export function planSvg(source,en=false,{services}={}){
 const {item,plan}=source,targets=planTargets(source);
 const view=drawing(plan),g=projection(view,[216,92,568,536]),loft=levelOf(plan)==='loft';
 const t=(ru,eng)=>en?eng:ru;
 const title=t('План','Plan')+' · '+item.title[+en];
 const description=view.marks.map(m=>en?m.en:m.ru).join(', ')+(loft?t(', антресоль',', loft'):'');
 let body='<rect width="1000" height="750" fill="'+paper+'"/>';
 body+='<g data-layer="floor">'+view.shapes.map(s=>svgPath(s,g.at)).join('')+overlays(targets,g)+'</g>';
 if(services?.reservoir){
  const {box:rect,connector}=services.reservoir;
  const points=box(rect).map(p=>point(g.at(p))).join(' ');
  body+='<polygon data-reserve="water" points="'+points+'" fill="#78b8cf" fill-opacity=".72" stroke="#22627b" stroke-width="2"/>';
  for(const lane of [...services.lanes,connector]){
   const pts=lane.map(([x,,z])=>point(g.at([x,z]))).join(' ');
   body+='<polyline points="'+pts+'" fill="none" stroke="#22627b" stroke-width="4" stroke-dasharray="7 4"/>';
  }
 }
 body+=dimensions(g,en)+scaleBar(g.k,en)+leaders(view,g,en,loft,targets);
 if(loft)body+=loftInset(plan,en,targets);
 if(view.door){
  const [x,y]=g.at(view.door.at(0,.40)),m=view.marks.find(m=>m.key==='entry'||m.key==='flap');
  const baseline=Math.min(710,y+33);
  body+=zone(m.key,targets)+label([x,baseline],en?m.en:m.ru,24,green,'middle',true)+
   label([x,baseline+24],decimal(view.door.width,plan.opening?3:2,en)+t(' м',' m'),18,lead)+'</g>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+escape(title)+'" viewBox="0 0 1000 750" stroke-linejoin="round" stroke-linecap="round"><title>'+
  escape(title)+'</title><desc>'+escape(description)+'</desc>'+body+'</svg>';
}

export async function planPdf({item,plan}){
 const {printPlans}=await import('./project-plan-print.mjs');
 const level=levelOf(plan);
 return printPlans(item,plan,[drawing(plan),...(level?[drawing(plan,level)]:[])],projection);
}
