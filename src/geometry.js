// Face geometry, stock and tolerances use millimetres. Y is vertical.
export const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s);
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mag=a=>Math.hypot(...a),unit=a=>mul(a,1/mag(a)),dist=(a,b)=>mag(sub(a,b)), mean=p=>mul(p.reduce(add,[0,0,0]),1/p.length);
const rad=180/Math.PI, angle=(u,v)=>Math.acos(Math.max(-1,Math.min(1,dot(u,v))));
export const defaults={w:6,l:6,h:3.2,cut:6,breadth:95,thick:45};
const key=p=>p.map(x=>Math.round(x*1e7)).join(','),edgeKey=(a,b)=>[key(a),key(b)].sort().join('|');
function dual(){
 const vs=[[0,1,0],[0,-1,0]];
 for(let r=0;r<2;r++)for(let j=0;j<5;j++){
 const t=(j+r*.5)*Math.PI*2/5;vs.push([2/Math.sqrt(5)*Math.cos(t),(1-2*r)/Math.sqrt(5),2/Math.sqrt(5)*Math.sin(t)])}
 const mid=new Map(),midpoint=(a,b)=>{const k=[a,b].sort().join();if(!mid.has(k)){mid.set(k,vs.length);vs.push(unit(add(vs[a],vs[b])))}return mid.get(k)};
 const tri=[];for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
 if([dist(vs[i],vs[j]),dist(vs[j],vs[k]),dist(vs[k],vs[i])].some(d=>d>1.06))continue;
 const a=midpoint(i,j),b=midpoint(j,k),c=midpoint(k,i);tri.push([i,a,c],[a,j,b],[c,b,k],[a,b,c])}
 const cells=vs.map(()=>[]);
 for(const t of tri){const [a,b,c]=t.map(i=>vs[i]),n=cross(sub(b,a),sub(c,a)),p=mul(n,1/dot(n,a));for(const i of t)cells[i].push(p)}
 return cells.map((p,i)=>{const n=vs[i],u=unit(sub(p[0],n)),v=cross(n,u);
 const bearing=q=>Math.atan2(dot(sub(q,n),v),dot(sub(q,n),u));return p.sort((a,b)=>bearing(a)-bearing(b))});
}
export const shape=dual();
function clip(poly,y){
 let out=[];poly.forEach((p,i)=>{const q=poly[(i+1)%poly.length],a=p[1]>=y,b=q[1]>=y;if(a)out.push(p);
 if(a!==b){const v=add(p,mul(sub(q,p),(y-p[1])/(q[1]-p[1])));v[1]=y;out.push(v)}});
 return out.filter((p,i)=>dist(p,out[(i+1)%out.length])>1e-8);
}
export function frame(p,w,t){
 const N=p.length,n=unit(p.reduce((s,v,i)=>add(s,cross(sub(v,p[0]),sub(p[(i+1)%N],p[0]))),[0,0,0]));
 const dirs=p.map((v,i)=>unit(sub(p[(i+1)%N],v))),inward=dirs.map(u=>cross(n,u));
 const turns=p.map((_,i)=>angle(dirs[(i+N-1)%N],dirs[i])/2);
 const boards=p.map((v,i)=>{const j=(i+1)%N,u=dirs[i],side=inward[i],long=dist(v,p[j]);
 const da=w*Math.tan(turns[i]),db=w*Math.tan(turns[j]),short=long-da-db;
 const base=[v,p[j],add(add(p[j],mul(u,-db)),mul(side,w)),add(add(v,mul(u,da)),mul(side,w))];
 return {long,short,axis:(short+long)/2,a:turns[i]*rad,b:turns[j]*rad,u,side,verts:[...base,...base.map(v=>add(v,mul(n,t)))]}});
 const flat=Math.max(...p.map(v=>Math.abs(dot(sub(v,p[0]),n))));
 const gap=Math.max(...boards.map((b,i)=>Math.max(...[0,4].map(k=>dist(b.verts[2+k],boards[(i+1)%N].verts[3+k])))));
 // Each inner vertex must satisfy all inward offset half-planes, including nonadjacent sides.
 const valid=flat<0.01&&gap<0.01&&boards.every(b=>b.short>0.01&&inward.every((d,i)=>dot(sub(b.verts[3],p[i]),d)>=w-.01));
 return {boards,n,p,flat,gap,valid};
}
export function build(s,source=shape){
 const y=s.cut/100;
 const clipped=source.map(p=>clip(p,y));
 const all=clipped.flat(),ext=[0,1,2].map(i=>[Math.min(...all.map(p=>p[i])),Math.max(...all.map(p=>p[i]))]);
 const map=p=>p.map((x,i)=>(x-(i===1?y:(ext[i][1]+ext[i][0])/2))*1000*[s.w,s.h,s.l][i]/(ext[i][1]-ext[i][0]));
 const panels=[],boards=[],edges=new Map(),floorMap=new Map();
 clipped.forEach((poly,ix)=>{
 if(poly.length<3)return;const f=frame(poly.map(map),s.breadth,s.thick);
 f.id='М'+String(ix+1).padStart(2,'0');f.clipped=source[ix].some(p=>p[1]<y);f.origin=source[ix].length;f.center=mean(f.p);panels.push(f);
 f.boards.forEach((b,i)=>{const j=(i+1)%poly.length,k=edgeKey(poly[i],poly[j]);
 b.id=f.id+'·'+String(i+1).padStart(2,'0');b.index=i;b.face=f;b.ground=poly[i][1]===y&&poly[j][1]===y;
 b.center=mean(b.verts);if(f.valid)boards.push(b);
 if(!edges.has(k))edges.set(k,[]);edges.get(k).push(b);
 if(poly[i][1]===y)floorMap.set(key(poly[i]),f.p[i]);});
 });
 let loose=0,seam=0;for(const bs of edges.values()){
 if(bs.length===2){const [a,b]=bs;a.peer=b;b.peer=a;seam=Math.max(seam,dist(a.verts[0],b.verts[1]),dist(a.verts[1],b.verts[0]));}
 else if(bs.length!==1||!bs[0].ground)loose++;}
 const floor=[...floorMap.values()].sort((a,b)=>Math.atan2(a[2],a[0])-Math.atan2(b[2],b[0]));
 const area=Math.abs(floor.reduce((s,a,i)=>{const b=floor[(i+1)%floor.length];return s+a[0]*b[2]-b[0]*a[2]},0))/2e6;
 return {panels,boards,floor,area,edges:edges.size,loose,flat:Math.max(...panels.map(f=>f.flat)),gap:Math.max(seam,...panels.map(f=>f.gap)),invalid:panels.filter(f=>!f.valid).length};
}
export const season=(size,from,to,k)=>size*k*(to-from)/100;
// The area of the board's trapezoidal face is its midline length × breadth.
export const boardVolume=(boards,breadth,thickness)=>boards.reduce((v,b)=>v+b.axis,0)*breadth*thickness/1e9;
