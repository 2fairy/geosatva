// Polar dual of a subdivided icosahedral cap. Reflect the upper triangles
// across the ground before dualising so every rim hex is bisected exactly.
import {add,sub,mul,cross,dot,mag,unit,dist,build,defaults} from './geometry.js';
const templates=new Map(),key=p=>p.map(x=>Math.round(x*1e9)).join('/');
const MAX_FREQUENCY=32;
export function referenceShell(density=1){
 if(![1,2,3].includes(density))throw RangeError('Число рядов вне диапазона');
 return frequencyShell(2*density,density)
}
export function sphericalGoldberg3(){
 return frequencyShell(3,1,true)
}
function frequencyShell(freq,row,whole=false){
 const keyOfTemplate=whole?'sphere/'+freq:freq+'/'+row;
 if(templates.has(keyOfTemplate))return templates.get(keyOfTemplate);
 // A continuous row follows the same barycentric latitude through every mixed
 // triangle. Center it on the ground before projecting onto the sphere.
 const ground=whole?0:(1-2*row/freq)/Math.sqrt(5);
 const V=[[0,1,0],[0,-1,0]],sites=new Map();
 for(let r=0;r<2;r++)for(let j=0;j<5;j++){const a=(j+r*.5)*2*Math.PI/5;V.push([2*Math.cos(a)/Math.sqrt(5),(1-2*r)/Math.sqrt(5),2*Math.sin(a)/Math.sqrt(5)])}
 function triangle(a,b,c){if(!whole&&Math.min(a[1],b[1],c[1])< -1e-9)return;
 const normal=cross(sub(b,a),sub(c,a)),p=mul(normal,1/dot(normal,a));
 for(const v of [a,b,c]){const k=key(v);if(!sites.has(k))sites.set(k,{v,points:[]});const pts=sites.get(k).points;pts.push(p);
 if(!whole&&Math.abs(v[1])<1e-9)pts.push([p[0],-p[1],p[2]])}}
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
 if(source.some(p=>![5,6].includes(p.length)||(!whole&&p.some(v=>v[1]<0)&&p.length!==6)))throw Error('Недопустимый контур блока');
 templates.set(keyOfTemplate,source);return source
}
function shellFrom(source,w,l,h){
 const m=build({...defaults,cut:0,w,l,h},source);
 return {floor:m.floor.map(v=>mul(v,.001)),faces:m.panels.map(f=>({p:f.p.map(v=>mul(v,.001)),n:f.n,kind:f.clipped?'half':f.origin===5?'pent':'hex'}))}
}
export function modularShell(w,l,h,density){
 return shellFrom(referenceShell(density),w,l,h)
}

// Diameter includes diagonals. Measure the entire original house, including
// the pentagons and ground halves. Each physical cell counts once.
function measures(faces){
 let maxArea=0,maxSpan=0,count=0,sum=0,squares=0;
 for(const {p,bottom} of faces){
  if(bottom)continue;
  let area=0,span=0;
  for(let i=1;i<p.length;i++){
   if(i>1)area+=mag(cross(sub(p[i-1],p[0]),sub(p[i],p[0])))/2;
   for(let j=0;j<i;j++)span=Math.max(span,dist(p[i],p[j]))
  }
  maxArea=Math.max(maxArea,area);maxSpan=Math.max(maxSpan,span);
  count++;sum+=area;squares+=area*area
 }
 return {maxArea,maxSpan,meanArea:count?sum/count:0,areaCV:sum?Math.sqrt(Math.max(0,count*squares/(sum*sum)-1)):0}
}
const reference=modularShell(defaults.w,defaults.l,defaults.h,1).faces;
export const cellLimits=Object.freeze(measures(reference));
export const areaControl=Object.freeze({min:.5,max:6,step:.01,initial:Math.round(cellLimits.maxArea*100)/100});
export function areaSetting(value){
 return Number.isFinite(value)&&value>=areaControl.min&&value<=areaControl.max?Math.round(value*100)/100:areaControl.initial
}
function areaLimit(value){
 const area=areaSetting(value);
 return area===areaControl.initial?cellLimits.maxArea:area
}
const scaleFor=value=>Math.sqrt(areaLimit(value)/cellLimits.maxArea);
export function panelSizes(faces,maxCellArea){
 const m=measures(faces);
 return {...m,within:m.maxArea<=areaLimit(maxCellArea)+1e-8&&m.maxSpan<=cellLimits.maxSpan*scaleFor(maxCellArea)+1e-8}
}
const median=a=>(a[(a.length-1)>>1]+a[a.length>>1])/2;
const sides=faces=>faces.filter(f=>f.kind==='hex').flatMap(f=>f.p.map((p,i)=>dist(p,f.p[(i+1)%f.p.length]))).sort((a,b)=>a-b);
const originalPitch=median(sides(reference)),unitShells=new Map();
export function* grids(start=2){
 for(let freq=start;freq<=MAX_FREQUENCY;freq++)
  for(const row of new Set([Math.floor(freq/2),Math.ceil(freq/2)]))yield freq+'/'+row
}
// Solvers may temporarily stretch a seed. They must check the finished fit.
export function gridSeed(w,l,h,template,maxCellArea){
 const target=originalPitch*scaleFor(maxCellArea);
 const [freq,row]=template.split('/').map(Number);
 if(!Number.isInteger(freq)||freq<2||freq>MAX_FREQUENCY||![Math.floor(freq/2),Math.ceil(freq/2)].includes(row))throw RangeError('Неизвестная сетка купола');
 if(!unitShells.has(template))unitShells.set(template,shellFrom(frequencyShell(freq,row),1,1,1));
 const shell=unitShells.get(template),dimensions=[w,h,l],fit=p=>p.map((x,i)=>x*dimensions[i]);
 const faces=shell.faces.map(f=>({...f,p:f.p.map(fit),n:unit(f.n.map((x,i)=>x/dimensions[i]))}));
 const lengths=sides(faces),min=lengths[0],max=lengths.at(-1);
 return {faces,floor:shell.floor.map(fit),meshInfo:{
  target,min,median:median(lengths),max,maxDeviation:Math.max(1-min/target,max/target-1),
  count:faces.length,atLimit:freq===MAX_FREQUENCY,template,panelSizes:panelSizes(faces,maxCellArea)
 }}
}
// The original non-strict barrel uses the hex side pitch to choose a
// cross-section before cutting its own strips. Preserve its archived layouts.
export function barrelSeed(span,h,preferredTemplate){
 return adaptiveShell(span,span,h,preferredTemplate)
}
// Legacy portal and merged-shell recipes use the original eight frequencies.
// The strict editor uses boundedShell and checks actual panel dimensions.
export function adaptiveShell(w,l,h,preferredTemplate,maxCellArea){
 if(maxCellArea!=null)return boundedShell(w,l,h,preferredTemplate,maxCellArea);
 if([w,h,l].some(d=>!Number.isFinite(d)||d<=0))throw RangeError('Габариты купола должны быть положительными');
 if(preferredTemplate)return gridSeed(w,l,h,preferredTemplate);
 let best,score=Infinity;
 for(const t of grids()){
  if(+t.split('/')[0]>8)break;
  const s=gridSeed(w,l,h,t),lengths=sides(s.faces);
  const cost=lengths.reduce((a,b)=>a+Math.log(b/originalPitch)**2,0)/lengths.length;
  if(cost<score-1e-10){best=s;score=cost;best.meshInfo.atLimit=t.startsWith('8/')}
 }
 return best
}
export function boundedShell(w,l,h,preferredTemplate,maxCellArea){
 if([w,h,l].some(d=>!Number.isFinite(d)||d<=0))throw RangeError('Габариты купола должны быть положительными');
 if(preferredTemplate){
  const preferred=gridSeed(w,l,h,preferredTemplate,maxCellArea);
  if(preferred.meshInfo.panelSizes.within)return preferred
 }
 // Compare adjacent admissible layouts. Penalise relative area dispersion
 // independently of the length error, so subdivision alone cannot win.
 let best,score=Infinity;
 for(const t of grids()){
  const s=gridSeed(w,l,h,t,maxCellArea),m=s.meshInfo.panelSizes;
  if(!m.within)continue;
  const lengths=sides(s.faces);
  const cost=lengths.reduce((a,b)=>a+Math.log(b/s.meshInfo.target)**2,0)/lengths.length+m.areaCV**2;
  if(cost<score-1e-10){best=s;score=cost;best.meshInfo.atLimit=t.startsWith('8/')}else break
 }
 if(!best)throw RangeError('Габариты превышают предел сетки купола');
 return best
}

// The workshop adds an individual mitred board to each side of the same planar modules.
export function workshopShell(s){
 const k=s.scale/100,w=s.widthM??6*k,h=s.heightM??3.2*k,l=(6+2.8*(s.count-1))*k;
 const stock={breadth:s.breadth*(s.linkStock?k:1),thick:s.thick*(s.linkStock?k:1)};
 const m=build({w,h,l,cut:0,...stock},referenceShell(1));return {...m,dim:{w,h,l},stock,reentrant:0}
}
