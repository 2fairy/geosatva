// Sweep a square the size of the selected passage over the free floor.
// A summed area table tests the whole square, not just its centre. Flood
// from the actual entry, then count the union covered by reachable poses.
// This is an approximate secondary metric. Nominal routes are also tested
// directly against the shell triangles and obstacles in space-plan.js.
export function circulation(plan,c){
 return floorSweep(plan)(c);
}

// Use the original grid coordinates in comparisons. Dividing a boundary
// by .05 and rounding can move a centre exactly on an edge to the wrong
// side. Row and column zero are sentinels for the prefix sums.
function firstAt(axis,edge){
 let l=1,r=axis.length;
 while(l<r){
  const i=(l+r)>>>1;
  if(axis[i]<edge)l=i+1;else r=i;
 }
 return l;
}

// A study tries many alternatives in one shell. Only its entry, contour
// and passage width define the grid. Keep this scratch space local to the
// study and do not retain furniture or results between alternatives.
export function floorSweep(plan){
 const step=.05,n=Math.round(plan.width/step),r=n/2;
 const [x0,z0]=plan.entry;
 const ring=plan.bands.standing;
 const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
 const startX=Math.ceil((x0-Math.min(...xs))/step)+1;
 const startZ=Math.ceil((z0-Math.min(...zs))/step)+1;
 const w=startX+Math.ceil((Math.max(...xs)-x0)/step)+n+3;
 const h=startZ+Math.ceil((Math.max(...zs)-z0)/step)+n+3;
 const x=i=>x0+(i-startX-r+.5)*step,z=j=>z0+(j-startZ-r+.5)*step;
 const count=w*h,floor=new Uint8Array(count).fill(2);
 const X=Float64Array.from({length:w},(_,i)=>x(i)),Z=Float64Array.from({length:h},(_,j)=>z(j));
 for(let j=1;j<h;j++){
  const y=Z[j],hits=[];
  for(let k=0,last=ring.length-1;k<ring.length;last=k++){
   const p=ring[k],q=ring[last];
   if((p[1]>y)!==(q[1]>y))hits.push(p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]));
  }
  hits.sort((a,b)=>a-b);
  for(let k=1;k<hits.length;k+=2)floor.fill(0,j*w+firstAt(X,hits[k-1]),j*w+firstAt(X,hits[k]));
 }
 const grid={w,h,n,x,z,X,Z,step,startX,startZ,count,floor,
  solid:new Uint8Array(count),sum:new Int32Array(count),visited:new Uint8Array(count),
  queue:new Int32Array(count),cover:new Int32Array(count)};
 return c=>scan(grid,c);
}

function scan(grid,c){
 const {w,h,n,x,z,X,Z,step,startX,startZ,count,floor,solid,sum,visited,queue,cover}=grid;
 solid.set(floor);visited.fill(0);cover.fill(0);
 // Occupied intervals are half-open in both axes. Paint each interval
 // once, including thin strips of furniture fitted against a faceted wall.
 for(const b of c.occupied){
  const l=firstAt(X,b[0]),r=firstAt(X,b[1]),end=firstAt(Z,b[3]);
  for(let j=firstAt(Z,b[2]);j<end;j++)solid.fill(1,j*w+l,j*w+r);
 }
 // Rotated modules keep their true span on every row they cross.
 for(const polygon of c.shapes??[]){
  let low=Infinity,high=-Infinity;
  for(const p of polygon){low=Math.min(low,p[1]);high=Math.max(high,p[1])}
  const end=firstAt(Z,high);
  for(let j=firstAt(Z,low);j<end;j++){
   const y=Z[j];
   let l=Infinity,r=-Infinity;
   for(let k=0,last=polygon.length-1;k<polygon.length;last=k++){
    const p=polygon[k],q=polygon[last];
    if((p[1]>y)===(q[1]>y))continue;
    const edge=p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]);
    l=Math.min(l,edge);r=Math.max(r,edge);
   }
   if(l<r)solid.fill(1,j*w+firstAt(X,l),j*w+firstAt(X,r));
  }
 }
 for(let j=1;j<h;j++){
  let row=0;
  for(let i=1;i<w;i++){
   const k=i+j*w;
   if(solid[k])row++;
   sum[k]=sum[k-w]+row;
  }
 }
 let size=0;
 const push=k=>{
  if(visited[k])return;
  visited[k]=1;
  const a=k-1-w,b=a+n,c=a+w*n,d=c+n;
  if(sum[d]-sum[c]-sum[b]+sum[a]!==0)return;
  queue[size++]=k;cover[k]++;cover[k+n]--;cover[k+w*n]--;cover[k+w*n+n]++;
 };
 push(startZ*w+startX);
 for(let i=0;i<size;i++){
  const k=queue[i];
  push(k-1);push(k+1);push(k-w);push(k+w);
 }
 let clear=0,pockets=0;
 const strips=[];
 for(let j=1;j<h;j++){
  let row=0,run=null;
  for(let i=1;i<w;i++){
   const k=i+j*w;
   row+=cover[k];cover[k]=cover[k-w]+row;
   const trapped=solid[k]===0&&cover[k]===0;
   if(!solid[k]){if(trapped)pockets++;else clear++}
   if(trapped&&run===null)run=i;
   if(!trapped&&run!==null){
    strips.push([x(run)-step/2,z(j)-step/2,(i-run)*step]);run=null;
   }
  }
 }
 // The sweep alone treats a corner within arm's reach and a sealed room
 // identically. Flood uncovered cells *without* a clearance requirement
 // and check which ones share an edge with a reachable pose. Also reject
 // full-size standing islands accessible only through a narrow slot.
 const voids=[];
 let enclosed=0,stranded=0;
 const delta=[-1,1,-w,w];
 const unseen=k=>!solid[k]&&!cover[k];
 for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
  const first=j*w+i;
  if(!unseen(first))continue;
  size=1;queue[0]=first;cover[first]=-1;
  let touches=false,poses=0,square=false;
  for(let m=0;m<size;m++){
   const k=queue[m];
   if(cover[k+1]<=0&&cover[k+w]<=0&&cover[k+w+1]<=0&&
      !solid[k+1]&&!solid[k+w]&&!solid[k+w+1])square=true;
   if(k%w+n<=w&&k+w*n<count){
    const a=k-1-w,b=a+n,d=a+w*n;
    if(sum[d+n]-sum[d]-sum[b]+sum[a]===0)poses++;
   }
   for(const shift of delta){
    const q=k+shift;
    if(solid[q])continue;
    if(cover[q]>0)touches=true;
    if(!cover[q]){cover[q]=-1;queue[size++]=q}
   }
  }
  if(touches&&!poses)continue;
  const area=size*step**2;
  const center=queue[Math.floor(size/2)];
  const kind=touches?'slot':'sealed';
  if(touches)stranded+=area;else enclosed+=area;
  voids.push({kind,area,center:[x(center%w),z(Math.floor(center/w))],square,poses});
 }
 // A single exposed grid edge is sensitive to rounding of oblique panels.
 // Keep it in the area report but don't reject a design on that alone.
 const unusable=voids.some(v=>v.square||v.poses);
 return {reachable:clear*step**2,pockets:pockets*step**2,strips,step,enclosed,stranded,voids,unusable};
}
