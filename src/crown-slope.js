// Tip one horizontal pentagonal crown towards local +Z, leaving adjacent
// supporting planes, module incidence, the footprint and top elevation fixed.
// Grade is rise/run in percent. It is an exploratory geometry setting.
import {add,sub,mul,dist} from './geometry.js';

export function applyCrownSlope(shell,percent=5){
 if(!Number.isFinite(percent)||percent<0)throw new RangeError('Уклон должен быть конечным и неотрицательным');
 const info={requestedPercent:percent,actualPercent:0,status:percent?'unavailable':'off',faceIndex:null,changedFaces:[]};
 const unchanged=()=>({...shell,crownSlope:info});
 if(!percent||!shell.faces.length)return unchanged();
 const all=shell.faces.flatMap(f=>f.p),peak=Math.max(...all.map(p=>p[1]));
 const tol=1e-10*Math.max(1,...all.flatMap(v=>v.map(Math.abs)));
 const faceIndex=shell.faces.findIndex(f=>f.kind==='pent'&&f.p.length===5&&f.n[1]>1-1e-10&&f.p.every(p=>Math.abs(p[1]-peak)<=tol));
 if(faceIndex<0)return unchanged();
 info.faceIndex=faceIndex;
 const crown=shell.faces[faceIndex],zHigh=Math.min(...crown.p.map(p=>p[2]));
 const indexOf=p=>crown.p.findIndex(v=>dist(v,p)<=tol);
 const locations=shell.faces.map(f=>f.p.map(indexOf));
 const rays=crown.p.map((p,j)=>{
  // The two incident side panels share one descending edge from this
  // vertex. Its true endpoints give us the intersection of their planes.
  const ends=[];
  for(const [i,f] of shell.faces.entries()){
   if(i===faceIndex)continue;
   const k=locations[i].indexOf(j);
   if(k<0)continue;
   const other=[(k+1)%f.p.length,(k+f.p.length-1)%f.p.length].filter(h=>locations[i][h]<0);
   if(other.length!==1)return null;
   ends.push(f.p[other[0]]);
  }
  return ends.length===2&&dist(...ends)<=tol&&ends[0][1]<p[1]-tol ? sub(ends[0],p):null
 });
 if(rays.some(r=>!r))return unchanged();
 let grade=percent/100;
 // Keep at least a quarter of every existing descending edge. This limits
 // panel distortion; it does not prescribe a safe timber length.
 function limit(p){
  if(p[2]>zHigh+tol)grade=Math.min(grade,(peak-p[1])/(p[2]-zHigh));
 }
 rays.forEach((v,i)=>limit(add(crown.p[i],mul(v,.75))));
 // The new plane must still support the other cells of this convex shell.
 for(const [i,f] of shell.faces.entries())for(const [j,p] of f.p.entries())if(locations[i][j]<0)limit(p);
 if(!(grade>0))return unchanged();
 const newRim=crown.p.map((p,i)=>{
  const v=rays[i];
  const drop=grade*(p[2]-zHigh);
  if(drop<=tol)return p;
  const t=-drop/(v[1]+grade*v[2]);
  return t>=0&&t<=.75+1e-9?add(p,mul(v,t)):null
 });
 if(newRim.some(p=>!p))return unchanged();
 const norm=Math.hypot(1,grade),n=[0,1/norm,grade/norm];
 const faces=shell.faces.map((f,i)=>{
  if(!locations[i].some((j,k)=>j>=0&&dist(f.p[k],newRim[j])>tol))return f;
  info.changedFaces.push(i);
  return {...f,p:f.p.map((p,k)=>newRim[locations[i][k]]??p),n:i===faceIndex?n:f.n,crownAdjusted:true};
 });
 if(!info.changedFaces.includes(faceIndex))return unchanged();
 info.actualPercent=grade*100;
 info.status=info.actualPercent<percent-1e-9?'limited':'applied';
 let meshInfo=shell.meshInfo;
 if(meshInfo){
  const lengths=faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
  if(lengths.length){const min=lengths[0],max=lengths.at(-1),median=(lengths[(lengths.length-1)>>1]+lengths[lengths.length>>1])/2;
   meshInfo={...meshInfo,min,max,median,maxDeviation:Math.max(1-min/meshInfo.target,max/meshInfo.target-1)}}
 }
 return {...shell,faces,meshInfo,crownSlope:info}
}
