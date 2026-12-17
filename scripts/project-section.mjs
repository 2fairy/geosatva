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
 const point=([x,y])=>[(400+(x-middle)*scale).toFixed(2),(base-y*scale).toFixed(2)].join(',');
 const samples=[...new Set(edges.flat().map(point))];
 const slices=edges.map(([a,b])=>'M'+point(a)+' L'+point(b)).join(' ');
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
 const tracks=[0,1,2].map(n=>{
  const path=[];
  for(let i=0;i<=56;i++){
   const f=i/56,t=.08+.84*f,y=.14+.095*n+.43*(1-Math.cos(Math.PI*f))*.5;
   path.push(point(position(t,y)));
  }
  return '<path class="stream" d="M'+path.join(' L')+'"/>';
 }).join('');
 const start=position(.08,.235),end=position(.92,.665);
 const tip=(p,label,alt,y)=>{
  const [x,h]=point(p).split(',').map(Number);
  return '<circle r="6" fill="#227254" cx="'+x+'" cy="'+h+'"/>'+
   '<path d="M'+x+' '+h+'V'+y+'" fill="none" stroke="#227254" stroke-width="1"/>'+
   '<text x="'+x+'" y="'+(y<base-4?y-11:y+27)+'" text-anchor="middle" fill="#227254" font-size="21" data-en="'+alt+'">'+label+'</text>';
 };
 return '<svg viewBox="0 0 800 600" role="img" aria-label="Условная схема воздуха" data-label="Illustrative airflow">'+
  '<g fill="none" stroke="#1b211e"><path d="'+slices+'" stroke-width="3"/>'+
  '<path d="M'+point([left,0])+' L'+point([right,0])+'" stroke-width="5"/></g>'+
  samples.map(p=>'<circle r="4" fill="white" stroke="#191d19" stroke-width="2" cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'"/>').join('')+
  '<g fill="none" stroke="#247858" stroke-width="3" stroke-linecap="round">'+tracks+'</g>'+
  tip(start,'Приток','Inlet',base+22)+tip(end,'Вытяжка','Extract',base-top*scale-24)+'</svg>';
}
