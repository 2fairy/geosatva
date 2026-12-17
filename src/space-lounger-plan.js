import {spanAt,pointInside} from './space-contours.js';

// The front of a bed is straight and parallel to a pool facet where
// possible. Its slats end against the actual, often non-circular wall.
export const restLength=2.04;
const half=restLength/2;
const step=restLength/34;
const lerp=([x,z],[a,b],k)=>[x+(a-x)*k,z+(b-z)*k];
const distance=([x,z],[a,b])=>(x-a)**2+(z-b)**2;

function segment2([x,z],[a,b],[u,v]){
 const dx=u-a,dz=v-b;
 const k=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return (x-a-k*dx)**2+(z-b-k*dz)**2;
}

function side([a,b],[x,z],[u,v]){return (x-a)*(v-b)-(z-b)*(u-a)}

function crosses(a,b,poly,r){
 const gap=Math.max(1e-10,r*r-1e-8);
 let c=poly.at(-1),s=side(a,b,c);
 for(const d of poly){
  const t=side(a,b,d);
  if(s*t<0&&side(c,d,a)*side(c,d,b)<0||
     segment2(c,a,b)<gap||segment2(a,c,d)<gap||segment2(b,c,d)<gap)return true;
  c=d;s=t;
 }
 return false;
}

export function loungerTouch(seat,x,z,r){
 if(!seat)return false;
 const [a,b,c,d]=seat.box;
 if(x+r<a||x-r>b||z+r<c||z-r>d)return false;
 return pointInside(seat.shape,x,z)||crosses([x,z],[x,z],seat.shape,r);
}

export function byLounger(seat,u,d){
 const {nx,nz}=seat;
 return [nx*d-nz*u,nz*d+nx*u];
}

function envelope(boundary,angle,width){
 const nx=Math.sin(angle),nz=-Math.cos(angle);
 const local=boundary.map(([x,z])=>[-nz*x+nx*z,nx*x+nz*z]);
 const rear=t=>spanAt(local,0,t)?.[1]??0;
 const ends=Array.from({length:35},(_,i)=>rear(-half+i*step)-.032);
 // If a wall joint falls between two cuts include that low point too.
 for(const [x,z] of local)if(z>0&&Math.abs(x)<half){
  const j=Math.floor((x+half)/step);
  ends[j]=Math.min(ends[j],z-.032);
  ends[j+1]=Math.min(ends[j+1],z-.032);
 }
 // The last three slats taper at the head and feet. Keep at least
 // 640 mm through the full torso and 480 mm across each end.
 const min=Math.min(...ends.slice(3,-3)),front=min-width;
 if(Math.min(...ends)-front<.54)return;
 if(front<1.6||Math.max(...ends)-front>1.02)return;
 const seat={nx,nz,front,length:restLength,width,ends};
 seat.centre=byLounger(seat,0,front+width/2);
 // A 60 mm clipped end keeps both front corners out of the walkway.
 const outline=[[-half,front+.06],[-half+step,front],[half-step,front],[half,front+.06],
  ...ends.map((z,i)=>[-half+i*step,z]).reverse()];
 seat.shape=outline.map(([x,z])=>byLounger(seat,x,z));
 const xs=seat.shape.map(p=>p[0]),zs=seat.shape.map(p=>p[1]);
 seat.box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];
 return seat;
}

function connected(plan,seat,solids,paths){
 const {width,bands:{standing}}=plan,r=width/2;
 if(plan.link?.blocks(seat.box))return;
 for(const ring of solids){
  if(pointInside(ring,...seat.centre)||pointInside(seat.shape,...ring[0]))return;
  for(let i=0;i<ring.length;i++)if(crosses(ring.at(i-1),ring[i],seat.shape,.072))return;
 }
 for(const path of paths)for(let i=1;i<path.length;i++){
  if(crosses(path[i-1],path[i],seat.shape,r+.008))return;
 }
 const to=byLounger(seat,0,seat.front-r-.017);
 if(!pointInside(standing,...to)||crosses(to,to,standing,r)||
    solids.some(poly=>pointInside(poly,...to)||crosses(to,to,poly,r)))return;
 // Branch only from an already reachable segment. Check the full swept
 // diameter along the spur, including the turns, independently of the grid.
 const froms=[];
 for(const path of paths){
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.sqrt(distance(a,b))/.35));
   for(let j=0;j<=n;j++)froms.push(lerp(a,b,j/n));
  }
 }
 froms.sort((a,b)=>distance(a,to)-distance(b,to));
 for(const a of froms){
  if(crosses(a,to,standing,r)||crosses(a,to,seat.shape,r)||solids.some(p=>crosses(a,to,p,r)))continue;
  seat.approach=to;
  return [a,to];
 }
}

export function furnishPool(plan,q,paths,sweep){
 const {pool,sauna}=q;
 const contours=[pool.outer];
 if(sauna)contours.push(sauna.shape);
 if(pool.parts.stairs)contours.push(pool.parts.stairs.shape);
 const band=plan.bands.profile.clear(0,1.18);
 if(!band.length)return;
 const sign=sauna||!pool.sunken?q.side:(q.seed%2===0?-1:1);
 // Start along the back of the pool. Try the other two dry sides when
 // widening the cabin or selecting a different passage closes that bay.
 // In the small room the near edge of a centred lounger can be hidden
 // behind the raised tub. Try the rear bay visible across its dry side.
 const degrees=pool.sunken?[0,60,-60,120,-120,15,-15,30,-30,45,-45]:
  [-15,0,-30,-45,-60,15,30,45,60,120,-120];
 degrees.push(75,-75,90,-90,105,-105,135,-135);
 for(const width of [.695,.64])for(const a of degrees){
  const seat=envelope(band,a*sign*Math.PI/180,width);
  if(!seat)continue;
  const path=connected(plan,seat,contours,paths);
  if(!path)continue;
  const walk=sweep({occupied:[],shapes:[...contours,seat.shape]});
  if(walk.unusable||walk.stranded+walk.enclosed>.0001||walk.reachable<.9)continue;
  return {seat,path,walk};
 }
}

// Elevations of the removable slats, metres from the finished dry floor.
export function relaxAt(x){
 const slope=(a,b)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
 };
 return .347+.082*slope(-.94,-.4)-.098*slope(-.4,.046)+.351*slope(.046,1.08);
}
export function loungerBoards(seat){
 return seat.ends.slice(1).map((edge,i)=>{
  const x=-half+step*(i+.5),end=Math.min(seat.ends[i],edge)-seat.front;
  const left=relaxAt(x-step/2),right=relaxAt(x+step/2);
  return {x,left,right,angle:Math.atan((right-left)/step),step,end,start:i===0||i===33?.0605:.003};
 });
}
export function loungerView(seat,pool,paths){
 const at=(u,y,v)=>{
  const [x,z]=byLounger(seat,u,seat.front+v);
  return [x,y,z];
 };
 const [a,b]=pool.center;
 const [cx,cz]=seat.centre;
 const score=([x,z])=>{
  const dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz);
  const angle=(-dx*seat.nx-dz*seat.nz)/Math.max(d,.001);
  return Math.abs(d-2.37)+Math.max(0,.68-angle)*2.1;
 };
 const [vx,vz]=paths.flat().sort((x,y)=>score(x)-score(y))[0];
 const d=Math.hypot(vx-cx,vz-cz);
 return {
  view:{eye:[vx,1.235,vz],target:at(0,.397,.318),fov:Math.max(22,Math.min(68,Math.atan2(1.02,d)*360/Math.PI))},
  recline:{eye:at(.67,.856,seat.width/2),target:[a,.588,b],fov:63}
 };
}
