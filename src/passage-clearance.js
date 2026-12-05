// Metres, Y up. Test a straight centreline on a level floor. No assumed door
// width: a roof must have an actual neighbourhood on both sides of the route.
export const minPassageHeight=2.2;
const eps=1e-8,turn=2*Math.PI;
const blocked=()=>({ok:false,height:0});
const point=p=>p?.length===3&&p.every(Number.isFinite);
function trim(p,d){
 const out=[];
 for(const [i,a] of p.entries()){
  const b=p[(i+1)%p.length],u=d(a),v=d(b);
  if(u>=-eps)out.push(a);
  if(u>eps&&v< -eps||u< -eps&&v>eps)out.push(a.map((x,k)=>x+u/(u-v)*(b[k]-x)))
 }
 return out
}
function lineCut(p){
 const hits=[];for(const [i,a] of p.entries()){
  const b=p[(i+1)%p.length],u=a[1],v=b[1];
  if(Math.abs(u)<=eps)hits.push(a);
  if(u>eps&&v< -eps||u< -eps&&v>eps)hits.push(a.map((x,k)=>x+u/(u-v)*(b[k]-x)))
 }return hits
}
function signedArea(p){const a=p[0];return p.reduce((area,v,i)=>{
 const w=p[(i+1)%p.length];
 return area+(v[0]-a[0])*(w[1]-a[1])-(v[1]-a[1])*(w[0]-a[0])
},0)}
// At events two triangles may touch at a single point instead of sharing an
// opening. Combine all incident faces' tangent cones in the horizontal plane.
// Checking one direction per angular interval is exhaustive for polygon sides.
function roofAt(t,faces,atStart,atEnd){
 const wedges=[],angles=[0,Math.PI*.5,Math.PI,Math.PI*1.5];
 for(const f of faces){
  if(t<f.lo-eps||t>f.hi+eps)continue;
  const limits=[];let inside=true;
  for(const [i,a] of f.p.entries()){
   const b=f.p[(i+1)%f.p.length],x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z);
   if(l<eps)continue;
   const nx=-f.sign*z/l,nz=f.sign*x/l,d=nx*(t-a[0])-nz*a[1];
   if(d< -eps){inside=false;break}
   if(d<=eps){limits.push([nx,nz]);const angle=(Math.atan2(z,x)+turn)%turn;angles.push(angle,(angle+Math.PI)%turn)}
  }
  if(!inside)continue;
  if(!limits.length)return true;
  wedges.push(limits)
 }
 angles.sort((a,b)=>a-b);
 for(const [i,a] of angles.entries()){
  const b=i===angles.length-1?angles[0]+turn:angles[i+1];if(b-a<1e-10)continue;
  const x=Math.cos((a+b)/2),z=Math.sin((a+b)/2);
  if(atStart&&x<0||atEnd&&x>0)continue;
  if(!wedges.some(w=>w.every(([nx,nz])=>nx*x+nz*z>=-1e-10)))return false
 }
 return !!wedges.length
}
function covered(intervals,length){
 let end=0;
 for(const {lo,hi} of intervals.sort((a,b)=>a.lo-b.lo)){
  if(lo>end+eps)return false;
  end=Math.max(end,hi)
 }
 return end>=length-eps
}
// Distance between a known rail axis and the path in plan. A missing solid is
// an unknown obstruction only if its stock can reach the inspected path.
function maybeTouches(p,q,L,r){
 const closest=(v,a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],k=x*x+z*z;
  const t=k?Math.min(1,Math.max(0,((v[0]-a[0])*x+(v[1]-a[1])*z)/k)):0;
  return Math.hypot(v[0]-a[0]-t*x,v[1]-a[1]-t*z)
 };
 const ends=[[0,0],[L,0]],ds=[closest(p,...ends),closest(q,...ends),...ends.map(v=>closest(v,p,q))];
 if(p[1]*q[1]<=0&&p[1]!==q[1]){
  const t=p[0]-(q[0]-p[0])*p[1]/(q[1]-p[1]);if(t>=0&&t<=L)return true
 }
 return Math.min(...ds)<=r+eps
}
function walkBasis(walk){
 const a=walk?.from,b=walk?.to;
 if(!point(a)||!point(b)||Math.abs(a[1]-b[1])>eps)return null;
 const dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz);if(L<=eps)return null;
 const ux=dx/L,uz=dz/L;
 const project=p=>[(p[0]-a[0])*ux+(p[2]-a[2])*uz,(p[2]-a[2])*ux-(p[0]-a[0])*uz,p[1]-a[1]];
 return {a,L,project}
}
const isThreshold=(r,y,surfaces)=>point(r.a)&&point(r.b)&&Math.abs(r.a[1]-y)<eps&&Math.abs(r.b[1]-y)<eps&&
 surfaces.some(poly=>poly.some(v=>v[1]<=y+eps));
export function checkPassage(walk,faces,rails=[]){
 const basis=walkBasis(walk);if(!basis)return blocked();
 const {a,L,project}=basis;
 const roof=[],events=[0,L];
 let height=Infinity;
 function intersect(poly,source){
  if(!Array.isArray(poly)||poly.length<3)return;
  const p=poly.map(project);
  if(p.every(v=>v[0]< -eps)||p.every(v=>v[0]>L+eps)||p.every(v=>v[1]< -eps)||p.every(v=>v[1]>eps))return;
  const hits=lineCut(trim(trim(p,v=>v[0]),v=>L-v[0]));if(!hits.length)return;
  const heights=hits.map(v=>v[2]),low=Math.min(...heights),high=Math.max(...heights);
  if(high< -eps)return;
  // A true ground face has been removed by the caller or carries bottom.
  // A wall that crosses the walking line at ground blocks it.
  height=Math.min(height,Math.max(0,low));
  if(!source||high<=eps||source.n&&source.n[1]<=eps)return;
  const area=signedArea(p);if(Math.abs(area)<=eps*eps)return;
  const at=hits.map(v=>Math.max(0,Math.min(L,v[0]))),lo=Math.min(...at),hi=Math.max(...at);
  const f={p,lo,hi,sign:Math.sign(area),left:p.some(v=>v[1]< -eps),right:p.some(v=>v[1]>eps)};
  roof.push(f);events.push(lo,hi)
 }
 for(const f of faces??[])if(!f.bottom)intersect(f.p,f);
 if(!height||!Number.isFinite(height))return blocked();
 // Between consecutive footprint events every convex patch has constant
 // left/right incidence on the line. Check all closed stations separately.
 for(const side of ['left','right'])if(!covered(roof.filter(f=>f[side]&&f.hi-f.lo>eps),L))return blocked();
 let last=-Infinity;for(const t of events.sort((x,y)=>x-y)){
  if(t-last<=eps)continue;
  if(!roofAt(t,roof,t<eps,t>L-eps))return blocked();last=t
 }
 for(const r of rails){
  const solid=r.solid,surfaces=solid?.surfaces;
  if(solid?.valid===false||!surfaces?.length){
   if(!point(r.a)||!point(r.b)||maybeTouches(project(r.a),project(r.b),L,Math.hypot(r.depth??45,r.width??95)/1000))
    return {ok:false,height:null};
   continue
  }
  // Ground perimeter timber forms a threshold. A beam suspended just above
  // it, or a vertical post standing on it, still constrains the passage.
  if(isThreshold(r,a[1],surfaces))continue;
  for(const p of surfaces)intersect(p,null);
  if(!height)return blocked()
 }
 return {ok:height+eps>=minPassageHeight,height}
}

// Subtract a convex projected roof facet from one convex uncovered cell. At
// each half-plane peel off the outside portion; the remaining intersection
// belongs to the roof. An empty intersection leaves the original cell intact.
function subtractFootprint(cell,outline){
 let rest=cell;const outside=[];
 for(const [x,z,nx,nz] of outline){
  const side=v=>nx*(v[0]-x)+nz*(v[1]-z);
  const values=rest.map(side);
  if(values.every(d=>d>=-eps))continue;
  if(values.every(d=>d<=eps))return [cell];
  const cut=trim(rest,v=>-side(v));
  if(cut.length>=3&&Math.abs(signedArea(cut))>eps*eps)outside.push(cut);
  rest=trim(rest,side);
  if(rest.length<3||Math.abs(signedArea(rest))<=eps*eps)return [cell]
 }
 return outside
}
function nearStrip(p,q,L,half,radius){
 const inside=v=>v[0]>=0&&v[0]<=L&&Math.abs(v[1])<=half;
 if(inside(p)||inside(q))return true;
 for(const z of [-half,half])if(maybeTouches([p[0],p[1]-z],[q[0],q[1]-z],L,radius))return true;
 for(const x of [0,L])if(maybeTouches([p[1]+half,p[0]-x],[q[1]+half,q[0]-x],2*half,radius))return true;
 return false
}
export function checkWalkStrip(walk,faces,rails=[],width=.8){
 const basis=walkBasis(walk);
 if(!basis||!Number.isFinite(width)||width<=eps)return blocked();
 const {a,L,project}=basis,half=width/2;
 let height=Infinity,uncovered=[[[0,-half],[L,-half],[L,half],[0,half]]];
 const limits=[v=>v[0],v=>L-v[0],v=>v[1]+half,v=>half-v[1]];
 function intersect(poly,source){
  if(!Array.isArray(poly)||poly.length<3)return;
  let p=poly.map(project);
  if(limits.some(d=>p.every(v=>d(v)< -eps)))return;
  for(const d of limits)p=trim(p,d);
  if(!p.length)return;
  // A wall that only touches an outer side bounds the clear width. A wall
  // across either entry still blocks the route, even exactly on its end.
  if(p.every(v=>v[1]<=-half+eps)||p.every(v=>v[1]>=half-eps))return;
  const hs=p.map(v=>v[2]);if(Math.max(...hs)< -eps)return;
  // Height is affine on each clipped convex 3D polygon, hence its minimum
  // lies at a clipped vertex, including intersections inside original edges.
  height=Math.min(height,Math.max(0,Math.min(...hs)));
  if(!source||source.n&&source.n[1]<=eps||!uncovered.length||p.length<3)return;
  const area=signedArea(p);if(Math.abs(area)<=eps*eps)return;
  const sign=Math.sign(area),outline=[];
  for(const [i,v] of p.entries()){
   const q=p[(i+1)%p.length],dx=q[0]-v[0],dz=q[1]-v[1],length=Math.hypot(dx,dz);
   if(length>eps)outline.push([v[0],v[1],-sign*dz/length,sign*dx/length])
  }
  if(outline.length>=3)uncovered=uncovered.flatMap(cell=>subtractFootprint(cell,outline))
 }
 for(const f of faces??[])if(!f.bottom)intersect(f.p,f);
 // Roof projections are a finite union of closed polygons. Any uncovered
 // point of this nondegenerate rectangle leaves positive uncovered area.
 if(uncovered.length||!height||!Number.isFinite(height))return blocked();
 for(const r of rails){
  const surfaces=r.solid?.surfaces;
  if(r.solid?.valid===false||!surfaces?.length){
   if(!point(r.a)||!point(r.b)||nearStrip(project(r.a),project(r.b),L,half,Math.hypot(r.width??95,r.depth??45)/1000))
    return {ok:false,height:null};
   continue
  }
  if(isThreshold(r,a[1],surfaces))continue;
  for(const p of surfaces)intersect(p,null);
  if(!height)return blocked()
 }
 return {ok:height+eps>=minPassageHeight,height}
}
