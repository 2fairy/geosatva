// Fabrication panels are the actual external loops after union and clipping.
// A hole is preferable to a sliver that cannot be made from an allowed module.
import {classifyPanels} from './strict-panels.js';
import {planStrictRoof} from './strict-roof.js';
import {planStrictShell} from './strict-shell.js';
import {sourceBody,measureBodies} from './free-exterior.js';
import {cross,sub,mag,dist,dot} from './geometry.js';
const area=p=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
function assess(m){
 const families=classifyPanels(m),bad=new Set([...families].filter(([,v])=>!v.allowed).map(([k])=>k));
 const missingArea=m.faces.reduce((s,f)=>s+(bad.has(f.faceKey)?area(f.p):0),0);
 return {families,bad,missingArea}
}
function components(m){
 const sets=m.parts.map(d=>new Set([d.id]));
 const join=(a,b)=>{const s=sets.find(s=>s.has(a)),t=sets.find(s=>s.has(b));if(s&&t&&s!==t){for(const id of t)s.add(id);sets.splice(sets.indexOf(t),1)}};
 for(const j of m.joints)if(j.kind!=='open')join(j.a,j.b);
 for(const e of m.edges)for(const id of e.owners)join(id,e.owners[0]);
 return sets
}
function finish(m,study,contours,unified){
 const removed=study.bad.size,owners=new Set(m.faces.filter(f=>study.bad.has(f.faceKey)).flatMap(f=>f.owners??[f.id]));
 // If source information is incomplete, err on the side of withholding
 // passage certification throughout that connected shell.
 const groups=components(m);
 for(const d of m.parts)d.template={hex:0,pent:0,half:0,cut:0,transition:0};
 const seen=new Set(),faces=[];
 for(const f of m.faces){
  const k=f.faceKey,cell=study.families.get(k);
  if(!cell?.allowed||seen.has(k))continue;
  seen.add(k);m.parts.find(d=>d.id===f.id).template[cell.family]++;
  faces.push({...f,kind:cell.family,p:cell.outline});
 }
 m.faces=faces;m.edges=contours(faces);
 const openEdges=m.edges.filter(e=>Math.max(Math.abs(e.a[1]),Math.abs(e.b[1]))>1e-6&&e.signature.split(',').length!==2);
 for(const e of openEdges)for(const id of e.owners)owners.add(id);
 const incomplete=!!(removed||openEdges.length);
 const affected=new Set(groups.filter(s=>[...s].some(id=>owners.has(id))).flatMap(s=>[...s]));
 // All reported contour dimensions describe retained panels, including in an unfinished frame.
 const box=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
 for(const f of faces)for(const p of f.p)for(let k=0;k<3;k++){
  box[k][0]=Math.min(box[k][0],p[k]);box[k][1]=Math.max(box[k][1],p[k]);
 }
 m.bounds=faces.length?box:[[0,0],[0,0],[0,0]];
 m.dim=Object.fromEntries(['w','h','l'].map((k,i)=>[k,m.bounds[i][1]-m.bounds[i][0]]));
 m.seams=m.edges.filter(e=>e.seam).length;m.length=m.edges.reduce((s,e)=>s+dist(e.a,e.b),0);
 m.area=m.faces.reduce((s,f)=>s+area(f.p),0);
 if(incomplete){m.volume=null;m.footprint=null;for(const j of m.joints)if(j.kind!=='open'&&(affected.has(j.a)||affected.has(j.b)))j.incomplete=true}
 for(const d of m.parts)if(d.connection)d.connection=m.joints.find(j=>j.a===d.id);
 m.strictPanels={complete:!incomplete,openEdges:openEdges.length,missing:removed,missingArea:study.missingArea,affected:[...affected],unified,
  count:seen.size};
 return m
}
export function strictExterior(initial,contours,{preview=false}={}){
 if(!preview&&([4,6].includes(initial.parts.length)||initial.parts[0]?.separateCrowns)){
  const fit=planStrictRoof(initial.parts,initial.parts.map(sourceBody),contours);
  if(fit?.faces){
   const {faces,edges}=fit,parts=initial.parts;
   const joints=initial.joints.map(j=>({a:j.a,b:j.b,depth:j.depth,offset:j.offset,
    kind:parts.find(p=>p.id===j.a).dir==='top'?'touch':j.depth>0?'overlap':'touch',strictUnified:true}));
   const m={...initial,faces,edges,joints,localSeams:[],
    volume:faces.reduce((s,f)=>s+dot(f.n,f.p[0])*area(f.p)/3,0),
    footprint:faces.reduce((s,f)=>s+f.n[1]*area(f.p),0)};
   const study=assess(m);
   if(!study.bad.size)return finish(m,study,contours,[{ids:parts.map(p=>p.id),...fit.info}])
  }
 }
 const baseline=assess(initial);
 if(!baseline.bad.size||preview)return finish(initial,baseline,contours,[]);
 const groups=components(initial),affected=new Set(initial.faces.filter(f=>baseline.bad.has(f.faceKey)).flatMap(f=>f.owners??[f.id]));
 // Shape substitutions only apply to connected components. Independent bodies
 // must keep every original face and their exact pose.
 const bodies=initial.parts.map(sourceBody),candidates=[];
 for(const ids of groups){
  if(ids.size<2||![...ids].some(id=>affected.has(id)))continue;
  const ps=initial.parts.filter(p=>ids.has(p.id));
  const planner=ps.some(p=>p.dir==='top')?planStrictRoof:planStrictShell;
  const fit=planner(ps,ps.map(p=>bodies[initial.parts.indexOf(p)]),contours);
  if(!fit||fit.faces)continue;candidates.push({ids:[...ids],solids:fit.bodies??[fit.body],info:fit.info});
 }
 let model=initial,study=baseline,unified=[];
 if(candidates.length){
  // Keep the accepted geometry (including any roof collar) of unrelated
  // components. Construct each union separately, then check for interference.
  const replaced=candidates.flatMap(c=>c.ids),changed=new Set(replaced);
  const links=initial.joints.map(j=>{
   const fit=candidates.find(c=>c.ids.includes(j.a)&&c.ids.includes(j.b));if(!fit)return j;
   const {sideBlend,mergedShell,localSeam,roofFallback,roofSeat,...link}=j;
   return {...link,kind:fit.info.kind==='strict-roof'?'touch':j.kind,strictUnified:true};
  });
  const otherFaces=initial.faces.filter(f=>!(f.owners??[f.id]).some(id=>changed.has(id)));
  const box=faces=>[0,1,2].map(k=>{const v=faces.flatMap(f=>f.p.map(p=>p[k]));return [Math.min(...v),Math.max(...v)]});
  const separated=(body,group)=>body.some(f=>group.every(g=>g.p.every(p=>dot(f.n,sub(p,f.p[0]))>1e-6)));
  const fixedGroups=groups.filter(ids=>![...ids].some(id=>changed.has(id))).map(ids=>otherFaces.filter(f=>ids.has(f.id))).filter(g=>g.length);
  if(candidates.every((c,i)=>[...fixedGroups,...candidates.slice(i+1).flatMap(d=>d.solids)].every(g=>c.solids.every(b=>separated(b,g))))){
   const fitting=measureBodies(initial.parts,candidates.flatMap(c=>c.solids),links,contours);
   fitting.faces.push(...otherFaces.map(f=>({...f})));fitting.edges=contours(fitting.faces);
   fitting.bounds=box(fitting.faces);fitting.dim=Object.fromEntries(['w','h','l'].map((k,i)=>[k,fitting.bounds[i][1]-fitting.bounds[i][0]]));
   fitting.volume=fitting.faces.reduce((s,f)=>s+dot(f.n,f.p[0])*area(f.p)/3,0);
   fitting.footprint=fitting.faces.reduce((s,f)=>s+f.n[1]*area(f.p),0);fitting.joints=links;
   const trial=assess(fitting);
   if(trial.bad.size<study.bad.size&&!fitting.faces.some(f=>changed.has(f.id)&&trial.bad.has(f.faceKey))){
    model=fitting;study=trial;unified=candidates.map(c=>({ids:c.ids,...c.info}))
   }
  }
 }
 return finish(model,study,contours,unified)
}
