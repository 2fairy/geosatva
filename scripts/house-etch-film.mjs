// Botanical marginalia and specular pen cuts on translucent film.
// Everything is clipped to the actual facets, clear of the door flap.
import {lerp,center} from './project-plan-geometry.mjs';
import {area} from '../src/space-contours.js';
import {dist} from '../src/geometry.js';
import {dark,paper} from './project-ink.mjs';
import {xy,path,mark,edgePairs} from './house-etch-view.mjs';

function stem([x,y],size,index){
 const lean=.22*Math.sin(index*4.6),at=t=>[x+size*(lean*t*t+.052*Math.sin(Math.PI*t)),y-size*t];
 const start=at(0),tip=at(1);
 let stalk='M'+xy(start)+'Q'+xy([x+.11*size,y-size*.56])+' '+xy(tip);
 let lines='';
 if(index%3===0){
  for(let j=0;j<7;j++){
   const a=j*.45-1.37,length=size*(.145+.034*Math.sin(j));
   const p=[tip[0]+Math.sin(a)*length,tip[1]-Math.cos(a)*length];
   lines+=path([tip,p]);
   for(let i=0;i<5;i++){
    const b=a+i*1.257,point=[p[0]+2.5*Math.sin(b),p[1]-2.5*Math.cos(b)];
    lines+='M'+xy(point)+'l.9,-.85';
   }
  }
 }
 for(let i=0;i<5;i++){
  const t=.14+i*.165,base=at(t),side=i%2?1:-1;
  const length=size*(.36-t*.14),w=length*.32;
  const end=[base[0]+length*side,base[1]-length*(.6+t*.47)];
  const arc=k=>[base[0]+length*(.49+k*.25)*side,(base[1]+end[1])/2+w*k];
  if(index%3===0){
   lines+='M'+xy(base)+'Q'+xy(arc(-.75))+' '+xy(end);
   continue;
  }
  stalk+='M'+xy(base)+'Q'+xy(arc(-1.6))+' '+xy(end)+'Q'+xy(arc(1.02))+' '+xy(base);
  lines+='M'+xy(base)+'Q'+xy(arc(-.35))+' '+xy(end);
  for(let k=1;k<=3;k++){
   const u=k/4;
   const p=lerp(base,end,u),dx=side*length*.155;
   lines+=path([[p[0]-dx*.5,p[1]],[p[0]+dx,p[1]-.59*w]]);
  }
 }
 for(let i=0;i<6;i++){
  const bend=(i%2?1:-1)*size*(.15+.09*Math.sin(i+index));
  const h=size*(.19+.23*Math.abs(Math.sin(i*4.2-index)));
  lines+='M'+xy([x+i-3,y])+'Q'+xy([x+bend*.29,y-h*.85])+' '+xy([x+bend,y-h]);
 }
 return mark(stalk,1.08)+mark(lines,.73);
}

function highlights(p,i,flap){
 if(area(p)<650)return '';
 const o=center(p),r=Math.min(...edgePairs(p).map(([a,b])=>{
  const d=dist(a,b);
  return d<.01?Infinity:Math.abs((b[0]-a[0])*(o[1]-a[1])-(b[1]-a[1])*(o[0]-a[0]))/d;
 }));
 if(r<10||!flap&&i%3===1)return '';
 const size=r*(flap?.81:.72),side=o[0]>420?1:-1;
 let d='';
 for(let k=-1;k<=(i%4?1:2);k++){
  const y=o[1]+k*5.1,x=o[0]-side*k*3.1,h=size*(1-.12*Math.abs(k));
  d+='M'+xy([x-h*.63,y+side*h*.71])+'Q'+xy([x-.18*h,y-.13*side*h])+' '+xy([x+h*.67,y-side*h*.63]);
 }
 return mark(d,.7);
}

export function filmInk({tent,view},faces,shapes){
 const {at,side,scale}=view;
 let strokes='',mask='',leaves='',zip='';
 for(const [i,p] of shapes.entries()){
  const f=faces[i];
  if(!f.flap)mask+=path(p,true);
  if(f.flap||f.n[1]>.22)strokes+=highlights(p,i,f.flap);
 }
 const ring=tent.floor.map(([x,z])=>[x,0,z]);
 for(const [i,[a,b]] of edgePairs(ring).entries()){
  if(side(a)+side(b)<0)continue;
  const n=Math.max(1,Math.round(dist(at(a),at(b))/49));
  for(let j=0;j<n;j++){
   const q=a.map((v,k)=>v+(b[k]-v)*(j+.44)/n);
   if(q[2]>0&&q[0]>tent.lo-.12&&q[0]<tent.hi+.12)continue;
   leaves+=stem(at(q),scale*(.48+.38*Math.abs(Math.cos(i*1.71+j*5.2))),i*2+j);
  }
 }
 let pull;
 for(const {a,b,edge} of tent.bars)if(edge){
  const [p,q]=[at(a),at(b)],dx=q[0]-p[0],dy=q[1]-p[1],d=dist(p,q);
  if(d<1)continue;
  const sign=Math.abs(a[0]-tent.hi)<.001?-1:1;
  const offset=Math.abs(dy)>Math.abs(dx)?[5*sign,0]:[0,5];
  const shift=v=>[v[0]+offset[0],v[1]+offset[1]];
  zip+=path([shift(p),shift(q)]);
  for(let k=1;k<d;k+=3.8)zip+=path([lerp(p,q,k/d),shift(lerp(p,q,k/d))]);
  if(Math.abs(a[0]-tent.hi)<.001&&Math.abs(b[0]-tent.hi)<.001&&Math.max(a[1],b[1])>tent.top-.01)
   pull=shift(lerp(p,q,a[1]<b[1]?.85:.15));
 }
 const slider=pull?mark('M'+xy(pull)+'l-4,17q4,7 8,0l-4,-17Z',2,dark,paper):'';
 return '<clipPath id="grow"><path d="'+mask+'"/></clipPath><g clip-path="url(#grow)">'+
  leaves+'</g>'+strokes+mark(zip,1.2)+slider;
}
