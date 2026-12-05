// Polar dual of a subdivided icosahedral cap. Reflect the upper triangles
// across the ground before dualising so every rim hex is bisected exactly.
import {add,sub,mul,cross,dot,unit,dist,build,defaults} from './geometry.js';
const templates=new Map(),key=p=>p.map(x=>Math.round(x*1e9)).join('/');
const MAX_FREQUENCY=8;
export function referenceShell(density=1){
 if(![1,2,3].includes(density))throw RangeError('Число рядов вне диапазона');
 return frequencyShell(2*density,density)
}
function frequencyShell(freq,row){
 const keyOfTemplate=freq+'/'+row;
 if(templates.has(keyOfTemplate))return templates.get(keyOfTemplate);
 // A continuous row follows the same barycentric latitude through every mixed
 // triangle. Center it on the ground before projecting onto the sphere.
 const ground=(1-2*row/freq)/Math.sqrt(5);
 const V=[[0,1,0],[0,-1,0]],sites=new Map();
 for(let r=0;r<2;r++)for(let j=0;j<5;j++){const a=(j+r*.5)*2*Math.PI/5;V.push([2*Math.cos(a)/Math.sqrt(5),(1-2*r)/Math.sqrt(5),2*Math.sin(a)/Math.sqrt(5)])}
 function triangle(a,b,c){if(Math.min(a[1],b[1],c[1])< -1e-9)return;
 const normal=cross(sub(b,a),sub(c,a)),p=mul(normal,1/dot(normal,a));
 for(const v of [a,b,c]){const k=key(v);if(!sites.has(k))sites.set(k,{v,points:[]});const pts=sites.get(k).points;pts.push(p);
 if(Math.abs(v[1])<1e-9)pts.push([p[0],-p[1],p[2]])}}
 for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
 const [a,b,c]=[V[i],V[j],V[k]];if(Math.max(dist(a,b),dist(b,c),dist(c,a))>1.06)continue;
 const pt=(s,t)=>{
  const p=add(mul(a,freq-s-t),add(mul(b,s),mul(c,t)));
  p[1]-=freq*ground;
  return unit(p)
 };
 for(let s=0;s<freq;s++)for(let t=0;t<freq-s;t++){triangle(pt(s,t),pt(s+1,t),pt(s,t+1));if(s+t+1<freq)triangle(pt(s+1,t),pt(s+1,t+1),pt(s,t+1))}
 }
 const source=[...sites.values()].map(({v,points})=>{const u=unit(sub(points[0],v)),w=cross(v,u),angle=p=>Math.atan2(dot(sub(p,v),w),dot(sub(p,v),u));return points.sort((a,b)=>angle(a)-angle(b)).map(([x,y,z])=>[x*Math.cos(Math.PI/10)+z*Math.sin(Math.PI/10),y,z*Math.cos(Math.PI/10)-x*Math.sin(Math.PI/10)])});
 if(source.some(p=>![5,6].includes(p.length)||(p.some(v=>v[1]<0)&&p.length!==6)))throw Error('Недопустимый контур блока');
 templates.set(keyOfTemplate,source);return source
}
function shellFrom(source,w,l,h){
 const m=build({...defaults,cut:0,w,l,h},source);
 return {floor:m.floor.map(v=>mul(v,.001)),faces:m.panels.map(f=>({p:f.p.map(v=>mul(v,.001)),n:f.n,kind:f.clipped?'half':f.origin===5?'pent':'hex'}))}
}
export function modularShell(w,l,h,density){
 return shellFrom(referenceShell(density),w,l,h)
}

// Evaluate the actual edge lengths after the requested scaling. Equal weight
// per side and log-ratios penalize 20% smaller and 25% larger equally.
let candidates,target;
const median=sorted=>(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
function candidateShells(){
 if(candidates)return candidates;
 candidates=[];
 for(let freq=2;freq<=MAX_FREQUENCY;freq++){
  for(const row of new Set([Math.floor(freq/2),Math.ceil(freq/2)])){
   const shell=shellFrom(frequencyShell(freq,row),1,1,1);
   const vectors=shell.faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>sub(f.p[(i+1)%f.p.length],p)));
   candidates.push({shell,vectors,freq,template:freq+'/'+row})
  }
 }
 target=median(candidates[0].vectors.map(([x,y,z])=>Math.hypot(x*defaults.w,y*defaults.h,z*defaults.l)).sort((a,b)=>a-b));
 return candidates
}
export function adaptiveShell(w,l,h,preferredTemplate){
 const dimensions=[w,h,l];
 if(dimensions.some(d=>!Number.isFinite(d)||d<=0))throw RangeError('Габариты купола должны быть положительными');
 let best;
 for(const {shell,vectors,freq,template} of candidateShells()){
  if(preferredTemplate&&template!==preferredTemplate)continue;
  const lengths=[],count=vectors.length;
  let total=0;
  for(const [x,y,z] of vectors){
   const length=Math.hypot(x*w,y*h,z*l),error=Math.log(length/target);
   lengths.push(length);
   total+=error*error
  }
  const score=total/count;
  if(!best||score<best.score-1e-10)best={shell,freq,template,lengths,score}
 }
 if(!best)throw RangeError('Неизвестная сетка купола');
 const fit=p=>p.map((x,i)=>x*dimensions[i]);
 const faces=best.shell.faces.map(f=>({...f,p:f.p.map(fit),n:unit(f.n.map((x,i)=>x/dimensions[i]))}));
 const lengths=best.lengths.sort((a,b)=>a-b),min=lengths[0],max=lengths.at(-1);
 return {faces,floor:best.shell.floor.map(fit),meshInfo:{
  target,min,median:median(lengths),max,maxDeviation:Math.max(1-min/target,max/target-1),
  count:faces.length,atLimit:best.freq===MAX_FREQUENCY,template:best.template
 }}
}

// The workshop adds an individual mitred board to each side of the same planar modules.
export function workshopShell(s){
 const k=s.scale/100,w=s.widthM??6*k,h=s.heightM??3.2*k,l=(6+2.8*(s.count-1))*k;
 const stock={breadth:s.breadth*(s.linkStock?k:1),thick:s.thick*(s.linkStock?k:1)};
 const m=build({w,h,l,cut:0,...stock},referenceShell(1));return {...m,dim:{w,h,l},stock,reentrant:0}
}
