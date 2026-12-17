import {add,sub,mul,dist,mag,cross,mean,unit} from './geometry.js';
import {clip} from './room-envelope.js';

// A separate concept bill. Keep every original structural polygon and key
// unchanged. Count shared ribs once and split crossing members at the entry.
const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
const id=(a,b)=>[key(a),key(b)].sort().join(';');
const surface=polygon=>polygon.slice(2).reduce((s,v,i)=>s+.5*mag(cross(sub(v,polygon[0]),sub(polygon[i+1],polygon[0]))),0);
const trim=(p,lo,hi,top)=>clip(clip(clip(p,0,lo,1),0,hi,-1),1,top,-1);
const blend=(a,b,t)=>add(a,mul(sub(b,a),t));
function parts(a,b,lo,hi,top){
 const ts=[0,1];
 for(const [k,x] of [[0,lo],[0,hi],[1,top],[2,0]]){
  const t=(x-a[k])/(b[k]-a[k]);
  if(t>0&&t<1)ts.push(t);
 }
 ts.sort((x,y)=>x-y);
 const runs=[];
 for(let i=1;i<ts.length;i++){
  const t=ts[i-1],s=ts[i],p=blend(a,b,(t+s)/2);
  if(s-t<1e-8||p[2]>0&&p[0]>lo&&p[0]<hi&&p[1]<top)continue;
  if(runs.length&&Math.abs(t-runs.at(-1)[1])<1e-8)runs.at(-1)[1]=s;
  else runs.push([t,s]);
 }
 return runs.map(([t,s])=>[blend(a,b,t),blend(a,b,s)]);
}

export function canopyPlan(model,plan){
 const {cover}=plan.settings;
 const [x0]=plan.threshold,lo=x0-.52,hi=x0+.52,top=2.05;
 const ribs=new Map(),edges=new Set(),jambs=new Map(),corners=new Map();
 const panels=[],door=[],barriers=[];
 let area=0,flap=0;
 const line=(list,a,b)=>{
  const length=dist(a,b);if(length<.0005)return;
  list.set(id(a,b),{a,b,length});
  corners.set(key(a),a);corners.set(key(b),b);
 };
 for(const f of model.faces){
  if(f.bottom||!f.p.length||f.p.every(p=>p[1]<.001))continue;
  const p=f.p.map(([x,y,z])=>{const [u,v]=plan.shell.local(x,z);return [u,y,v]});
  const center=mean(p),normal=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  area+=surface(p);
  for(const height of [.09,1.1,1.78]){
   const hits=[];
   for(let j=0;j<p.length;j++){
    const a=p.at(j-1),b=p[j];
    if((a[1]>height)===(b[1]>height))continue;
    const q=blend(a,b,(height-a[1])/(b[1]-a[1]));
    hits.push([q[0],q[2]]);
   }
   if(hits.length===2)barriers.push(hits);
  }
  for(let i=0;i<p.length;i++){
   const a=p.at(i-1),b=p[i],k=id(a,b);
   if(edges.has(k))continue;
   edges.add(k);
   for(const [u,v] of parts(a,b,lo,hi,top))line(ribs,u,v);
  }
  const front=center[2]>0&&p.some(a=>a[0]>=lo)&&p.some(a=>a[0]<=hi)&&p.some(a=>a[1]<=top);
  const opening=front?trim(p,lo,hi,top):[];
  if(opening.length<3||surface(opening)<1e-7){
   panels.push({key:f.faceKey,p,normal,cut:false});continue;
  }
  const band=clip(clip(p,0,lo,1),0,hi,-1);
  for(const q of [clip(p,0,lo,-1),clip(p,0,hi,1),clip(band,1,top,1)]){
   if(q.length>=3&&surface(q)>1e-7)panels.push({key:f.faceKey,p:q,normal,cut:true});
  }
  door.push({key:f.faceKey,p:opening,normal,cut:true});flap+=surface(opening);
  for(let j=0;j<opening.length;j++){
   const a=opening.at(j-1),b=opening[j];
   if([[0,lo],[0,hi],[1,top]].some(([k,t])=>Math.abs(a[k]-t)<1e-6&&Math.abs(b[k]-t)<1e-6))line(jambs,a,b);
  }
 }
 const bars=[...ribs.values(),...[...jambs].filter(([k])=>!ribs.has(k)).map(([,q])=>({...q,edge:true}))];
 const length=bars.reduce((s,q)=>s+q.length,0);
 const floor=plan.shell.floor.map(p=>p.slice());
 return {cover,area,flap,barriers,panels,door,lo,hi,top,length,bars,corners:[...corners.values()],floor,
  peak:plan.bands.profile.peak,seal:[...jambs.values()].reduce((s,q)=>s+q.length,0)};
}
export function canopyBudget(canopy,{ribRate=0,skinRate=0,doorRate=0}={}){
 const frame=canopy.length*ribRate,skin=canopy.area*skinRate;
 return {frame,skin,door:doorRate,total:frame+skin+doorRate,complete:[ribRate,skinRate,doorRate].every(q=>q>0)};
}
export function coverClear(plan,x,z,opened){
 const {shell,canopy}=plan,[u,v]=shell.local(x,z);
 const entry=opened&&u>canopy.lo+.24&&u<canopy.hi-.24&&v>0;
 if(entry)return true;
 // Walking through a taut wall is impossible even with the floor hidden.
 // Sweep the body at ankle and head height, on both sides of the fabric.
 for(const b of canopy.barriers??[]){
  const [[a,t],[p,q]]=b,dx=p-a,dz=q-t;
  const k=Math.max(0,Math.min(1,((u-a)*dx+(v-t)*dz)/(dx*dx+dz*dz||1)));
  if(Math.hypot(u-(a+dx*k),v-(t+dz*k))<.24)return false;
 }
 return true;
}
