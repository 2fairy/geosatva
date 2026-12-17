import * as T from './three-runtime.js';
import {clip,section} from './room-envelope.js';
import {cutBox,profiles} from './space-contours.js';

export function face(vertices,points,normal){
 if(points.length<3)return;
 const mag=normal.map(Math.abs),k=mag.indexOf(Math.max(...mag));
 const [x,y]=k===0?[2,1]:k===1?[0,2]:[0,1];
 const flat=points.map(p=>new T.Vector2(p[x],p[y]));
 const n=new T.Vector3(...normal);
 for(const indices of T.ShapeUtils.triangulateShape(flat,[])){
  const [a,b,c]=indices.map(i=>new T.Vector3(...points[i]));
  const cross=b.clone().sub(a).cross(c.clone().sub(a));
  if(cross.lengthSq()<1e-18)continue;
  if(cross.dot(n)<0)vertices.push(...a,...c,...b);
  else vertices.push(...a,...b,...c);
 }
}
// Caps are triangulated independently. Retain intermediate seam vertices
// even when a panel fan is collinear on the cutting plane. Otherwise a T
// junction survives at every discarded diagonal.
export function stitch(points,tolerance=1e-6){
 const nodes=new Map(),vertices=[];
 for(let i=0;i<points.length;i+=3){
  const key=points.slice(i,i+3).map(v=>Math.round(v*1e8)).join('/');
  if(!nodes.has(key)){
   const p=new T.Vector3().fromArray(points,i);p.index=nodes.size;nodes.set(key,p);
  }
  vertices.push(nodes.get(key));
 }
 const result=[],triangles=[],edges=new Map();
 const key=(a,b)=>Math.min(a.index,b.index)*nodes.size+Math.max(a.index,b.index);
 for(let i=0;i<vertices.length;i+=3){
  const tri=vertices.slice(i,i+3);
  // A fan diagonal can make a needle thinner than Float32 precision.
  // Drop only that needle, then split its long neighbour at the tip.
  const longest=Math.max(...tri.map((a,j)=>a.distanceTo(tri.at(j-1))));
  if(new T.Triangle(...tri).getArea()<=longest*tolerance*.5)continue;
  triangles.push(tri);
  tri.forEach((v,j)=>{
   const id=key(v,tri.at(j-1));edges.set(id,(edges.get(id)??0)+1);
  });
 }
 for(const tri of triangles){
  const ring=[];
  for(let j=0;j<3;j++){
   const a=tri.at(j-1),b=tri[j],dir=b.clone().sub(a),length=dir.lengthSq();
   ring.push(a);
   if(edges.get(key(a,b))!==1)continue;
   const inner=[];
   for(const p of nodes.values()){
    if(p===a||p===b)continue;
    const rel=p.clone().sub(a),u=rel.dot(dir)/length;
    if(u>1e-8&&u<1-1e-8&&rel.addScaledVector(dir,-u).lengthSq()<=tolerance*tolerance)inner.push({p,u});
   }
   for(const {p} of inner.sort((a,b)=>a.u-b.u))ring.push(p);
  }
  if(ring.length===3)result.push(...tri[0],...tri[1],...tri[2]);
  else{
   const center=tri[0].clone().add(tri[1]).add(tri[2]).multiplyScalar(1/3);
   for(let j=0;j<ring.length;j++)result.push(...center,...ring.at(j-1),...ring[j]);
  }
 }
 return result;
}
// A cut near the end of a shared edge can leave a node on one side
// of that edge only. Split the opposing triangle at that *same* node.
// Require both short edges to be unpaired and collinear before joining.
function joinCuts(points){
 const key=p=>p.join('/'),open=new Map();
 const edge=(a,b)=>key(a)+'|'+key(b);
 const tris=[];
 for(let i=0;i<points.length;i+=9){
  const tri=[i,i+3,i+6].map(j=>points.slice(j,j+3).map(Math.fround));
  // Match the mill's actual precision before pairing the final edges.
  if(new T.Triangle(...tri.map(v=>new T.Vector3(...v))).getArea()<5e-11)continue;
  tris.push(tri);
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3];
   if(!open.delete(edge(b,a)))open.set(edge(a,b),{tri,j,a,b});
  }
 }
 if(!open.size&&tris.length*9===points.length)return points;
 for(const {tri,j,a,b} of open.values()){
  const start=new T.Vector3(...a),dir=new T.Vector3(...b).sub(start);
  for(const {a:u,b:p} of open.values()){
   if(key(u)!==key(b)||!open.has(edge(p,a)))continue;
   const d=new T.Vector3(...p).sub(start),t=d.dot(dir)/dir.lengthSq();
   if(t<=0||t>=1||d.addScaledVector(dir,-t).lengthSq()>1e-10)continue;
   const c=tri[(j+2)%3];
   tri.splice(0,3,a,p,c);tris.push([p,b,c]);
   open.delete(edge(a,b));open.delete(edge(b,p));open.delete(edge(p,a));
   break;
  }
 }
 return tris.flat(2);
}
function geometry(points,cut=false){
 const g=new T.BufferGeometry();
 const faces=stitch(points,cut?1e-8:1e-6);
 g.setAttribute('position',new T.Float32BufferAttribute(cut?joinCuts(faces):faces,3));
 g.computeVertexNormals();
 return g;
}

// Close an axis-aligned design volume against actual lining triangles.
// At a belly the top and bottom can have different outlines. The return
// follows every intermediate crease as well, even across a fan diagonal.
export function fittedSolid(plan,box,lo,hi,trim){
 const [l,r,a,b]=box,points=[];
 const {shell,bands}=plan;
 for(const t of shell.triangles){
  if(t.r<l||t.l>r||t.b<a||t.a>b)continue;
  let p=clip(clip(t.p,1,lo,1),1,hi,-1);
  p=clip(clip(clip(clip(p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  for(let i=2;i<p.length;i++){
   const [u,v,w]=[p[0],p[i-1],p[i]].map(q=>new T.Vector3(...q));
   if(new T.Triangle(u,v,w).getArea()>1e-9)points.push(...u,...v,...w);
  }
 }
 for(const y of [lo,hi]){
  const ring=y===0?shell.floor:section(shell.triangles,1,y)
   .map(([x,,z])=>[x,z]).sort(([x,z],[u,v])=>Math.atan2(z,x)-Math.atan2(v,u));
  face(points,cutBox(ring,box).map(([x,z])=>[x,y,z]),[0,y===lo?-1:1,0]);
 }
 for(const x of [l,r]){
  const ring=cutBox(bands.profile.vertical(0,x),[a,b,lo,hi]);
  face(points,ring.map(([z,y])=>[x,y,z]),[x===l?-1:1,0,0]);
 }
 for(const z of [a,b]){
  const ring=cutBox(bands.profile.vertical(2,z),[l,r,lo,hi]);
  face(points,ring.map(([x,y])=>[x,y,z]),[0,0,z===a?-1:1]);
 }
 if(trim){
  const {x,z,planes}=trim;
  for(let i=0;i<points.length;i+=3){points[i]-=x;points[i+2]-=z}
  return geometry(cutStock(points,planes),true);
 }
 return geometry(points);
}

// Rotate the *lining*, about the dome origin, into the cabinet axes.
// A height slice remains star-shaped about 0, even under a sloping facet.
// This lets every shelf end on its own actual crease, without a false back.
export function rotatedStock(plan,yaw){
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 const rotate=([x,z])=>[x*cs-z*sn,x*sn+z*cs];
 const triangles=plan.shell.triangles.map(triangle=>{
  const p=triangle.p.map(([x,y,z])=>{const [a,b]=rotate([x,z]);return [a,y,b]});
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[2]);
  return {...triangle,p,l:Math.min(...xs),r:Math.max(...xs),a:Math.min(...zs),b:Math.max(...zs)};
 });
 const shell={triangles,floor:plan.shell.floor.map(rotate),ceiling:()=>plan.bands.profile.peak};
 return {shell,bands:{profile:profiles(shell)}};
}

export function profileForCabinet(plan){
 const {pose,length}=plan.best.wardrobe;
 const {yaw,back,side,t0,t1}=pose;
 const axis=rotatedStock(plan,yaw),u=side*(t0+t1)/2;
 const local=(left,right,lo,hi,front=0,rear)=>{
  const geometry=fittedSolid(axis,[u+left,u+right,rear===undefined?-50:rear-back,front-back],lo,hi);
  geometry.translate(-u,0,back);
  return geometry;
 };
 return {local,width:length};
}

// Split at the hood line before lowering the high part. The projected
// roof keeps every intersection with the lining, even on a fan diagonal.
export function pitchStock(g,ceiling){
 const pos=g.attributes.position,points=[];
 for(let i=0;i<pos.count;i+=3){
  const tri=[i,i+1,i+2].map(j=>{
   const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
   return [x,y,z,y-ceiling(x,z)];
  });
  for(const side of [-1,1]){
   if(side>0&&!tri.some(p=>p[3]>0))continue;
   const ring=clip(tri,3,0,side).map(([x,y,z])=>new T.Vector3(x,side>0?ceiling(x,z):y,z));
   for(let j=2;j<ring.length;j++){
    const t=new T.Triangle(ring[0],ring[j-1],ring[j]);
    if(t.getArea()>1e-10)points.push(...t.a,...t.b,...t.c);
   }
  }
 }
 // Projected roof facets may split a crease which is still one edge
 // on the return below it. Match both sides before emitting the blank.
 g.setAttribute('position',new T.Float32BufferAttribute(stitch(points),3));
 g.deleteAttribute('normal');g.computeVertexNormals();
}

// A sloping lid and a return along an opening need two-sided cuts.
// Preserve the original shell creases and cap each independent cut loop.
// Coordinates are local. A half-space is nx*x + ny*y + nz*z <= offset.
function sliceStock(points,[a,b,c,offset]){
 const out=[],links=new Map(),vertices=new Map();
 const key=p=>p.slice(0,3).map(n=>Math.round(n*1e7)).join('/');
 const edge=(u,v)=>{
  if(u===v)return;
  if(!links.has(u))links.set(u,new Set());
  const neighbours=links.get(u);
  if(neighbours.has(v))neighbours.delete(v);else neighbours.add(v);
 };
 for(let i=0;i<points.length;i+=9){
  const tri=[];
  for(let k=i;k<i+9;k+=3){
   const x=points[k],y=points[k+1],z=points[k+2],e=a*x+b*y+c*z-offset;
   tri.push([x,y,z,Math.abs(e)<1e-8?0:e]);
  }
  const clipped=clip(tri,3,0,-1);
  if(clipped.length<3)continue;
  for(let j=2;j<clipped.length;j++)for(const p of [clipped[0],clipped[j-1],clipped[j]])out.push(p[0],p[1],p[2]);
  for(const [j,p] of clipped.entries()){
   const q=clipped.at(j-1);
   if(p[3]||q[3])continue;
   const u=key(p),v=key(q);
   vertices.set(u,p.slice(0,3));vertices.set(v,q.slice(0,3));
   edge(u,v);edge(v,u);
  }
 }
 for(const [first,neighbours] of links)while(neighbours.size){
  let start=first;
  const ring=[];
  do{
   const next=links.get(start).values().next().value;
   if(next===undefined)break;
   ring.push(vertices.get(start));
   links.get(start).delete(next);links.get(next).delete(start);
   start=next;
  }while(start!==first);
  if(start===first)face(out,ring,[a,b,c]);
 }
 return out;
}

// Work in doubles up to the last cut. A plane crossing a fan diagonal
// next to a corner can leave two copies of that corner within the 10 µm
// OBJ weld cell. Merge on this blank only, before capping its seams.
function cutStock(points,planes){
 let p=points;
 for(const plane of planes)p=sliceStock(p,plane);
 const corners=[],out=[];
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2];
  const hit=corners.find(([a,b,c])=>(x-a)**2+(y-b)**2+(z-c)**2<.000021**2);
  if(hit)out.push(...hit);
  else{corners.push([x,y,z]);out.push(x,y,z)}
 }
 return out;
}

export function trimStock(g,planes){
 if(!planes.length)return g;
 const p=cutStock(g.attributes.position.array,planes);
 g.setAttribute('position',new T.Float32BufferAttribute(joinCuts(stitch(p,1e-8)),3));
 g.deleteAttribute('normal');g.deleteAttribute('uv');
 g.computeVertexNormals();g.boundingBox=g.boundingSphere=null;
 return g;
}
