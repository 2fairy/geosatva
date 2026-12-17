import {cross,dist,dot,mag,sub,unit} from './geometry.js';
import {panelSizes} from './modular-shell.js';

const eps=1e-7;
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
const edge=(a,b)=>[key(a),key(b)].sort().join('|');

// The two actual meshes bound each ray in a transverse half-plane. Follow
// their intersection from the front eave over the saddle to the back eave.
// Both roofs receive the very same vertices, with no wall across the opening.
function section(root,side,a,b,sign,count){
 const span=Math.abs(side.x-root.x);
 const planes=body=>body.filter(f=>!f.bottom).map(({p,n})=>[...n,dot(n,p[0])]);
 const A=planes(a),B=planes(b);
 const point=t=>{
  const y=Math.sin(t),z=Math.cos(t);
  const reach=(planes,x)=>{
   let r=Infinity;
   for(const [nx,ny,nz,d] of planes){
    const slope=ny*y+nz*z;
    if(slope>eps)r=Math.min(r,(d-nx*x)/slope);
   }
   return r;
  };
  let lo=span-side.w/2,hi=root.w/2;
  for(let i=0;i<36;i++){
   const k=(lo+hi)/2,x=root.x+sign*k;
   if(reach(A,x)>reach(B,x))lo=k;else hi=k;
  }
  const x=root.x+sign*(lo+hi)/2,r=reach(A,x);
  return [x,r*y,r*z];
 };
 // A ZOME saddle is taller than its half-span. Sample equal angles in
 // the normalised opening, then intersect the actual two roofs. This
 // keeps the valley mitre clear of the diamond tips on the shoulders.
 const foot=point(0),top=point(Math.PI/2);
 const ratio=root.local.system==='zome'?top[1]/foot[2]:1;
 const front=Array.from({length:count/2+1},(_,i)=>{
  if(i===0)return foot;
  if(i===count/2)return top;
  const angle=Math.PI*i/count;
  return point(ratio===1?angle:Math.atan2(ratio*Math.sin(angle),Math.cos(angle)));
 });
 return [...front,...front.slice(0,-1).reverse().map(([x,y,z])=>[x,y,-z])];
}

// Discard cells that cross the arch. The remaining whole panels expose one
// chain of native ribs. This avoids narrow fragments from intersecting the
// individual courses of two different size domes.
function border(body,cut){
 const edges=new Map();
 for(const f of body)if(!f.bottom)for(const [i,a] of f.p.entries()){
  const b=f.p[(i+1)%f.p.length],k=edge(a,b);
  if(!edges.has(k))edges.set(k,{a,b});
  edges.get(k)[cut(f)?'outside':'inside']=true;
 }
 const chain=[...edges.values()].filter(e=>e.outside&&e.inside);
 const starts=chain.flatMap(e=>[e.a,e.b]).filter(p=>Math.abs(p[1])<eps);
 if(starts.length!==2)return null;
 const points=[starts.sort((a,b)=>b[2]-a[2])[0]];
 while(chain.length){
  const last=key(points.at(-1)),i=chain.findIndex(e=>key(e.a)===last||key(e.b)===last);
  if(i<0)return null;
  const [e]=chain.splice(i,1);
  points.push(key(e.a)===last?e.b:e.a);
 }
 return points;
}

// A diamond course ends in a zigzag. At a protruding tip, both adjacent
// triangles can run to the same point on the arch and fold inwards. Use
// the other diagonal of that patch without moving any boundary vertex.
function unfold(f,g){
 const i=f.p.findIndex((a,k)=>g.p.includes(a)&&g.p.includes(f.p[(k+1)%3]));
 if(i<0)return;
 const a=f.p[i],b=f.p[(i+1)%3],c=f.p[(i+2)%3],d=g.p.find(p=>p!==a&&p!==b);
 if(!d||dot(f.n,sub(d,a))<=eps)return;
 const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
 const n=normal(c,a,d),m=normal(d,b,c);
 if(!(dot(n,f.n)>0&&dot(m,g.n)>0&&dot(n,sub(b,c))<-eps))return;
 f.p=[c,a,d];f.n=n;
 g.p=[d,b,c];g.n=m;
}

// A monotone strip between two ordered chains. Prefer broad triangles and
// reject inward-facing steps; do not split the diamonds outside this strip.
function join(part,rim,arch,sign,owner){
 const rows=rim.length,cols=arch.length;
 const boundary=[...rim,...arch];
 const table=Array.from({length:rows},()=>Array(cols));
 table[0][0]={cost:0};
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const prev=table[i][j];
  if(!prev)continue;
  const advance=(a,b,p)=>{
   if(sign<0)p.reverse();
   const v=cross(sub(p[1],p[0]),sub(p[2],p[0])),area=mag(v);
   if(area<eps)return;
   const n=unit(v);
   if(dot(n,sub(p[0],[part.x,0,part.z]))<=eps)return;
   const lengths=p.map((q,k)=>dist(q,p[(k+1)%3]));
   const shape=lengths.reduce((s,d)=>s+d*d,0)/(Math.sqrt(12)*area);
   const error=Math.max(0,...boundary.map(q=>dot(n,sub(q,p[0]))));
   const cost=prev.cost+shape*shape+1e4*error*error;
   if(!table[a][b]||cost<table[a][b].cost)table[a][b]={prev,cost,p,n};
  };
  if(i+1<rows)advance(i+1,j,[rim[i],arch[j],rim[i+1]]);
  if(j+1<cols)advance(i,j+1,[rim[i],arch[j],arch[j+1]]);
 }
 let step=table.at(-1).at(-1);
 if(!step)return null;
 const out=[],diamond=part.local.system==='zome';
 while(step.prev){
  const {p,n}=step;
  out.push({id:part.id,faceKey:part.id+'/arch/'+owner+'/'+out.length,p,n,
   kind:diamond?'cut':'triangle',trimmed:diamond});
  step=step.prev;
 }
 for(let i=1;i<out.length;i++)unfold(out[i-1],out[i]);
 return out;
}

export function joinedArches(parts,bodies){
 const [root,...sides]=parts;
 if(!root.fittedArches||!sides.length||sides.length>2||parts.some(p=>p.w!==p.l||Math.abs(p.y)>eps||Math.abs(p.z)>eps||p.systemMiddle||p.fixedYaw||p.link?.manual))return null;
 if(sides.some(p=>p.parent!==root.id||!['left','right'].includes(p.dir)||p.h>=root.h||p.w>=root.w||
     Math.abs(p.x-root.x)<=root.w/2||Math.abs(p.x-root.x)>=(root.w+p.w)/2))return null;
 if(new Set(sides.map(p=>Math.sign(p.x-root.x))).size!==sides.length)return null;
 const removed=new Set(),collars=[],bases=[];
 for(const [index,side] of sides.entries()){
  const sign=Math.sign(side.x-root.x),a=bodies[0],b=bodies[index+1];
  const arch=section(root,side,a,b,sign,8);
  const plane=arch[0][0];
  for(const [part,body,dir] of [[root,a,sign],[side,b,-sign]]){
   // Leave at least 150 mm between the eave cut and a native vertex.
   const margin=.15;
   const cut=f=>f.p.some(p=>dir*(p[0]-plane)>-margin);
   const rim=border(body,cut);
   if(!rim)return null;
   const faces=join(part,rim,arch,dir,side.id);
   if(!faces)return null;
   for(const f of body)if(cut(f))removed.add(f);
   collars.push(...faces);
   bases.push([part,arch[0],arch.at(-1)]);
  }
 }
 if(!panelSizes(collars,root.maxCellArea).within)return null;
 const result=[...bodies.flat().filter(f=>!f.bottom&&!removed.has(f)),...collars];
 // Integrate each footprint once, through the common horizontal chord.
 for(const d of parts){
  const centre=[d.x,0,d.z],floor=[];
  for(const f of result)if(f.id===d.id&&!f.bottom)for(const [i,a] of f.p.entries()){
   const b=f.p[(i+1)%f.p.length];
   if(Math.max(Math.abs(a[1]),Math.abs(b[1]))<eps)floor.push([b,a,centre]);
  }
  for(const [part,a,b] of bases)if(part===d)floor.push(a[0]>centre[0]?[b,a,centre]:[a,b,centre]);
  for(const p of floor)result.push({id:d.id,p,n:[0,-1,0],bottom:true,faceKey:d.id+'/floor'});
 }
 return result;
}
