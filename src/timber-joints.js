import {add,sub,mul,dot,cross,dist,mean,unit} from './geometry.js';
import {otherRailIntersections} from './rail-intersections.js';

const eps=1e-8;
const solid=surfaces=>({surfaces,pieces:[surfaces],valid:true});
const normal=([a,b,c])=>unit(cross(sub(b,a),sub(c,a)));

// Rectangular stock centred on the axis. Matched end planes extend the
// outer arris past the node and shorten the inner one by the same amount.
function stock(r,cuts){
 const {side,n,u}=r.frame;
 const ring=(p,plane)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
  const v=add(mul(side,i*r.width/2),mul(n,j*r.depth/2));
  return add(p,plane?sub(v,mul(u,dot(v,plane)/dot(u,plane))):v);
 });
 const a=ring(r.a,cuts[0]),b=ring(r.b,cuts[1]);
 return solid([a.slice().reverse(),b,...a.map((p,i)=>{
  const j=(i+1)%4;
  return [p,a[j],b[j],b[i]];
 })]);
}

function mitres(rails){
 const nodes=new Map(),cuts=rails.map(()=>[]);
 for(const [i,r] of rails.entries())for(const [end,p] of [r.a,r.b].entries()){
  const key=[r.kind,r.name,r.width,r.depth,...p.map(x=>Math.round(x/eps))].join('/');
  if(!nodes.has(key))nodes.set(key,[]);
  nodes.get(key).push({i,end,ray:mul(r.frame.u,end?-1:1)});
 }
 for(const node of nodes.values()){
  if(node.length!==2)continue;
  const [a,b]=node,r=rails[a.i],s=rails[b.i];
  // Only like members bending in the same section plane. Ignore straight
  // continuations, sharp forks and extensions longer than half a blank.
  const cos=dot(a.ray,b.ray);
  if(cos>.001||cos<-.999999||Math.abs(dot(r.frame.n,s.frame.n))<1-eps)continue;
  if(r.width*Math.sqrt((1+cos)/(1-cos))>=Math.min(r.length,s.length))continue;
  cuts[a.i][a.end]=cuts[b.i][b.end]=unit(sub(a.ray,b.ray));
 }
 return cuts;
}

// Intersect a convex blank with the exterior half-space of a support face.
function clip(faces,n,offset){
 const cap=[],out=[];
 for(const face of faces){
  const poly=[];
  for(const [i,p] of face.entries()){
   const q=face[(i+1)%face.length],a=dot(p,n)-offset,b=dot(q,n)-offset;
   if(a>=-eps)poly.push(p);
   if(a>eps&&b< -eps||a< -eps&&b>eps)poly.push(add(p,mul(sub(q,p),a/(a-b))));
  }
  for(const p of poly)if(Math.abs(dot(p,n)-offset)<=eps&&!cap.some(v=>dist(v,p)<eps))cap.push(p);
  if(poly.length>=3)out.push(poly);
 }
 if(cap.length<3)return null;
 const o=mean(cap),x=unit(sub(cap[0],o)),y=cross(x,n);
 const angle=p=>Math.atan2(dot(sub(p,o),y),dot(sub(p,o),x));
 out.push(cap.sort((p,q)=>angle(p)-angle(q)));
 return solid(out);
}

// Only accept local end cuts. A through-crossing needs a different joint.
function bearing(r,body,tool,support){
 const points=body.surfaces.flat(),u=r.frame.u;
 const mid=dot(mean([r.a,r.b]),u);
 // A sheet batten can approach a bevelled cut rib at a shallow
 // angle. Permit the longer scribe only against that rib, after the
 // intersection test. The centre of the member must still survive.
 const sections=r.batten&&support.section?4:2.1;
 let best=null,loss=Math.min(r.length*(r.seat ? .96 : .45),sections*Math.max(r.width,r.depth,support.width,support.depth));
 for(const face of tool.surfaces){
  const n=normal(face),cos=dot(n,u);
  if(Math.abs(cos)<(r.batten ? .1 : .35))continue;
  const offset=dot(n,face[0]);
  const waste=points.filter(p=>dot(p,n)<offset-eps);
  if(!waste.length||waste.some(p=>(dot(p,u)-mid)*cos>=0))continue;
  if(r.seat&&support.section&&cos<.5)continue;
  const depth=Math.max(...waste.map(p=>offset-dot(p,n)))/Math.abs(cos);
  if(depth>=loss)continue;
  best={n,offset,depth};loss=depth;
 }
 return best;
}

export function fitTimberJoints(beams){
 const rails=beams.filter(r=>!r.solid);
 const cuts=mitres(rails),bodies=rails.map((r,i)=>stock(r,cuts[i]));
 const changed=new Set();
 for(const [i,r] of rails.entries())if(Number.isFinite(r.ceiling)){
  const s=bodies[i].surfaces;
  if(!s.some(face=>face.some(v=>v[1]>r.ceiling+eps)))continue;
  const body=clip(s,[0,-1,0],-r.ceiling);
  if(!body)throw Error('Рейка вне нижней оболочки · '+r.id);
  bodies[i]=body;changed.add(i);
 }
 const pairs=otherRailIntersections([],bodies);
 for(const [i,ends] of cuts.entries())if(ends.length)changed.add(i);
 for(const [a,b] of pairs){
  if((changed.has(a)||changed.has(b))&&!otherRailIntersections([],[bodies[a],bodies[b]]).length)continue;
  if([a,b].some(i=>['linen','plant','water'].includes(rails[i].kind)))continue;
  const options=[];
  for(const [i,j] of [[a,b],[b,a]]){
   if(cuts[i].length||rails[i].kind==='steel')continue;
   const candidate=bearing(rails[i],bodies[i],bodies[j],rails[j]);
   if(candidate)options.push({i,...candidate});
  }
  if(!options.length)continue;
  const {i,n,offset}=options.sort((a,b)=>a.depth-b.depth)[0];
  const body=clip(bodies[i].surfaces,n,offset);
  if(!body)continue;
  bodies[i]=body;
  changed.add(i);
 }
 // Scribe the base of each short upright to the actual cut faces at
 // its own seat node. Never use a remote plane of the shell as a cutter.
 const ribs=beams.filter(r=>r.section&&r.solid);
 for(const [i,r] of rails.entries())if(r.seat||r.batten){
  for(const rib of ribs){
   if(r.seat&&Math.min(dist(rib.a,r.seat),dist(rib.b,r.seat))>1e-6)continue;
   if(r.batten&&r.a.some((v,j)=>Math.max(v,r.b[j])+.3<Math.min(rib.a[j],rib.b[j])||
      Math.min(v,r.b[j])-.3>Math.max(rib.a[j],rib.b[j])))continue;
   if(!otherRailIntersections([],[bodies[i],rib.solid]).length)continue;
   const cut=bearing(r,bodies[i],rib.solid,rib);
   if(!cut)continue;
   const body=clip(bodies[i].surfaces,cut.n,cut.offset);
   if(body){bodies[i]=body;changed.add(i)}
  }
 }
 for(const i of changed){
  const r=rails[i],s=bodies[i];
  const axis=s.surfaces.flat().map(p=>dot(p,r.frame.u));
  r.length=Math.max(...axis)-Math.min(...axis);
  r.solid=s;
 }
 const unresolved=otherRailIntersections([],bodies).map(pair=>pair.map(i=>rails[i].id));
 return {fitted:changed.size,unresolved};
}
