import {compoundLayout,alignCompound} from './strict-compound.js';
import {planGap} from './docking.js';
import {layout,preset} from './composition.js';
import {buildFrame} from './model.js';
import {mean,dist,cross,sub,mag} from './geometry.js';

// Explicit, undoable change of composition. Keep the outer spans and summit.
// The old individual dome centres are not constraints on the replacement.
function fitGroup(config,ps){
 const base=ps.filter(p=>p.dir!=='top'),tops=ps.filter(p=>p.dir==='top');
 const points=base.flatMap(p=>p.local.faces.flatMap(f=>f.p.map(([x,y,z])=>[p.x+x,p.y+y,p.z+z])));
 const span=(a,k)=>Math.max(...a.map(p=>p[k]))-Math.min(...a.map(p=>p[k]));
 const w=span(points,0),l=span(points,2),h=span(points,1);
 const peak=Math.max(h,...tops.map(p=>p.y+p.h));
 const levels=peak>h+.25?[h,Math.min(h,peak*.72),peak]:[peak];
 for(const height of new Set(levels))for(const grid of [undefined,'4/2','5/2','5/3','6/3','7/3','8/4']){
  const c={...preset('temple',peak>height?2:1,true),stock:config.stock,strictPanels:true,shedCrown:peak===height};
  Object.assign(c.nodes[0],{w,l,h:height,fitGrid:grid});
  const [root,upper]=layout(c);
  if(upper){
   const seat=root.local.faces[upper.link.parentFace].p;
   Object.assign(c.nodes[1],{fitSeat:true,w:span(seat,0),l:span(seat,2),depth:upper.y-mean(seat)[1],h:peak-mean(seat)[1]});
  }
  const m=buildFrame(c),v=m.rails.validation;
  if(!m.strictPanels.complete||v.invalid||v.clashes||v.noContact||v.unsupportedEnds||m.drainage.counts.basins)continue;
  if(upper&&m.seams!==5)continue;
  if(m.edges.some(e=>dist(e.a,e.b)>2.1)||m.faces.some(({p})=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0)>3.3))continue;
  return c
 }
 return null
}

// Only touching ground footprints may share a new roof. A roof lantern belongs
// to its supporting group, never to another building across an air gap.
export function roofGroups(ps){
 const groups=ps.map(p=>new Set([p]));
 const floor=p=>p.local.floor.map(([x,y,z])=>[x+p.x,y+p.y,z+p.z]);
 for(const [i,p] of ps.entries())for(const q of ps.slice(0,i)){
  if(p.dir==='top'?p.parent!==q.id:q.dir==='top'||planGap(floor(p),floor(q))>1e-6)continue;
  const a=groups.find(g=>g.has(q)),b=groups.find(g=>g.has(p));
  if(a!==b){for(const n of b)a.add(n);groups.splice(groups.indexOf(b),1)}
 }
 return groups.map(g=>ps.filter(p=>g.has(p)))
}
export function rebuild(config){
 const parts=layout(config);
 if(config.freePlacement&&config.strictPanels&&compoundLayout(parts))return fitCompound(config);
 const groups=roofGroups(parts);
 if(groups.length===1)return fitGroup(config,groups[0]);
 const result={...config,nodes:[],serial:0,type:'row'};
 let origin;
 for(const group of groups){
  const points=group.filter(p=>p.dir!=='top').flatMap(p=>p.local.faces.flatMap(f=>f.p.map(([x,y,z])=>[x+p.x,y,z+p.z])));
  const center=[0,2].map(k=>{const a=points.map(p=>p[k]);return (Math.min(...a)+Math.max(...a))/2});
  const fit=group.length===1?{nodes:group,shedCrown:config.shedCrown}:fitGroup(config,group);
  if(!fit)return null;
  const first=fit.nodes[0],id=++result.serial;
  const n={id,dir:id===1?'root':'right',parent:id===1?0:1,w:first.w,l:first.l,h:first.h,fitGrid:first.fitGrid,roofSlope:!!fit.shedCrown};
  // Preserve the orientation and translation of an untouched satellite.
  if(group.length===1){
   n.fixedYaw=Math.atan2(first.local.intrinsicAxes?.[0]?.[2]??0,first.local.intrinsicAxes?.[0]?.[0]??1);
   n.fixedMirror=!!first.mirror;center[0]=first.x;center[1]=first.z;
  }
  result.nodes.push(n);
  if(!origin)origin=center;
  else{
   n.fixedYaw??=0;n.fixedMirror??=false;
   const placed=layout(result).at(-1);
   n.depth=placed.x-(center[0]-origin[0]);n.offset=center[1]-origin[1]-placed.z;
  }
  if(fit.nodes[1])result.nodes.push({...fit.nodes[1],id:++result.serial,parent:id})
 }
 const ps=layout(result);
 if(roofGroups(ps).length!==groups.length)return null;
 const m=buildFrame(result),v=m.rails.validation;
 return m.strictPanels.complete&&!v.invalid&&!v.clashes&&!v.noContact&&!v.unsupportedEnds&&!m.drainage.counts.basins?result:null
}

// Explicit fit only. Retain the complete lower shell and the summit elevation.
export function seatTower(config){
 if(config.freePlacement&&config.strictPanels&&config.nodes.length===6&&compoundLayout(layout(config)))return fitCompound(config);
 if(config.nodes.length!==2||config.nodes[1].dir!=='top')return null;
 const c=structuredClone(config),[base,top]=layout(c),child=c.nodes[1];
 const seat=base.local.faces[top.link.parentFace].p;
 const span=k=>Math.max(...seat.map(p=>p[k]))-Math.min(...seat.map(p=>p[k]));
 const y=mean(seat)[1],height=top.y+top.h-y;
 if(seat.length!==5||height<=0)return null;
 Object.assign(child,{w:span(0),l:span(2),h:height,bearing:0,offset:0,depth:top.link.nominal[1]-y,fitSeat:true,extendMiddle:false});
 delete child.fitGrid;
 for(const compensate of new Set([!!c.stock?.compensate,true])){
  c.stock={width:95,depth:45,...c.stock,compensate};
  const m=buildFrame(c),v=m.rails.validation;
  if(!m.strictPanels.complete||m.seams!==5||v.invalid||v.clashes||v.noContact||v.unsupportedEnds||m.drainage?.counts.basins)continue;
  if(m.edges.some(e=>dist(e.a,e.b)>2.1)||m.faces.some(({p})=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0)>3.3))continue;
  return c
 }
 return null
}

// Fit once per change of the host. Moving the summit retains the shared ring.
export function autoTower(c,onValidated){
 if(c.system&&c.system!=='hexa')return c;
 if(c.freePlacement&&c.strictPanels&&([4,6].includes(c.nodes.length)||c.nodes[0]?.separateCrowns)&&compoundLayout(layout(c))){
  if(c.nodes.every(n=>!n.parent||(n.dir==='top'?n.fitSeat:n.compoundAligned)))return c;
  return fitCompound(c,onValidated)??c
 }
 const top=c.nodes[1];
 if(c.nodes.length!==2||top.dir!=='top'||top.parentFace!=null)return c;
 const key=JSON.stringify([c.nodes[0],c.shedCrown]);
 if(top.fitSeat&&top.hostKey===key)return c;
 const input=structuredClone(c),n=input.nodes[1];
 n.bearing=n.offset=0;
 const depths=[n.h,3,2.4,1.8].filter(h=>h<=n.h);
 for(const h of new Set(depths)){
  n.h=h;
  const fit=seatTower(input);
  if(fit){fit.nodes[1].hostKey=key;return fit}
 }
 return c
}

function fitCompound(config,onValidated){
 const c=structuredClone(config);
 c.stock={width:95,depth:45,compensate:false,...c.stock};
 alignCompound(c,layout(c));
 const top=c.nodes.find(n=>n.dir==='top');
 if(top){
  // The cap replaces the level crown. Its own upper face sheds rain.
  const peak=layout(c).find(p=>p.id===top.id);
  c.nodes[0].roofSlope=false;
  const parts=layout(c),tower=parts.find(p=>p.id===top.id);
  const seat=parts[0].local.faces[tower.link.parentFace].p,y=mean(seat)[1];
  const span=k=>Math.max(...seat.map(p=>p[k]))-Math.min(...seat.map(p=>p[k]));
  Object.assign(top,{fitSeat:true,w:span(0),l:span(2),depth:tower.link.nominal[1]-y,h:peak.y+peak.h-y,offset:0,bearing:0})
 }
 // Keep the chosen stock whenever the finished assembly fits. The old
 // automatic allowance is a fallback for shapes that still require it.
 for(const compensate of new Set([!!top || !!c.stock.compensate,true])){
  c.stock.compensate=compensate;
  const m=buildFrame(c),v=m.rails.validation;
  if(m.strictPanels.complete&&m.strictPanels.unified.length&&!v.invalid&&!v.clashes&&!v.noContact&&!v.unsupportedEnds&&!m.drainage.counts.problemFaces){
   onValidated?.(m);
   return c;
  }
 }
 return null
}
