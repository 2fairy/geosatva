import {add,sub,mul,mean,unit,cross,dot,dist} from './geometry.js';
import {buildCrown} from './timber-crown.js';
import {systemMesh} from './system-mesh.js';
import {lensAccess} from './timber-lens-access.js';

const up=[0,1,0];
const vertical=(v,y)=>[v[0],y,v[2]];
const azimuth=p=>Math.atan2(p[0],p[2]);
const normal=p=>unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
const relative=(p,center)=>sub(mean(p),center);

// Use the production TRIA connectivity of the reference lens (5 / 6 courses).
// A resize never jumps between frequencies. Both halves share the same rim.
const seeds=new Map();
function pattern(fine){
 if(!seeds.has(fine)){
  const mesh=systemMesh('tria',{w:9.2,l:9.2,h:2.236},undefined,fine,true);
  const levels=[...new Set(mesh.faces.flatMap(f=>f.p.map(p=>p[1])))].sort((a,b)=>a-b);
  const rings=levels.map(()=>[]),nodes=new Map();
  function index(p){
   const key=p.join('/');
   if(!nodes.has(key)){
    const row=levels.indexOf(p[1]);
    const v={p,row};
    nodes.set(key,v);
    rings[row].push(v);
   }
   return nodes.get(key);
  }
  const faces=mesh.faces.map(f=>f.p.map(index));
  for(const ring of rings)ring.sort((a,b)=>azimuth(a.p)-azimuth(b.p));
  seeds.set(fine,{faces,rings,levels,template:mesh.meshInfo.template});
 }
 return seeds.get(fine);
}

// The three dark glazing stops occupy the surface of an actual TRIA rib.
// The glass follows the inward offset of all three edges, 72 mm back.
function windowPane(b,p,n,cell){
 const sizes=p.map((_,i)=>dist(p[(i+1)%3],p[(i+2)%3]));
 const perimeter=sizes.reduce((a,v)=>a+v,0);
 const centre=mul(p.map((q,i)=>mul(q,sizes[i])).reduce(add),1/perimeter);
 const radius=dot(sub(centre,p[0]),unit(cross(n,sub(p[1],p[0]))));
 const inset=(w,d)=>p.map(v=>sub(add(v,mul(sub(centre,v),w/radius)),mul(n,d)));
 const front=inset(.047,-.008),glass=inset(.068,.072);
 for(let i=0;i<3;i++){
  const j=(i+1)%3;
  b.panel([p[i],p[j],front[j],front[i]],'dark','Прижимной профиль',{normal:n,cell});
  b.panel([front[i],front[j],glass[j],glass[i]],'wood','Оконный откос',{normal:sub(centre,front[i]),cell});
 }
 b.panel(glass,'glass','Окно TRIA',{normal:n,rim:false,cell});
}

// Replace the six triangles around the front tip on each half with a
// faceted transition. Its shoulder, bevel and head stay behind the rim.
function entrance(b,rows,floor,r){
 const eq=rows[2][0][1],sides=[],threshold=[];
 const jamb=(p,q,n)=>b.edge(p,q,n,'portal','Рама входа',.083,.112);
 const skin=(p,normal)=>{
  const panel=b.panel(p,'metal','Скос входа',{normal});
  for(const [i,a] of p.entries()){
   const d=p.at(i-1);
   if(a[1]===floor&&d[1]===floor)continue;
   if(sides.some(line=>line.includes(a)&&line.includes(d)))jamb(a,d,panel.n);
   else b.edge(a,d,panel.n,'wood','Ребро скоса',.066,.098);
  }
 };
 for(const s of [-1,1]){
  const [foot,low,waist,high,head]=rows.map(ring=>ring.filter(v=>s*v[0]>.05).sort((a,b)=>b[2]-a[2])[0]);
  const sill=[s*.744,floor,r-.12],cheek=[s*.764,eq,r-.055];
  const corner=[s*.74,floor+2.08,r-.13],top=[s*.60,floor+2.355,r-.275];
  const line=[sill,cheek,corner,top];
  sides.push(line);
  threshold.push([foot,sill,head]);
  const outward=[.35*s,0,1];
  for(const face of [[foot,low,sill],[low,cheek,sill],[low,waist,cheek],
   [waist,high,cheek],[high,corner,cheek],[high,head,corner],[head,top,corner]])skin(face,outward);
 }
 const [l,h]=sides;
 const [[a,c,capL],[d,e,capR]]=threshold;
 const roof=b.panel([capL,capR,h[3],l[3]],'metal','Верхний скос',{normal:up});
 b.edge(capL,capR,roof.n);
 b.edge(capL,l[3],roof.n);b.edge(capR,h[3],roof.n);
 jamb(l[3],h[3],roof.n);
 const rim=l.concat(h.toReversed());
 const box=rim.map(([x,y],i)=>{
  const k=Math.min(i,rim.length-1-i);
  return [Math.sign(x)*(k===3?.45:.576),k<2?y:floor+2.144,r-.12];
 });
 for(const [i,p] of rim.slice(1).entries()){
  const q=rim[i],v=box[i],w=box[i+1];
  // Splay the actual faceted rim into a rectangular door frame. Keep
  // the head and the two shoulders closed in both viewing directions.
  const rise=p[1]>q[1];
  const face=b.panel(rise?[q,p,v]:[q,p,w],'trim','Откос входа',{normal:[0,0,1]});
  b.panel(rise?[p,w,v]:[q,w,v],'trim','Откос входа',{normal:[0,0,1]});
  face.jamb={edge:[q,p],rise,stop:[v,w].map(([x,y,z])=>[x,y,z-(y>floor+2.1?.05:.076)])};
 }
 b.panel([a,d,e,c],'floor','Порог',{normal:up});
 return {sill:c,inner:a};
}

// A demountable U-shaped cover on the inner cheek of one post. Its clear
// duct lies outside the full timber section; pipes are not exterior parts.
function serviceDuct(b,foot,head,out,floor){
 const axis=sub(head,foot),side=unit(cross(out,up));
 const reach=.085*dist(head,foot)/axis[1];
 const at=y=>sub(add(foot,mul(axis,(y-foot[1])/axis[1])),mul(out,reach+.046));
 // Pass inside the ring and beside the nearest floor joist. The short
 // folded return conceals the change in direction beneath the soffit.
 let elbow=sub(vertical(head,head[1]-.09),mul(out,.316));
 const dx=elbow[0]-.56*Math.round(elbow[0]/.56);
 if(Math.abs(dx)<.127)elbow=add(elbow,mul(side,((Math.sign(dx)||1)*.127-dx)/side[0]));
 const route=[at(0),at(head[1]-.315),elbow,vertical(elbow,head[1]+.105)];
 const cover=(i,d,s,e,t,n,name)=>{
  const corner=(k,w,l)=>add(route[k],add(mul(out,w),mul(side,l)));
  const p=[corner(i,d,s),corner(i,e,t),corner(i+1,e,t),corner(i+1,d,s)];
  b.panel(p,'metal',name,{normal:n,thickness:.003,rim:false}).finish='bronze';
 };
 for(let i=0;i<route.length-1;i++){
  for(const s of [-1,1])cover(i,.046,s*.061,-.046,s*.061,mul(side,s),'Боковина канала');
  cover(i,-.046,-.061,-.046,.061,mul(out,-1),'Съёмная крышка канала');
  if(i)cover(i,.046,-.061,.046,.061,out,'Задняя стенка канала');
 }
 return [...route.slice(0,-1),vertical(elbow,floor)];
}

function support(b,seat,floor){
 const count=seat.length,top=seat[0][1],center=mean(seat);
 let servicePath;
 const outward=seat.map((a,i)=>unit(cross(sub(seat[(i+1)%count],a),up)));
 const offset=(v,i,d,y)=>{
  const n=add(outward[i],outward.at(i-1));
  return add(vertical(v,y),mul(n,d/dot(n,outward[i])));
 };
 const ring=seat.map((v,i)=>offset(v,i,.083,top-.105));
 const bearer=seat.map((v,i)=>offset(v,i,-.068,floor-.115));
 for(const [i,v] of seat.entries()){
  const j=(i+1)%count;
  b.beam(ring[i],ring[j],.166,.21,'base','Опорное кольцо');
  b.beam(bearer[i],bearer[j],.14,.15,'base','Обвязка настила');
  const stub=mean([bearer[i],bearer[j]]);
  b.beam(vertical(stub,top+.085),vertical(stub,floor-.19),.11,.079,'base','Стойка настила',outward[i]).seat=v;
  if(i%2)continue;
  const head=mean([ring[i],ring[j]]),out=outward[i];
  const pad=add(vertical(head,0),mul(out,.28)),foot=vertical(pad,.065);
  b.beam(pad,vertical(pad,.11),.205,.204,'steel','Башмак опоры',out);
  b.beam(foot,head,.145,.17,'base','Наклонная опора',out);
  if(i===0)servicePath=serviceDuct(b,foot,head,out,floor);
 }
 // The decagonal bearer is fitted to the actual TRIA seam, including the
 // small X/Z stretch used by the catalogue mesh to meet both diameters.
 const cuts=bearer.map((a,i)=>{
  const out=unit(cross(up,sub(a,bearer.at(i-1))));
  const n=dot(out,sub(a,center))<0?mul(out,-1):out;
  return {n,d:dot(n,a)-.07};
 });
 const limits=bearer.map(p=>Math.abs(p[0])),n=Math.floor((Math.max(...limits)-.19)/.56);
 for(let i=-n;i<=n;i++){
  const x=i*.56,y=floor-.115;
  const end=sign=>Math.min(...cuts.filter(({n})=>n[2]*sign>1e-8).map(({n,d})=>(d-n[0]*x-Math.abs(n[0])*.0425)/(n[2]*sign)));
  const back=-end(-1),front=end(1);
  if(front>back+.1)b.beam([x,y,back],[x,y,front],.085,.15,'base','Лага настила');
 }
 return {ring,servicePath};
}

export function buildSaucer(c,b){
 const r=c.diameter/2,h=c.height/2,fine=c.profile==='fine';
 const shellBottom=2,equator=shellBottom+h,floor=equator-1.20;
 const center=[0,equator,0],{faces,rings,levels,template}=pattern(fine);
 const count=rings[0].length,rows=levels.length-1;
 const ordinates=levels.map((y,i)=>i===0?0:i===1?.635:i===2?1.20:
  1.20+(h-1.20)*(.26+.74*(y-levels[2])/(levels.at(-1)-levels[2])));
 const frontTip=rings[1].find(({p})=>Math.abs(p[0])<1e-6&&p[2]>0);
 const lift=sign=>{
  const points=new Map();
  for(const ring of rings)for(const v of ring){
   let [x,,z]=mul(v.p,r/4.6);
   // Balance the two polar pitches on the fine mesh. In the 9.2 m lens
   // the ten wide polar triangles then fit a 1.2 m strip before folding.
   if(fine&&v.row>=rows-2){
    const scale=v.row===rows-2?.94:v.row===rows-1?1.05:1;
    x*=scale;z*=scale;
   }
   // Reserve a real door width even on the smallest twenty-bay rim.
   if(z>r*.73&&Math.abs(v.p[0])<1.02&&v.row!==1&&v.row<=2){
    x=Math.sign(x)*Math.max(Math.abs(x),v.row===0?1.165:.96);
    if(v.row===0)z-=.11;
   }
   if(fine&&v.row===3&&z>r*.68&&Math.abs(x)<.25)x=0;
   points.set(v,[x,equator+sign*ordinates[v.row],z]);
  }
  return points;
 };
 const top=lift(1),bottom=lift(-1);
 const ring=(points,k)=>rings[k].map(v=>points.get(v));
 const deck=ring(bottom,2),seat=ring(bottom,rows-2);
 const door=[deck,ring(bottom,1),ring(top,0),ring(top,1),ring(top,2)];
 const crown=c.profile==='crown';
 if(crown)buildCrown(b,ring(top,2),[0,equator+h,0],center,c);
 for(const [half,points] of [['Верх',top],['Низ',bottom]])for(const [i,t] of faces.entries()){
  if(t.includes(frontTip)||crown&&points===top&&t.some(v=>v.row>2))continue;
  const p=t.map(v=>points.get(v));
  let n=normal(p);
  if(dot(n,relative(p,center))<0){n=mul(n,-1);p.reverse()}
  const level=Math.max(...t.map(v=>v.row));
  const bay=Math.round(azimuth(mean(p))*count/Math.PI);
  const pitch=2*count/5,zone=Math.abs(bay)%pitch;
  const glazed=level===1&&zone>=2&&zone<=pitch-2;
  const cell=half+' TRIA · '+(i+1);
  if(glazed)windowPane(b,p,n,cell);
  else b.panel(p,'metal','Кассета TRIA',{normal:n,cell});
  for(const [j,a] of p.entries()){
   const d=p.at(j-1);
   // The threshold instead bears on a header entirely below the deck.
   if(a[1]===floor&&d[1]===floor&&a[2]>0&&d[2]>0&&a[0]*d[0]<0)continue;
   b.edge(a,d,n,'wood','Ребро TRIA',.076,.112);
  }
 }
 b.panel(deck,'floor','Настил',{normal:up});
 const entry=entrance(b,door,floor,r);
 const {ring:carrier,servicePath}=support(b,seat,floor);
 const access=lensAccess(b,floor,r,{...entry,ring:carrier});
 return {floor,threshold:floor,equator,supportTop:seat[0][1],shellBottom,shellTop:shellBottom+c.height,
  template,...access,servicePath,openings:[{name:'Вход с площадки',from:[0,floor,r+.82],to:[0,floor,0],width:1.04,height:2.1}]};
}
