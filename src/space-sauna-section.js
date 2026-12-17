import {area,spanAt} from './space-contours.js';

// Coordinates in the horizontal plane of the sauna. The mouth faces +Z.
// The two jambs continue out towards the dome on separate radial planes.
const eps=1e-8;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const lerp=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const close=(p,q)=>p.every((v,k)=>Math.abs(v-q[k])<eps);
const clean=p=>p.filter((v,i)=>!close(v,p.at(i-1)));
const local=(s,x,z)=>[(x-s.x)*s.u-(z-s.z)*s.v,(x-s.x)*s.v+(z-s.z)*s.u];
export const place=(s,[x,z])=>[s.x+s.u*x+s.v*z,s.z-s.v*x+s.u*z];
function clip(p,side){
 const result=[];
 for(let i=0;i<p.length;i++){
  const a=p.at(i-1),b=p[i],da=side(a),db=side(b);
  if((da<0)!==(db<0))result.push(lerp(a,b,da/(da-db)));
  if(db>=0)result.push(b);
 }
 return clean(result);
}
export function wing(sec,side,z){
 return side*(sec.half+sec.spread[side<0?0:1]*(sec.face-z));
}
function wedge(sec,p,pad=0){
 p=clip(p,v=>sec.face-v[1]);
 for(const side of [-1,1])p=clip(p,([x,z])=>side*(wing(sec,side,z)-x)-pad);
 return p;
}
function baseRing(sec,p){
 // Extend only the threshold strip to the door plane. Its front edge
 // remains at the exact location reserved by the route solver.
 const j=p.findIndex(([x,z],i)=>Math.abs(z-sec.face)<eps&&Math.abs(p.at(i-1)[1]-z)<eps);
 if(j<0)return [];
 const ring=p.slice(j).concat(p.slice(0,j));
 const l=ring[0][0],r=ring.at(-1)[0];
 if(Math.abs(l-r)<2*sec.half-.001)return [];
 ring.push([r,sec.z],[l,sec.z]);
 return ring;
}

// Two straight places follow the chords of the dome, on one level. Fit
// the rear edge against every break of the seated profile on BOTH sides.
// The allowance includes the backrest, its supports and a small reveal.
function recliningBench(sec){
 const length=2,width=.62,slope=.29,start=.025;
 const u=1/Math.hypot(1,slope),v=slope*u;
 const lo=start+width*v,hi=lo+length*u;
 const xs=[lo,hi,-lo,-hi,...sec.back.map(([x])=>x).filter(x=>Math.abs(x)>lo&&Math.abs(x)<hi)];
 let intercept=-Infinity;
 for(const x of xs){
  const wall=spanAt(sec.back,0,x);
  if(!wall)return;
  intercept=Math.max(intercept,wall[0]+.177-Math.abs(x)*slope+width/u);
 }
 const lip=intercept+.024,round=.09;
 // Reserve the walker's radius plus 10 mm at the end of the approach,
 // 590 mm in from the door. Include the rounded centre of the seat.
 if(lip+slope*round>sec.z-.59-.25||lip+slope*hi>sec.face-.082)return;
 const zones=[-1,1].map(side=>[[0,0],[length,0],[length,width],[0,width]].map(([a,b])=>
  [side*(start+a*u+b*v),intercept+slope*start+a*v-b*u]));
 for(const p of zones.flat()){
  const slice=spanAt(sec.seat,0,p[0]);
  if(!slice||p[1]<slice[0]+.025||p[1]>slice[1]-.025)return;
 }
 return {slope,lip,round,zones,end:hi+.085};
}

// Clip the actual triangulated lining, including its diagonal seams.
// The 0.3% radial inset leaves a narrow shadow joint. A change of yaw
// or diameter changes both the plan and the scribed upper panels.
export function fitSauna(plan,s){
 const {shell,bands}=plan,{w,d,h}=s;
 if(w<1.94||d<1.35||h<2.15||!shell?.triangles?.length)return null;
 const [cx,cz]=local(s,0,0),half=w/2,z=d/2,face=z-.124;
 const spread=[-1,1].map(side=>clamp((half-side*cx)/Math.max(1.6,cz-face),.095,.62));
 const sec={half,z,face,spread,cx,cz,peak:0,patches:[],edges:[[],[],[]]};
 const ring=(p,scale,pad=0)=>wedge(sec,p.map(([x,z])=>local(s,x*scale,z*scale)),pad);
 const polygon=baseRing(sec,ring(shell.floor,.997));
 if(!polygon.length||area(polygon)<w*d*.88)return null;
 // Check the upper seat at its actual new level, including the edge.
 sec.seat=ring(bands.profile.clear(0,h-.067-1.185+.017),.991,.055);
 sec.lid=ring(bands.profile.clear(0,h-.061),.997);
 sec.back=ring(bands.seated??bands.profile.clear(0,1.55),.989,.066);
 sec.roof=ring(bands.profile.clear(0,h),.997);
 if(!sec.seat.length||!sec.back.length||!sec.roof.length||!sec.lid.length)return null;
 if(s.paired){
  sec.paired=recliningBench(sec);
  if(!sec.paired)return null;
 }
 for(const x of [-.54,0,.54]){
  if((spanAt(sec.seat,0,x)?.[0]??0)>-.645||(spanAt(sec.back,0,x)?.[0]??0)>-.52)return null;
 }
 const faces=[([,v])=>v-face,([u,v])=>u-wing(sec,-1,v),([u,v])=>u-wing(sec,1,v)];
 for(const triangle of shell.triangles){
  const p=wedge(sec,triangle.p.map(([x,y,z])=>[...local(s,x*.997,z*.997),y]));
  if(p.length<3)continue;
  for(let i=0;i<p.length;i++){
   const a=p.at(i-1),b=p[i];
   sec.peak=Math.max(sec.peak,b[2]);
   for(let j=0;j<3;j++){
    const f=faces[j];
    if(Math.abs(f(a))<eps&&Math.abs(f(b))<eps)sec.edges[j].push([a,b]);
   }
  }
  sec.patches.push({p,key:triangle.key});
 }
 if(sec.edges.some(row=>!row.length)||sec.edges[0].some(e=>e.some(p=>p[2]<h+.008)))return null;
 const shape=polygon.map(p=>place(s,p)),xs=shape.map(p=>p[0]),zs=shape.map(p=>p[1]);
 const box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 const depth=z-Math.min(...polygon.map(p=>p[1]));
 return {...s,shape,box,polygon,section:sec,depth,area:area(polygon),...openingStats(sec,h)};
}

// Compare the previous panoramic partition with the two rectangular
// openings on this exact sector. Count clear opening areas once, excluding
// the dome windows, framing, overlap of sliding panels and both glass faces.
function openingStats(sec,h){
 const head=h-.095,lightWidth=.28,lightHeight=head-.009-.019;
 const door=.8*lightHeight,glassArea=door+lightWidth*lightHeight;
 let glassBefore=door+2*(sec.half-.435)*(head-.083)+2*sec.half*(h-head);
 for(const [a,b] of sec.edges[0])glassBefore+=Math.abs(a[0]-b[0])*((a[2]+b[2])/2-h);
 for(const sign of [-1,1]){
  for(const [a,b] of sec.edges[sign<0?1:2]){
   const run=clip([[sign*sec.half,sec.face,.012],a,b],p=>p[2]-.338);
   if(run.length>2)glassBefore+=area(run.map(([x,z,y])=>[Math.hypot(x-sign*sec.half,z-sec.face),y]));
  }
 }
 return {glassBefore,glassArea,lightWidth,lightHeight,leafCount:sec.half>=1.25?1:2};
}

const unique=values=>values.sort((a,b)=>a-b).filter((a,i,p)=>!i||a-p[i-1]>.0001);
const samples=(l,r,n)=>Array.from({length:n+1},(_,i)=>l+(r-l)*i/n);
const rounded=(x,l,r,rad)=>{
 const d=Math.max(0,rad-Math.min(x-l,r-x));
 return rad-Math.sqrt(Math.max(0,rad*rad-d*d));
};
function benchRows(sec){
 // Each station records the rear and lip of a single continuous bench.
 // Include the actual lining breaks so a long slat cannot span a fold.
 const {seat,paired}=sec;
 const center=clamp(spanAt(seat,0,0)[0]+.69,-.465,-.315);
 function pair(x){
  const [a,b]=spanAt(seat,0,x)??[0,0];
  const curve=paired?paired.lip+paired.slope*Math.hypot(x,paired.round):center+.16*(x/(sec.half+.376))**2;
  return [a+.009,Math.min(curve,b-.014)];
 }
 function end(side){
  let l=0,r=Math.max(...seat.map(p=>p[0]*side));
  for(let i=0;i<16;i++){
   const m=(l+r)/2,[a,b]=pair(side*m);
   if(b-a<.254)r=m;else l=m;
  }
  return Math.min(l,paired?.end??l)*side;
 }
 function cuts(l,r,rad){
  return [l,r,...[.067,.212,.426,.68,1].flatMap(t=>[l+rad*t,r-rad*t])];
 }
 const l=end(-1),r=end(1),rad=.121;
 const xx=unique([...samples(l,r,22),...cuts(l,r,rad),
  ...seat.concat(sec.back).map(p=>p[0]).filter(x=>x>l&&x<r)]);
 const upper=xx.map(x=>{
  const [a,b]=pair(x),turn=rounded(x,l,r,rad);
  const wall=spanAt(sec.back,0,x);
  return {a:[x,a+turn*.42],b:[x,b-turn],back:wall?Math.max(a+.028,wall[0]+.032):b};
 });
 // A wide top returns towards the front at both ends. Scribe the lower
 // step to its actual lip, keeping the middle aisle free.
 const a=paired?paired.lip+paired.slope*.85+.045:Math.max(...upper.map(p=>p.b[1]))+.025;
 const b=sec.face-.098,h=.105;
 const lower=unique([...samples(a,b,13),...cuts(a,b,h)]).map(z=>{
  const turn=rounded(z,a,b,h);
  let end=wing(sec,-1,z)+.083;
  if(paired)end=Math.max(end,-(z-paired.lip-.045)/paired.slope);
  return {a:[end+turn*.63,z],b:[-.423-.086*((z-a)/(b-a)-.41)**2-turn,z]};
 });
 return [upper,lower];
}

function strip([x,z],[u,v],d){
 const t=d/Math.hypot(u-x,v-z),a=(z-v)*t,b=(u-x)*t;
 return [[x,z],[u,v],[u+a,v+b],[x+a,z+b]];
}
const rectangle=(l,r,a,b)=>[[l,a],[r,a],[r,b],[l,b]];
const clipped=(l,r,a,b,k)=>[[l,a],[r,a],[r,b-k],[r-k,b],[l+k,b],[l,b-k]];
function walls(s,head){
 const {polygon:p,section:{face:f,half:x},h}=s,panels=[];
 const add=(shape,lo,hi,kind,role)=>panels.push({shape,lo,hi,kind,role});
 const walls=[];
 for(let i=1;i<p.length-2;i++){
  const a=p[i-1],b=p[i];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])>.0001)walls.push(strip(a,b,.032));
 }
 for(const side of [-1,1]){
  const panel=(a,b,l,r)=>rectangle(...(side<0?[-b,-a]:[a,b]),l,r);
  const fixed=panel(.4,x-.035,f-.017,f),jamb=panel(x-.035,x,f-.017,s.d/2);
  for(const [a,b] of side<0?[[.4,.435],[.435+s.lightWidth,x-.035]]:[[.4,x-.035]]){
   const slab=panel(a,b,f-.017,f);
   add(slab,.012,.338,'stone','sill');
   add(slab,.338,head,'stone','screen');
  }
  if(side<0){
   const light=panel(.435,.435+s.lightWidth,f-.017,f);
   add(light,.012,.019,'stone','rail');
   add(light,.019,.019+s.lightHeight,'glass','sidelight');
   add(light,.019+s.lightHeight,head,'stone','rail');
  }
  add(jamb,.012,head,'stone','jamb');
  walls.push(fixed,jamb);
 }
 add(rectangle(-x,x,f-.017,f),head,h,'stone','transom');
 return {walls,panels};
}

// Each clipped surface is split at the same shadow line for the zone
// drawing, the actual assembly and its removable overhead layer. The
// packed frame uses [u,v,height], the returned triangles use [x,y,z].
function skin(sec,h){
 const out=[];
 function face(poly,kind,role,normal,cut,key){
  const p=poly.map(([x,z,y])=>[x,y,z]);
  for(let i=2;i<p.length;i++){
   const a=p[0],b=p[i-1],c=p[i];
   const e=b.map((v,k)=>v-a[k]),f=c.map((v,k)=>v-a[k]);
   const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];
   if(Math.hypot(...n)<1e-10)continue;
   const axis=normal??[a[0]-sec.cx,a[1],a[2]-sec.cz];
   const reverse=n[0]*axis[0]+n[1]*axis[1]+n[2]*axis[2]<0;
   out.push({p:reverse?[a,c,b]:[a,b,c],kind,role,cut,key});
  }
 }
 const levels=[.012,.338,h,100];
 function bands(p,role,n,key){
  for(let i=0;i<3;i++){
   const ring=clip(clip(p,a=>a[2]-levels[i]),a=>levels[i+1]-a[2]);
   if(ring.length<3)continue;
   const kind=i===0||role==='wing'?'stone':i===1?'lining':'roof';
   face(ring,kind,role,n,i===2,key);
  }
 }
 for(const {p,key} of sec.patches)bands(p,'shell',null,key);
 for(const side of [-1,1]){
  const anchor=[side*sec.half,sec.face,.012];
  for(const [a,b] of sec.edges[side<0?1:2])bands([anchor,a,b],'wing',[side,0,0]);
 }
 for(const [a,b] of sec.edges[0]){
  face([[a[0],sec.face,h],[b[0],sec.face,h],b,a],'stone','crown',[0,0,1],true);
 }
 return out;
}

// A flat, removable lid separates the steam room from the tall screen.
// Integrate the same clipped dome, including each rear slope. The signed
// XZ area removes vertical returns. Parallel boards use straight stock.
function saunaCeiling(sec,h,faces){
 const under=h-.067;
 function above(y){
  let volume=0;
  for(const {p} of faces){
   const ring=clip(p,a=>a[1]-y);
   for(let i=2;i<ring.length;i++){
    const a=ring[0],b=ring[i-1],c=ring[i];
    const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
    volume+=ny*.5*((a[1]+b[1]+c[1])/3-y);
   }
  }
  return volume;
 }
 const gross=above(.012),volume=gross-above(under);
 const panel=sec.lid??sec.roof;
 const rear=Math.min(...panel.map(p=>p[1])),span=sec.face-.017-rear;
 const boards=[],n=Math.ceil(span/.115);
 for(let i=0;i<n;i++){
  const a=rear+span*i/n,b=rear+span*(i+1)/n;
  const strip=clip(clip(panel,p=>p[1]-a-.0012),p=>b-.0012-p[1]);
  if(strip.length>2&&area(strip)>.00001)boards.push(strip);
 }
 return {under,top:h,shape:sec.roof,boards,gross,volume,above:above(h)};
}

export function sectorLocal(s){
 const {w,d,h,section:sec}=s,head=h-.095;
 const {walls:edges,panels}=walls(s,head);
 const rows=benchRows(sec);
 const benches=rows.map(path=>path.map(p=>p.a).concat(path.map(p=>p.b).reverse()));
 const seats=(sec.paired?[-1.02,1.02]:[-.434,.434]).map(x=>{
  const [a,b]=spanAt(benches[0],0,x);return [x,(a+b)/2];
 });
 const rear=sec.paired?sec.paired.lip+sec.paired.slope*1.03+.048:-.041;
 const guard=clipped(.495,Math.min(sec.half-.053,1.02),rear,sec.face-.091,.073);
 const heater=clipped(guard[0][0]+.068,guard[1][0]-.068,rear+.068,guard[3][1]-.068,.048);
 const outer=s.polygon,faces=skin(sec,h),ceiling=saunaCeiling(sec,h,faces);
 const upper=ceiling.under-1.185;
 return {w,d,h,x:w/2,z:d/2,inner:w/2-.058,head,half:.4,leaf:.4,track:sec.z-.055,
  outer,front:sec.face,roof:sec.roof,skin:faces,ceiling,panels,walls:edges,rows,benches,
  tops:[upper,(upper+.012)/2],seats,guard,heater,blocks:[...edges,...benches,guard],
  boundX:Math.max(...outer.map(p=>Math.abs(p[0]))),boundZ:Math.max(...outer.map(p=>Math.abs(p[1])))};
}
