import {add, cross, dot, mean, mul, sub, unit} from './geometry.js';
import {ovalVault} from './oval-vault.js';
import {hd6Limits} from './house-shell.js';
import {panelSizes} from './modular-shell.js';

function ring(count, radius, y, phase=0) {
  return Array.from({length:count}, (_,i)=>{
    const a=phase+2*Math.PI*i/count;
    return [radius*Math.cos(a),y,radius*Math.sin(a)];
  });
}

// Five triangular sectors meet at the pole. Below the shoulder the
// number of bays stays fixed and each course moves by half a bay.
function tria(rows,frontBay,width) {
  const panels=[],courses=[],frequency=Math.max(2,Math.round(rows*2/3));
  const count=5*frequency,pitch=2*Math.PI/count;
  let upper=[[0,1,0]];
  for(let j=1;j<=rows;j++){
    const angle=Math.PI*j/(2*rows),size=5*Math.min(j,frequency);
    const phase=Math.PI/2-pitch/2+(Math.max(j,frequency)-rows)*pitch/2;
    const lower=ring(size,Math.sin(angle),j===rows?0:Math.cos(angle),phase);
    courses.push(lower);
    if(j<=frequency){
      for(let sector=0;sector<5;sector++){
        const a=i=>upper[(sector*(j-1)+i)%upper.length];
        const b=i=>lower[(sector*j+i)%lower.length];
        for(let i=0;i<j;i++){
          panels.push([a(i),b(i),b(i+1)]);
          if(i+1<j)panels.push([a(i),b(i+1),a(i+1)]);
        }
      }
    }else for(let i=0;i<count;i++){
      const next=(i+1)%count;
      panels.push([upper[next],lower[i],lower[next]],[upper[i],lower[i],upper[next]]);
    }
    upper=lower;
  }
  if(frontBay>0&&frontBay<width*.42){
    const half=Math.asin(frontBay*Math.max(...upper.map(p=>p[0]))/width);
    for(const [i,sign] of [[0,1],[1,-1]]){
      upper[i][0]=sign*Math.sin(half);
      upper[i][2]=Math.cos(half);
    }
    // Keep the tips above the centres of the two adjacent chords.
    const tips=courses.at(-2);
    if(tips.length===count)for(const i of [0,2]){
      const a=upper[(i+count-1)%count],b=upper[i],r=Math.hypot(tips[i][0],tips[i][2]);
      const t=Math.atan2(a[2]+b[2],a[0]+b[0]);
      tips[i][0]=r*Math.cos(t);tips[i][2]=r*Math.sin(t);
    }
  }
  return {panels,floor:upper};
}

// The vertices of row j are sums of j consecutive equal radial vectors.
// Thus the diagonals of every diamond bisect one another exactly, even
// after stretching the entire surface to an elliptical footprint.
function zome(rows,reference) {
  // At the equator the penultimate radius equals the rim apothem.
  // This puts the last diamond tips on the base and the infills upright.
  const count=2*rows+(reference?0:2), step=Math.PI/count;
  const rings=Array.from({length:rows+1},(_,j)=>
    ring(count,Math.sin(j*step)/Math.sin(rows*step),1-j/rows,(j-rows)*step));
  const panels=[];
  for(let j=0;j<rows;j++){
    for(let i=0;i<count;i++){
      const prev=(i+count-1)%count;
      const panel=[rings[j][i],rings[j+1][i]];
      if(j+2<=rows)panel.push(rings[j+2][prev]);
      panel.push(rings[j+1][prev]);
      panels.push(panel);
    }
  }
  return {panels,floor:rings[rows]};
}

// Saved pre-catalogue projects use six radial seams. Their face keys
// and joint cuts must continue to refer to the original vertices.
function legacyTria(rows,frontBay,w){
  const panels=[];
  let upper=[[0,1,0]];
  for(let j=1;j<=rows;j++){
    const angle=Math.PI*j/(2*rows);
    const lower=ring(6*j,Math.sin(angle),j===rows?0:Math.cos(angle));
    for(let sector=0;sector<6;sector++){
      const a=i=>upper[(sector*(j-1)+i)%upper.length];
      const b=i=>lower[(sector*j+i)%lower.length];
      for(let i=0;i<j;i++){
        panels.push([a(i),b(i),b(i+1)]);
        if(i+1<j)panels.push([a(i),b(i+1),a(i+1)]);
      }
    }
    upper=lower;
  }
  if(frontBay>0&&frontBay<w*.42){
    const mid=upper.length/4,left=Math.floor(mid-.01),right=left+1;
    const half=Math.asin(frontBay/w),limit=Math.PI/2-half;
    for(let i=1;i<upper.length/2;i++){
      const a=i<=left?limit*i/left:Math.PI-limit*(upper.length/2-i)/(upper.length/2-right);
      upper[i][0]=Math.cos(a);
      upper[i][2]=Math.sin(a)/Math.cos(half);
    }
    if(!Number.isInteger(mid)){
      const rear=Math.cos(Math.PI/upper.length);
      for(const p of upper)if(p[2]<0)p[2]/=rear;
    }
  }
  return {panels,floor:upper};
}

function mesh(system,rows,{w,l,h,frontBay,triaProfile},reference) {
  const oval=system==='tria'&&triaProfile==='oval';
  const {panels,floor}=oval?ovalVault(rows):system==='tria'?(reference?tria:legacyTria)(rows,frontBay,w):zome(rows,reference);
  const fit=(axis,length)=>{
    const hi=Math.max(...floor.map(p=>p[axis]));
    const lo=reference?Math.min(...floor.map(p=>p[axis])):-hi;
    const scale=length/(hi-lo);
    return x=>(x-(hi+lo)/2)*scale;
  };
  const xFit=fit(0,w),zFit=fit(2,l);
  const scale=([x,y,z])=>[xFit(x),y*h,zFit(z)];
  const faces=panels.map(panel=>{
    const p=panel.map(scale);
    let n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
    if(dot(n,mean(p))<0){
      p.reverse();
      n=mul(n,-1);
    }
    return {p,n,kind:p.length===3?'triangle':'diamond'};
  });
  return {faces,floor:floor.map(scale)};
}

// Extrude the exact meridian of a round shell. The cap polygons remain in
// their supporting planes, so the resulting solid is still convex for union.
function middle(system,rows,part,reference){
 const radiusSpan=Math.min(part.w,part.l),axis=part.w>part.l?0:2;
 const added=Math.abs(part.w-part.l);
 const base=mesh(system,rows,{w:radiusSpan,l:radiusSpan,h:part.h},reference);
 const faces=[],sections=new Map();
 const shift=(p,d)=>p.map((x,k)=>k===axis?x+d:x);
 const half=(ring,sign)=>{
  const result=[];
  for(const [i,p] of ring.entries()){
   const q=ring[(i+1)%ring.length],u=p[axis]*sign,v=q[axis]*sign;
   if(u>=-1e-8)result.push(p);
   if(u*v<0&&Math.min(Math.abs(u),Math.abs(v))>1e-8)result.push(add(p,mul(sub(q,p),u/(u-v))));
  }
  return result;
 };
 const panel=(p,n,kind,trimmed=false)=>{
  if(system==='tria'&&p.length===4){
   faces.push({p:p.slice(0,3),n,kind:'triangle'},{p:[p[0],p[2],p[3]],n,kind:'triangle'});
  }else faces.push({p,n,kind,trimmed});
 };
 for(const f of base.faces)for(const sign of [-1,1]){
  const points=half(f.p,sign);
  if(points.length<3)continue;
  const section=points.filter(p=>Math.abs(p[axis])<1e-8);
  if(section.length===2)sections.set(section.map(p=>p.map(x=>Math.round(x*1e7)).join('/')).sort().join(','),section);
  const clipped=f.p.some(p=>sign*p[axis]<-1e-8);
  panel(points.map(p=>shift(p,sign*added/2)),f.n,clipped&&system==='zome'?'cut':f.kind,clipped);
 }
 const bays=Math.max(1,Math.ceil(added*rows/radiusSpan));
 if(bays>256)throw new RangeError('Panel limit cannot be met');
 for(const [a,b] of sections.values())for(let j=0;j<bays;j++){
  const lo=added*(j/bays-.5),hi=added*((j+1)/bays-.5);
  const p=[shift(a,lo),shift(b,lo),shift(b,hi),shift(a,hi)];
  let n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  if(dot(n,mean(p))<0){n=mul(n,-1);p.reverse()}
  panel(p,n,'diamond');
 }
 const floor=[-1,1].flatMap(sign=>half(base.floor,sign).map(p=>shift(p,sign*added/2)));
 floor.sort((a,b)=>Math.atan2(a[2],a[0])-Math.atan2(b[2],b[0]));
 return {faces,floor,extension:{added,bays}};
}

export function systemMesh(system,part,maxCellArea,refine=false,production=false){
  if(system!=='tria'&&system!=='zome')throw new RangeError('Unknown dome system');
  if(![part.w,part.l,part.h].every(v=>Number.isFinite(v)&&v>0))throw new RangeError('Invalid dome size');
  const maxRows=system==='tria'?20:32;
  for(let rows=system==='tria'?2:3;rows<=maxRows;rows++){
    const extend=part.systemMiddle&&Math.abs(part.w-part.l)>.001;
    const local=extend?middle(system,rows,part,production):mesh(system,rows,part,production);
    const sizes=panelSizes(local.faces,maxCellArea);
    if(!sizes.within||production&&sizes.maxArea>hd6Limits.maxArea)continue;
    if(refine&&rows<maxRows){refine=false;continue}
    local.meshInfo={template:system+'/'+rows+(extend?'/middle/'+local.extension.bays:''),count:local.faces.length,atLimit:rows===maxRows,panelSizes:sizes};
    local.system=system;
    local.topAnchor=[0,part.h,0];
    return local;
  }
  throw new RangeError('Panel limit cannot be met');
}
