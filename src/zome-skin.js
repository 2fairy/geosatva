import {add,sub,mul,cross,unit,dist} from './geometry.js';
import {hd6Limits} from './house-shell.js';

// Visual reconstruction in metres. The structural plane and the weather
// surface are separate. A glazing unit uses the same sloped seat as a sheet.
export function zomeSkin(model,excluded=new Set()){
 const panels=new Map(),flashing=[];
 if(model.system!=='zome'||!model.lappedSkin)return {panels,flashing};
 const apex=new Map();
 for(const f of model.faces){
  if(f.kind!=='diamond'||f.trimmed||f.p.length!==4||excluded.has(f.faceKey))continue;
  const {p,n}=f;
  const high=p.reduce((a,b)=>a[1]>b[1]?a:b),low=p.reduce((a,b)=>a[1]<b[1]?a:b);
  const height=high[1]-low[1],length=dist(high,low);
  if(height<.01||p.filter(q=>q[1]===high[1]).length!==1)continue;
  // Extend along the fall line, with a deeper stand-off at the drip edge.
  // Affine displacement keeps the entire glass pane planar.
  const rise=Math.min(.072,length*.065);
  const lap=Math.max(0,Math.min(.028,Math.sqrt(hd6Limits.maxSpan**2-rise**2)-length));
  const move=add(mul(n,rise),mul(unit(sub(low,high)),lap));
  const skin=p.map(q=>add(add(q,mul(n,.003)),mul(move,(high[1]-q[1])/height)));
  const normal=unit(cross(sub(skin[1],skin[0]),sub(skin[2],skin[0])));
  panels.set(f.faceKey,{...f,p:skin,n:normal,lapped:true});
  // Return each overhanging edge to the original shared shell vertices.
  // The lap varies along the edge, so the four corners need not be planar.
  for(let i=0;i<p.length;i++){
   const j=(i+1)%p.length;
   flashing.push([p[i],p[j],skin[j]],[p[i],skin[j],skin[i]]);
  }
  if(!apex.has(f.id)||apex.get(f.id).point[1]<high[1])apex.set(f.id,{point:high,edges:[]});
  const crown=apex.get(f.id);
  if(dist(high,crown.point)<1e-6)crown.edges.push(skin[(p.indexOf(high)+1)%4]);
 }
 for(const {point,edges} of apex.values()){
  if(edges.length<5)continue;
  const azimuth=q=>Math.atan2(q[2]-point[2],q[0]-point[0]);
  edges.sort((a,b)=>azimuth(a)-azimuth(b));
  const radius=Math.min(.19,Math.min(...edges.map(q=>dist(q,point)))*.32);
  const tip=add(point,[0,radius*.48,0]);
  const rim=edges.map(q=>{
   const d=sub(q,point),r=Math.hypot(d[0],d[2]);
   const t=radius/r;
   return add(point,[d[0]*t,d[1]*t+.037,d[2]*t]);
  });
  for(const [i,a] of rim.entries()){
   const b=rim[(i+1)%rim.length],down=[0,-.035,0];
   flashing.push([tip,a,b],[a,b,add(b,down),add(a,down)]);
   // A rounded cover runs from under the cap along each radial seam.
   const end=edges[i],start=add(a,down),axis=unit(sub(end,start));
   const side=unit(cross(axis,[0,1,0])),up=cross(side,axis);
   const arc=Array.from({length:9},(_,j)=>{
    const t=j*Math.PI/8;
    return add(mul(side,.026*Math.cos(t)),mul(up,.026*Math.sin(t)));
   });
   for(let j=1;j<arc.length;j++)flashing.push([add(start,arc[j-1]),add(start,arc[j]),add(end,arc[j]),add(end,arc[j-1])]);
   flashing.push(arc.map(v=>add(end,v)));
  }
 }
 return {panels,flashing};
}
