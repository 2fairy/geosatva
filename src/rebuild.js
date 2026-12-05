import {layout,preset} from './composition.js';
import {buildFrame} from './model.js';
import {mean,dist,cross,sub,mag} from './geometry.js';

// Explicit, undoable change of composition. Keep the outer spans and summit.
// The old individual dome centres are not constraints on the replacement.
export function rebuild(config){
 const ps=layout(config),base=ps.filter(p=>p.dir!=='top'),tops=ps.filter(p=>p.dir==='top');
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
