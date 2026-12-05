// Pick a position along the existing slider axis. Preserve transverse offset,
// dimensions and bearing. The finished rails, not the dome height alone,
// determine whether the straight centreline clears 2.20 m.
import {buildFrame} from './model.js';
export function directDock(c,id){
 const n=c.nodes.find(p=>p.id===id),parent=c.nodes.find(p=>p.id===n?.parent);
 if(!parent||n.dir==='top')return null;
 const theta=(n.bearing??({left:180,back:90,front:-90}[n.dir]??0))*Math.PI/180;
 const width=p=>Math.hypot(p.w*Math.cos(theta),p.l*Math.sin(theta)),span=Math.min(width(n),width(parent));
 const steps=[.35,.49,.66,.82,.18];let first=null;
 for(const f of steps){
  const depth=Math.round(span*f*20)/20;
  const cfg={...c,nodes:c.nodes.map(p=>{if(p.id!==id)return p;const {parentFace,childFace,...node}=p;return {...node,depth}})};
  const j=buildFrame(cfg,{preview:true}).parts.find(p=>p.id===id)?.connection;
  if(!j||!['overlap','touch'].includes(j.kind))continue;
  const result={depth,clearance:j.passageClearance};if(!first)first=result;
  if(j.passageClearance?.ok||Math.min(n.h,parent.h)<2.2) return result
 }
 return first
}
