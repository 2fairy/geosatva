// Four optional study posts. World coordinates are metres; stock is in mm.
// Their feet form one rectangle symmetric about the plan centre. Each head
// is cut on an actual downward-facing facet of a finished rail solid.
import {add,sub,mul,cross,mag,unit,dot} from './geometry.js';
import {otherRailIntersections} from './rail-intersections.js';
const eps=1e-8,signs=[[1,1],[-1,1],[-1,-1],[1,-1]];
const fail=reason=>({status:'unavailable',reason,posts:[]});
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;
const ccw=p=>area(p)<0?p.toReversed():p;
const box=p=>p[0].map((_,k)=>[Math.min(...p.map(a=>a[k])),Math.max(...p.map(a=>a[k]))]);
const overlap=(a,b)=>a.every(([lo,hi],i)=>lo<=b[i][1]+eps&&b[i][0]<=hi+eps);
const rect=(x,z,rx,rz)=>[[x-rx,z-rz],[x+rx,z-rz],[x+rx,z+rz],[x-rx,z+rz]];
const side=(p,a,b)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function clip(subject,window){
 let p=subject;
 for(const [j,a] of window.entries()){
  const b=window[(j+1)%window.length],out=[];
  for(const [i,s] of p.entries()){
   const t=p[(i+1)%p.length],u=side(s,a,b),v=side(t,a,b);
   if(u>=-eps)out.push(s);
   if((u< -eps&&v>eps)||(u>eps&&v< -eps))out.push([s[0]+(t[0]-s[0])*u/(u-v),s[1]+(t[1]-s[1])*u/(u-v)])
  }
  p=out;if(p.length<3||Math.abs(area(p))<eps**2)return []
 }
 return p
}
function closest(p,q){
 if(p.every((a,i)=>side(q,a,p[(i+1)%p.length])>=-eps))return q;
 let answer,best=Infinity;
 for(const [i,a] of p.entries()){const b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;if(l<eps**2)continue;
  const t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/l)),r=[a[0]+t*dx,a[1]+t*dz],d=Math.hypot(r[0]-q[0],r[1]-q[1]);
  if(d<best){best=d;answer=r}
 }
 return answer
}
function underside(p){
 const raw=p.slice(1,-1).reduce((n,a,i)=>add(n,cross(sub(a,p[0]),sub(p[i+2],p[0]))),[0,0,0]);
 if(mag(raw)<eps**2)return null;const n=unit(raw);
 return n[1]<-eps?n:null
}
export function planQuarterPosts(model,part,stock={}){
 if(!part||model.parts?.length!==1||model.parts[0].id!==part.id||Math.abs(part.y)>eps||part.parent||part.dir==='top')return fail('single-ground-dome');
 const width=stock.width??95,depth=stock.depth??45,hx=width/2000,hz=depth/2000;
 if(![hx,hz].every(v=>Number.isFinite(v)&&v>eps))return fail('stock');
 const floor=ccw(part.local.floor.map(p=>[p[0]+part.x,p[2]+part.z])),[[x0,x1],[z0,z1]]=box(floor);
 const cx=(x0+x1)/2,cz=(z0+z1)/2,q=[(x1-x0)/4,(z1-z0)/4];
 if(q[0]<=hx||q[1]<=hz)return fail('stock');
 const rails=model.rails?.rails??[],built=[],unknown=[],bySign=signs.map(()=>[]);
 const lengths=rails.map(r=>mag(sub(r.a,r.b))).sort((a,b)=>a-b);
 // Do not move a quarter point more than one typical rail length or into
 // a different quadrant. If no four seats fit in this window, omit the set.
 const search=Math.min(q[0]*.68,q[1]*.68,lengths.length?lengths[lengths.length>>1]:0);
 if(!(search>eps))return fail('no-four-seats');
 const window=rect(...q,search,search),windowBox=box(window);
 for(const [i,rail] of rails.entries()){
  if(!rail.solid?.valid){
   // A missing physical rail cannot certify a contact. Avoid its nominal
   // prism and possible end overhang conservatively in plan.
   const m=mag(sub(rail.b,rail.a))*.5+Math.max(width,depth)/1000;
   unknown.push(box([[Math.min(rail.a[0],rail.b[0])-m,Math.min(rail.a[2],rail.b[2])-m],
    [Math.max(rail.a[0],rail.b[0])+m,Math.max(rail.a[2],rail.b[2])+m]]));continue
  }
  const surfaces=rail.solid.surfaces,points=surfaces.flat();if(!points.length)continue;
  const item={solid:rail.solid,bounds:box(points),railIndex:rail.index??i};built.push(item);
  if(!rail.owners.includes(part.id)||rail.clashes?.length||rail.noContact||rail.fit===false||
   [rail.solid.endAContact,rail.solid.endBContact].some(c=>c?.contactArea===0))continue;
  for(const p of surfaces){
   const n=underside(p);if(!n||rail.frame?.n&&dot(n,rail.frame.n)>-1+1e-6||Math.max(...p.map(v=>v[1]))<=eps)continue;
   const projected=ccw(p.map(v=>[v[0],v[2]]));
   for(const [j,[sx,sz]] of signs.entries()){
    const poly=ccw(projected.map(([x,z])=>[sx*(x-cx),sz*(z-cz)]));if(!overlap(box(poly),windowBox))continue;
    const clipped=clip(poly,window);if(!clipped.length)continue;
    bySign[j].push({poly:clipped,b:box(clipped),n,p,projected,item})
   }
  }
 }
 if(bySign.some(a=>!a.length))return fail('no-four-seats');
 // Intersect in a common mirrored quadrant. Selecting each of the four
 // closest rails independently would generally produce four asymmetric feet.
 let cells=[{p:window,b:windowBox,choices:[]}];
 for(const candidates of bySign){
  const next=[];for(const c of cells)for(const f of candidates){
   if(!overlap(c.b,f.b))continue;
   const p=clip(c.p,f.poly);if(p.length)next.push({p,b:box(p),choices:[...c.choices,f]})
  }
  cells=next;if(!cells.length)return fail('no-four-seats')
 }
 const samples=[];
 for(const cell of cells){
  const a=closest(cell.p,q),b=cell.p.reduce((v,p)=>[v[0]+p[0]/cell.p.length,v[1]+p[1]/cell.p.length],[0,0]);
  if(!a)continue;
  for(const t of [0,.5,1]){
   const uv=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=Math.hypot(uv[0]-q[0],uv[1]-q[1]);
   if(d<=search+eps){
    const fraction=Math.min(...cell.choices.map((f,i)=>{
     const [sx,sz]=signs[i];return Math.abs(area(clip(rect(cx+sx*uv[0],cz+sz*uv[1],hx,hz),f.projected)))/(4*hx*hz)
    }));
    // A broad contact can trade at most one stock width of additional travel.
    // This is a geometric preference and carries no bearing-capacity rating.
    samples.push({uv,cell,d,cost:d+(1-Math.min(1,fraction))*Math.max(width,depth)/1000})
   }
  }
 }
 samples.sort((a,b)=>a.cost-b.cost||a.d-b.d);
 for(const {uv,cell,d} of samples){
  if(uv[0]<=hx+eps||uv[1]<=hz+eps)continue;
  const posts=[];
  for(const [i,[sx,sz]] of signs.entries()){
   const f=cell.choices[i],x=cx+sx*uv[0],z=cz+sz*uv[1],foot=rect(x,z,hx,hz),footBox=box(foot);
   if(unknown.some(b=>overlap(footBox,b))||foot.some(p=>floor.some((a,j)=>side(p,a,floor[(j+1)%floor.length])< -eps)))break;
   const y=(x,z)=>f.p[0][1]-(f.n[0]*(x-f.p[0][0])+f.n[2]*(z-f.p[0][2]))/f.n[1];
   const base=foot.map(([a,b])=>[a,0,b]),head=foot.map(([a,b])=>[a,y(a,b),b]);
   if(head.some(p=>p[1]<=eps||!Number.isFinite(p[1])))break;
   const contact=clip(foot,f.projected),contactArea=Math.abs(area(contact))/Math.abs(f.n[1])*1e6;
   if(contactArea<=1e-6)break;
   const surfaces=[base,head.toReversed(),...base.map((p,j)=>[p,head[j],head[(j+1)%4],base[(j+1)%4]])];
   const solid={surfaces,pieces:[surfaces],valid:true},bounds=box([...base,...head]);
   const others=built.filter(b=>overlap(b.bounds,bounds)).map(b=>b.solid);
   if(otherRailIntersections([], [solid,...others]).some(pair=>pair.includes(0)))break;
   posts.push({id:'post-'+part.id+'-'+(i+1),owner:part.id,railIndex:f.item.railIndex,
    target:[cx+sx*q[0],0,cz+sz*q[1]],base:[x,0,z],top:[x,y(x,z),z],width,depth,height:y(x,z),displacement:d,
    contactArea,contactFraction:Math.abs(area(contact))/(4*hx*hz),
    contactPolygon:contact.map(([a,b])=>[a,y(a,b),b]),surfaces})
  }
  if(posts.length===4)return {status:'placed',reason:null,posts}
 }
 return fail('no-four-seats')
}
