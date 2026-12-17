import {chart,dark,ink,paper,family,ground,hatch,strokesSvg,trim} from './project-ink.mjs';

// Horizontal coordinate follows the model's long axis. Intersect the actual
// facade faces with a vertical plane. Streamlines illustrate intent only.
export function sectionOf(model){
 const points=model.faces.flatMap(f=>f.p);
 const range=i=>[Math.min(...points.map(p=>p[i])),Math.max(...points.map(p=>p[i]))];
 const [x0,x1]=range(0),[z0,z1]=range(2);
 const axis=x1-x0>=z1-z0?0:2,cross=2-axis;
 // Nudge off the ridge to avoid counting the same shared side twice.
 const plane=range(cross).reduce((a,b)=>(a+b)/2)+1e-5;
 const edges=[];
 for(const face of model.faces){
  if(face.bottom)continue;
  const section=[];
  for(let i=0;i<face.p.length;i++){
   const a=face.p.at(i-1),b=face.p[i];
   if((a[cross]>plane)===(b[cross]>plane))continue;
   const t=(plane-a[cross])/(b[cross]-a[cross]);
   section.push([axis,1].map(k=>a[k]+(b[k]-a[k])*t));
  }
  section.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  for(let i=1;i<section.length;i+=2){
   const a=section[i-1],b=section[i];
   if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-5)edges.push([a,b]);
  }
 }
 if(!edges.length)return null;
 const cloud=edges.flat(),left=Math.min(...cloud.map(p=>p[0])),right=Math.max(...cloud.map(p=>p[0]));
 const top=Math.max(...cloud.map(p=>p[1]));
 if(!(right>left&&top>0))return null;
 return {left,right,top,edges};
}

export function airDrawing(model){
 const section=sectionOf(model);
 if(!section)return '';
 const {left,right,top,edges}=section;
 const scale=Math.min(652/(right-left),384/top);
 const middle=(left+right)*.5,base=292+top*scale*.5;
 const point=([x,y])=>[400+(x-middle)*scale,base-y*scale];
 const pen=chart('air');
 const a=point([left,0]),b=point([right,0]);
 ground(pen,a[0],b[0],base,61);
 for(const edge of edges){
  const [u,v]=edge.map(point);
  // A narrow cut face, hatched on the inside of the measured outline.
  const inset=([x,y])=>[400+(x-400)*.957,base+(y-base)*.952];
  const rim=[inset(u),inset(v)];
  hatch([u,v,rim[1],rim[0]],pen,3.8,xSlope(u,v),ink,.84);
  pen.line(rim,1,ink);
  pen.line([u,v],4.7,dark,'section');
 }
 pen.line([a,b],5.4,dark,'datum');
 for(const p of new Set(edges.flat().map(v=>point(v).map(trim).join(',')))){
  pen.dotAt(p.split(',').map(Number),3.7,dark,paper);
 }
 // The top envelope constrains the dashed illustration even at the saddle
 // between lobes. It is not a prediction of velocity or wall temperatures.
 const roof=x=>{
  let high=0;
  for(const [[a,ya],[b,yb]] of edges){
   if(x<a||x>b||Math.abs(b-a)<1e-8)continue;
   high=Math.max(high,ya+(yb-ya)*(x-a)/(b-a));
  }
  return high;
 };
 const position=(t,y)=>{const x=left+(right-left)*t;return [x,roof(x)*y]};
 const stream=n=>Array.from({length:57},(_,i)=>{
  const f=i/56,t=.08+.84*f,y=.14+.095*n+.43*(1-Math.cos(Math.PI*f))*.5;
  return point(position(t,y));
 });
 const tracks=[0,1,2].map(n=>{
  const path=stream(n);
  for(const delta of [-.22,.22])pen.line(stream(n+delta),.87,ink,'current');
  const k=18+10*n,[x,y]=path[k],[xx,yy]=path[k-1],len=Math.hypot(x-xx,y-yy);
  const dx=(x-xx)/len,dy=(y-yy)/len;
  pen.polygon([[x,y],[x-11*dx-4*dy,y-11*dy+4*dx],[x-11*dx+4*dy,y-11*dy-4*dx]],1,dark,dark);
  return '<path class="stream" d="M'+path.map(p=>p.map(trim).join(',')).join(' L')+'"/>';
 }).join('');
 const start=position(.08,.235),end=position(.92,.665);
 const tip=(p,label,alt,y)=>{
  const [x,h]=point(p).map(trim);
  return '<path d="M'+x+' '+h+'V'+trim(y)+'" fill="none" stroke="'+dark+'" stroke-width="1.25"/>'+
   '<circle r="6.5" stroke="white" stroke-width="2" fill="'+dark+'" cx="'+x+'" cy="'+h+'"/>'+
   '<text x="'+x+'" y="'+trim(y<base-4?y-11:y+27)+'" text-anchor="middle" fill="'+dark+'" font-size="22.4" font-weight="650" data-en="'+alt+'">'+label+'</text>';
 };
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" role="img" aria-label="Условная схема воздуха" data-label="Illustrative airflow" font-family="'+family+'" stroke-linejoin="round" stroke-linecap="round">'+
  '<rect width="800" height="600" fill="white"/><g fill="none">'+strokesSvg(pen.sheet.paths)+'</g>'+
  '<g fill="none" stroke="'+dark+'" stroke-width="2.4">'+tracks+'</g>'+
  tip(start,'Приток','Inlet',base+22)+tip(end,'Вытяжка','Extract',base-top*scale-24)+'</svg>';
}

function xSlope([x,y],[u,v]){
 return Math.atan2(v-y,u-x)+.65;
}
