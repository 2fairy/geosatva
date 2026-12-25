// Fixed catalogue shells, clipped before any cladding or rail is placed.
// Local coordinates are relative to the finished floor. A reflected module
// uses the very same blanks, including the handed corners at the threshold.
import {catalogDesign} from './house-catalog.js';
import {buildFrame} from './model.js';
import {hd6Reference} from './hd6-reference.js';
import {clip} from './room-envelope.js';
import {cross,dist,dot,mean,sub,unit} from './geometry.js';

export const floor=.36, supportTop=floor-.2;
export const up=[0,1,0];
const eps=1e-7;
const catalogue=new Map();
const entrance=hd6Reference().entry;
const pointKey=p=>p.map(x=>Math.round(x/eps)).join(':');

export function localAssembly(b,x=0,z=0,sx=1,sz=1,swap=false,dy=0){
 const vector=([u,y,v])=>swap?[v*sz,y,u*sx]:[u*sx,y,v*sz];
 const point=p=>{const [u,y,v]=vector(p);return [x+u,y+dy,z+v]};
 return {
  point,
  finishFace:(part,face)=>{
   const mapped={...face,p:face.p.map(point),n:vector(face.n),lip:face.lip?.map(point),stop:face.stop?.map(point)};
   if(b.finishFace)b.finishFace(part,mapped);
   else (part.finishes??=[]).push(mapped);
  },
  panel:(p,kind,name,opts={})=>b.panel(p.map(point),kind,name,{...opts,normal:opts.normal&&vector(opts.normal),
   liningShell:opts.liningShell?.map(point)}),
  beam:(a,d,w,h,kind,name,n)=>b.beam(point(a),point(d),w,h,kind,name,n&&vector(n)),
  edge:(a,d,n,...args)=>b.edge(point(a),point(d),vector(n),...args)
 };
}

export function pile(b,x,z){
 b.beam([x,-floor,z],[x,-.2,z],.124,.124,'steel','Стойка основания');
}
export function bearer(b,x1,z1,x2,z2,name='Балка настила',w=.132){
 b.beam([x1,-.12,z1],[x2,-.12,z2],w,.16,'base',name);
}

function shell(id){
 if(!catalogue.has(id)){
  const {faces,dim}=buildFrame(catalogDesign(id),{preview:true});
  catalogue.set(id,{faces:faces.filter(f=>!f.bottom),dim});
 }
 return catalogue.get(id);
}

// Restore the HD6 drawing's cut panels, including the upper and lower
// sidelights. The splayed returns go back from the actual sloping jambs
// to the flat opening; they do not span the passage.
function entry(b,addFace){
 const raise=([x,y,z])=>[x,y+.403,z];
 const normal=p=>unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
 for(const part of [...entrance.modules,...entrance.canopy]){
  const type=part.type[0],p=part.p.map(raise);
  const canopy='НОПРС'.includes(type),glass='ДЖ'.includes(type);
  const n=normal(p);
  const out=dot(n,canopy?up:[0,0,1])<0?n.map(x=>-x):n;
  // Г and Д share a node on the lower arris of Г.
  const outline=type==='Г'?[...p,raise(entrance.threshold[part.type[1]-1].top)]:p;
  const name=canopy?'Грань козырька':glass?'Боковой свет':'Грань входа';
  addFace(p,out,glass?'glass':type==='М'?'siding':'metal',name+' · '+part.type,outline);
 }
 let front;
 for(const side of [-1,1]){
  const suffix=side===1?'2':'1';
  const module=letter=>entrance.modules.find(v=>v.type===letter+suffix).p.map(raise);
  const foot=module('М')[2],knee=module('Е')[2],low=module('Д')[2],top=module('Д')[1];
  const peak=module('Г').find(([x,y])=>Math.abs(x)<eps&&y<3);
  front=foot[2];
  const a=[side*.606,0,3.015],d=[side*.606,2.218,3.015],m=[0,2.218,3.015];
  const reveal=(p,n)=>{
   const face=b.panel(p,'trim','Гранёный откос входа',{normal:n});
   // The cheek and the head meet at a sharp angle. Fold the finish
   // around the exposed shoulder of the last rib at the outer arris.
   const edge=p.filter(q=>[foot,knee,low,top,peak].includes(q));
   if(edge.length!==2)return;
   const head=q=>q===peak||q===top;
   const lip=q=>[q===peak?0:q[0]-side*.067,q[1]-(head(q)?.119:0),q[2]+.024];
   const hem=([x,y,z])=>[x,y+.016,z+.014];
   const [u,v]=edge,l=lip(u),r=lip(v);
   const cheek=q=>[q===peak?0:side*.606,Math.min(q[1],2.218),3.015];
   const a=head(u)?hem(u):u,d=head(v)?hem(v):v;
   const fold=[[a,d,r],[a,r,l],[l,r,cheek(v)],[l,cheek(v),cheek(u)]];
   if(a!==u)fold.push([u,d,a]);
   if(d!==v)fold.push([u,v,d]);
   for(const tri of fold){
    b.finishFace(face,{p:tri,n,kind:'interior_lining'});
   }
  };
  const mid=[side*.606,low[1],3.015],n=[-side,0,.4];
  reveal([foot,knee,a],n);
  reveal([knee,low,mid],n);
  reveal([knee,mid,a],n);
  reveal([low,top,d],n);
  reveal([low,d,mid],n);
  reveal([d,top,peak],[0,-1,.3]);
  reveal([d,peak,m],[0,-1,.3]);
  const x=side*.559;
  b.beam([x,0,2.955],[x,2.126,2.955],.094,.12,'portal','Стойка входа',[0,0,1]);
  b.beam([side*.517,0,2.877],[side*.517,2.126,2.877],.022,.036,'dark','Притвор входа');
 }
 b.beam([-.606,2.172,2.955],[.606,2.172,2.955],.12,.092,'portal','Перемычка входа');
 return front;
}

function foundation(b,ring,id){
 const deck=b.panel(ring,'floor','Пол '+id,{normal:up});
 for(const [i,[x,,z]] of ring.entries()){
  const [u,,v]=ring.at(i-1);
  b.edge([x,-.04,z],[u,-.04,v],up,'base',Math.abs(x-u)<eps?'Обвязка под порталом':'Многогранная обвязка',.14,.16);
  pile(b,x,z);
 }
 // Clip parallel joists to the inside of the actual rim. At the two
 // outer corners of a mitre both adjacent planes constrain the end.
 for(const z of [-2.4,-1.2,0,1.2,2.4]){
  let lo=-Infinity,hi=Infinity;
  for(const [i,[x,,v]] of ring.entries()){
   const [u,,w]=ring.at(i-1);
   if(Math.abs(w-v)<eps)continue;
   const slope=(u-x)/(w-v),end=x+(z-v)*slope;
   const seat=.07*Math.hypot(1,slope)+.06*Math.abs(slope);
   if(w>v)lo=Math.max(lo,end+seat);
   else hi=Math.min(hi,end-seat);
  }
  bearer(b,lo,z,hi,z,'Лага купола',.12);
  pile(b,0,z);
 }
 return deck.area;
}

export function buildHexa(b,id,cuts=[],roofGlass=null){
 const {faces,dim}=shell(id),hd6=id==='hd6';
 const rim=new Map(),edges=cuts.map(()=>new Map());
 let trimmed=0,whole=0;
 function addFace(p,n,kind,name,outline=p){
  b.panel(p,kind,name,{normal:n,rim:outline===p,liningShell:p!==outline?outline:undefined});
  p=outline;
  for(const [i,a] of p.entries()){
   const d=p.at(i-1);
   if(Math.abs(a[1])<eps)rim.set(pointKey(a),a);
   if(Math.abs(a[1])+Math.abs(d[1])<eps)continue;
   const j=cuts.findIndex(x=>Math.abs(a[0]-x)+Math.abs(d[0]-x)<eps);
   if(j===-1)b.edge(a,d,n,'wood','Ребро '+id.toUpperCase(),.068,.108);
   else{
    edges[j].set(pointKey(a),a);edges[j].set(pointKey(d),d);
    b.edge(a,d,[Math.sign(cuts[j]),0,0],'portal','Ребро среза '+id.toUpperCase(),.088,.132);
   }
  }
 }
 for(const face of faces){
  const [cx,cy,cz]=mean(face.p);
  if(!roofGlass&&hd6&&((face.skirt&&cz>3&&Math.abs(cx)<1)||
    [...entrance.removed].some(f=>dist([cx,cy-.403,cz],f.centre)<eps)))continue;
  const p=cuts.reduce((p,x)=>clip(p,0,x,-Math.sign(x)),face.p);
  if(p.length<3)continue;
  const changed=face.p.some(a=>cuts.some(x=>(a[0]-x)*x>0));
  if(changed)trimmed++;else whole++;
  const front=cz>2.15&&cy>.95&&cy<2.8;
  const back=cz< -2.35&&cy>1&&cy<2.8;
  const window=roofGlass?!face.skirt&&cy>.95&&cy<2.8&&
    (front||roofGlass==='open'&&cy<2.3||roofGlass==='balanced'&&cx< -2.35):!changed&&!face.skirt&&(front||back&&Math.abs(cx)<1.6||
    cx< -2.75&&cy>1&&cy<2.45&&Math.abs(cz)<1.25);
  const kind=face.skirt?'siding':window?'glass':'metal';
  const name=changed?'Подрезка':face.skirt?'Нижний пояс':window?'Окно':face.kind==='pent'?'Пятиугольник':'Кассета';
  addFace(p,face.n,kind,name+' '+id.toUpperCase()+(face.hd6Type?' · '+face.hd6Type:''));
 }
 const front=hd6&&!roofGlass?entry(b,addFace):undefined;
 const ring=[...rim.values()].sort(([x,,z],[u,,v])=>Math.atan2(z,x)-Math.atan2(v,u));
 const area=roofGlass?Math.abs(ring.reduce((total,[x,,z],i)=>{
  const [u,,v]=ring.at(i-1);return total+x*v-z*u;
 },0))/2:foundation(b,ring,id.toUpperCase());
 const profiles=edges.map(edge=>[...edge.values()].sort(([,y,z],[,h,v])=>Math.atan2(y-1,z)-Math.atan2(h-1,v)));
 return {front,profiles,ring,area,whole,trimmed,dim};
}
