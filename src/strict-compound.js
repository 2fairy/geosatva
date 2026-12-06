// A port is a vertical section of the 2/1 mesh. Each plane lies between
// successive vertex levels where every surviving polygon has 5 or 6 corners.
// The sections are disjoint, so a wing never needs a second corner patch.
import {gridSeed,panelSizes} from './modular-shell.js';
import {defaultBearing} from './docking.js';
import {cross,sub,unit,dist} from './geometry.js';
import {applyCrownSlope} from './crown-slope.js';
import {strictLocalFamily} from './strict-panels.js';
const eps=1e-7;
const ports={left:[0,-1,2.73],right:[0,1,2.73],back:[2,-1,2.84],front:[2,1,2.31]};
export function compoundLayout(parts){
 const [root,...rest]=parts,top=rest.find(p=>p.dir==='top'),sides=rest.filter(p=>p!==top);
 const court=!top&&sides.length===3;
 const row=root.separateCrowns&&!top&&[1,2].includes(sides.length)&&sides.every(p=>['left','right'].includes(p.dir));
 if(!court&&!row&&(!top||![2,4].includes(sides.length)||top.parent!==root.id||sides.some(p=>p.dir==='top')))return null;
 if(root.dir!=='root'||root.local.meshInfo?.template!==(root.residential?'4/2':'2/1')||parts.some(p=>p.link?.manual||p.offset||p.extendMiddle||p.fixedYaw!=null||p.fixedMirror!=null||(p.reflectFrom&&!(row&&p.dir==='left'&&sides.some(q=>q.id===p.reflectFrom&&q.dir==='right'&&q.w===p.w&&q.h===p.h&&q.l===p.l)))))return null;
 if(top&&(top.bearing||top.shiftX||top.shiftZ||(!top.fitSeat&&top.depth)))return null;
 const depth=sides[0].depth??0;
 if(depth<0||depth>3||sides.some(p=>Math.abs((p.depth??0)-depth)>eps||p.link?.bearing!==defaultBearing[p.dir]))return null;
 if([root,...sides].some(p=>{
  if(root.residential){
   if(p.w!==p.l||Math.abs(p.y)>eps||root.w!==7.8||root.h!==5.4)return true;
   if(court||p===root)return p.w!==root.w||p.h!==root.h;
   return p.w<5.5||p.w>root.w||p.h<4||p.h>root.h
  }
  const wing=!court&&p!==root;
  if(row&&wing&&p.w===6&&p.l===6&&p.h===3.2)return false;
  if(wing&&(row||sides.length===2))return p.w<3.5||p.w>5||p.l!==p.w||p.h<2||p.h>3||Math.abs(p.y)>eps;
  return p.w!==(wing?4.4:6)||p.l!==p.w||p.h!==(wing?2.6:3.2)||Math.abs(p.y)>eps
 }))return null;
 const [a,b,c]=sides;
 if(court){
  if(a.dir!=='right'||b.dir!=='back'||c.dir!=='right'||a.parent!==root.id||b.parent!==root.id||c.parent!==b.id)return null
 }else if(new Set(sides.map(p=>p.dir)).size!==sides.length||sides.some(p=>!ports[p.dir]||p.parent!==root.id))return null;
 // Native floor ports can be oblique. A fitted cross or courtyard has
 // orthogonal centre lines. Never replace an independent position edit.
 if(sides.some(p=>(p.shiftX||p.shiftZ||p.compoundAligned)&&!onAxis(parts,p)))return null;
 return {root,sides,court,top,depth}
}
function axisDelta(parts,p){
 const parent=parts.find(q=>q.id===p.parent),[k,s]=ports[p.dir];
 const distance=(p.w+parent.w)/2-(p.depth??0);
 return [parent.x+(k===0?s*distance:0)-p.x,parent.z+(k===2?s*distance:0)-p.z]
}
const onAxis=(parts,p)=>Math.hypot(...axisDelta(parts,p))<eps;
export function alignCompound(config,parts){
 for(const n of config.nodes){
  if(!n.parent||n.dir==='top')continue;
  const p=parts.find(q=>q.id===n.id),[dx,dz]=axisDelta(parts,p);
  n.compoundAligned=true;
  if(Math.abs(dx)>eps)n.shiftX=(n.shiftX??0)+dx;
  if(Math.abs(dz)>eps)n.shiftZ=(n.shiftZ??0)+dz
 }
}
function section(faces,[axis,sign,r]){
 const out=[];
 for(const f of faces){
  const p=[];
  for(const [i,a] of f.p.entries()){
   const b=f.p[(i+1)%f.p.length],u=sign*a[axis]-r,v=sign*b[axis]-r;
   if(u<=0)p.push(a);
   if(u*v<0)p.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)))
  }
  if(p.length>=3)out.push({...f,p})
 }
 return out
}
function mapFaces(fs,id,fn,flip=false){
 return fs.map((f,i)=>{
  const p=f.p.map(fn);if(flip)p.reverse();
  const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  return {id,p,n,kind:p.length===5?'pent':'hex',faceKey:id+'/compound/'+i}
 })
}
export function compoundFaces({root,sides,court,depth},upper){
 const seed=root.local.crownSlope?.actualPercent?root.local:applyCrownSlope(root.local,5);
 const radius=root.w/2;
 const cuts=sides.map(p=>{
  const [k,s,r]=ports[p.dir];
  return [k,s,root.residential?radius*(k===0?2.135:s<0?2.504:2.6)/3:r]
 });
 if(court){
  const half=root.w-depth/2;
  const quadrant=(mesh,x,z)=>{
   const cell=section(section(mesh.faces,[0,1,x]),[2,-1,z]);
   // Reflect the entire quadrant, including its runoff slope. The four
   // inner eaves discharge into the open courtyard.
   const sx=half/(radius+x),sz=half/(radius+z);
   return [root,...sides].flatMap((p,i)=>mapFaces(cell,p.id,([x,y,z])=>{
    const a=(x+radius)*sx-radius,b=(z-radius)*sz+radius;
    return [i%2?root.w-depth-a:a,y,i>=2?depth-root.w-b:b]
   },i===1||i===2))
  };
  const regular=quadrant(seed,cuts[0][2],cuts[1][2]);
  if(root.residential||panelSizes(regular).within)return regular;
  return quadrant(applyCrownSlope(gridSeed(6,6,root.h,'4/2'),5),2.706,2.947)
 }
 const host=cuts.reduce(section,upper?root.local.faces:seed.faces);
 const faces=mapFaces(upper?host.slice(1):host,root.id,p=>p);
 for(const [i,part] of sides.entries()){
  const [k,s,r]=cuts[i],source=section(seed.faces,cuts[i]);
  // A projective map fixes the section pointwise, including all heights.
  // Its denominator is linear, preserving planar cells. Choose its slope
  // from the highest transformed vertex and fix the far eave independently.
  const slope=Math.max(...source.flatMap(f=>f.p.map(q=>r-s*q[k]>eps?(q[1]/part.h-1)/(r-s*q[k]):0)));
  const reach=(root.w+part.w)/2-depth+part.w/2-r;
  faces.push(...mapFaces(source,part.id,p=>{
   const h=r-s*p[k],q=p.map(v=>v/(1+slope*h));
   q[k]=s*(r+reach*h*(1+slope*(r+radius))/((r+radius)*(1+slope*h)));
   return q
  },true))
 }
 return [...faces,...(upper??[]).filter(f=>!f.bottom)]
}
export function admissibleCompound(faces,edges){
 return faces.every(f=>strictLocalFamily(f))&&edges.every(e=>dist(e.a,e.b)>=.14&&dist(e.a,e.b)<=2.1&&
  (Math.max(e.a[1],e.b[1])<eps||e.signature.split(',').length===2))
}
