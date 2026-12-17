import * as T from './three-runtime.js';
import {add,sub,dot,cross,unit} from './geometry.js';

const labels=['левая стойка','правая стойка',null,'перемычка','правый скос','левый скос'];
const normals=[[1,0,0],[-1,0,0],null,[0,-1,0],[-1,-1,0],[1,-1,0]];
const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function hull(points){
 const sorted=points.slice().sort((a,b)=>Math.round(a[0]*1e9)-Math.round(b[0]*1e9)||a[1]-b[1]);
 const chain=list=>{
  const out=[];
  for(const p of list){
   while(out.length>1&&turn(out.at(-2),out.at(-1),p)<=1e-12)out.pop();
   out.push(p);
  }
  return out.slice(0,-1);
 };
 return [...chain(sorted),...chain(sorted.reverse())];
}
const area=p=>p.slice(2).reduce((a,c,i)=>a+turn(p[0],p[i+1],c)/2,0);

// Partition the collar by signed distance to the edges of the clear opening.
// Equal distances give the mitres, including the two optional bevels.
export function portalStrips(inner,split){
 const sides=inner.planes.slice(0,-2).map((f,i)=>({i,d:p=>f(p)/(i>=4?Math.SQRT2:1)})).filter(s=>s.i!==2);
 const strips=[];
 function collect(poly){
  for(const {i,d} of sides){
   let part=split(poly,p=>-d(p))[0];
   for(const other of sides)if(other.i!==i&&part.length)part=split(part,p=>other.d(p)-d(p))[0];
   if(part.length<3)continue;
   let ring=hull(part);
   if(area(ring)<1e-10)continue;
   const n=unit(cross(sub(ring[1],ring[0]),sub(ring[2],ring[0])));
   // Rejoin a planar face split by the renderer's fan. Never bridge a
   // change in pitch, an empty interval or a concave notch.
   for(let j=0;j<strips.length;){
    const q=strips[j];
    if(q.i!==i||q.ring.some(p=>Math.abs(dot(n,sub(p,ring[0])))>1e-7)){j++;continue}
    const joined=hull([...ring,...q.ring]);
    if(Math.abs(area(joined)-area(ring)-area(q.ring))>1e-10){j++;continue}
    ring=joined;strips.splice(j,1);j=0;
   }
   strips.push({i,ring,n});
  }
 }
 function build(depth,material){
  const group=new T.Group();group.name='Обвязка проёма';
  const counts=new Map();
  strips.sort((a,b)=>a.i-b.i||a.ring[0][1]-b.ring[0][1]||a.ring[0][0]-b.ring[0][0]);
  // At a mitre a neighbouring facet may clip just a few millimetres
  // off the tip. Retain the bevel on its stock, not as a separate wedge.
  const key=p=>p.map(x=>Math.round(x*1e7)).join(',');
  const edge=(a,b)=>[key(a),key(b)].sort().join('/');
  const parts=strips.map(s=>({...s,rings:[s.ring]}));
  const edges=part=>part.rings.flatMap(r=>r.map((p,j)=>edge(p,r[(j+1)%r.length])));
  for(const part of [...parts].sort((a,b)=>area(a.ring)-area(b.ring))){
   const {i,ring,n}=part;
   const across=unit(cross(n,cross(n,normals[i])));
   const x=ring.map(p=>dot(p,across));
   if(area(ring)>=depth*depth/2&&Math.max(...x)-Math.min(...x)>=depth/4)continue;
   const boundary=new Set(edges(part));
   const receiver=parts.filter(q=>q.i===i&&area(q.ring)>area(ring)&&edges(q).some(k=>boundary.has(k)))
    .sort((a,b)=>dot(b.n,n)-dot(a.n,n))[0];
   if(receiver){receiver.rings.push(...part.rings);parts.splice(parts.indexOf(part),1)}
  }
  for(const part of parts){
   const {i,rings,n}=part,u=unit(cross(n,normals[i])),side=unit(cross(n,u));
   const outline=edges(part),faces=[],pieces=[];
   for(const ring of rings){
    const back=ring.map(p=>add(p,[0,0,-depth]));
    const piece=[ring,back.toReversed()];
    faces.push(...piece);
    for(const [j,p] of ring.entries()){
     const k=(j+1)%ring.length,wall=[p,back[j],back[k],ring[k]];
     piece.push(wall);
     const id=edge(p,ring[k]);
     if(outline.indexOf(id)===outline.lastIndexOf(id))faces.push(wall);
    }
    pieces.push(piece);
   }
   const pos=[],uv=[];
   for(const face of faces)for(let k=2;k<face.length;k++)for(const p of [face[0],face[k-1],face[k]]){
    pos.push(...p);uv.push(dot(p,u),dot(p,side)*4);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
   const mesh=new T.Mesh(g,material);
   counts.set(i,(counts.get(i)??0)+1);
   mesh.name='Обвязка · '+labels[i]+' '+counts.get(i);
   mesh.userData.strip={axes:[u,side,n],faces,pieces,side:i};
   mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  return group;
 }
 return {collect,build};
}
