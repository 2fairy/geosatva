// Look along the existing slider axis. Test a small set of placements against
// the finished scene; the cheap two-shell envelope is only a shortlist.
import {layout,contours} from './composition.js';
import {freeUnionCells} from './free-union.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {checkWalkStrip,minPassageHeight} from './passage-clearance.js';
import {railProblem} from './joint-focus.js';
import {buildFrame} from './model.js';
import {add,mul,dist,dot} from './geometry.js';
const key=p=>p.map(x=>Math.round(x/1e-6)).join('/');
const snap=x=>Math.round(x*20)/20;
const origin=p=>[p.x,p.y,p.z];
const compareRank=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
function shell(p){
 const o=origin(p);
 return [...p.local.faces.map((f,i)=>({...f,p:f.p.map(v=>add(v,o)),id:p.id,faceKey:p.id+'/0/'+i})),
 {p:p.local.floor.map(v=>add(v,o)),id:p.id,faceKey:p.id+'/floor',n:[0,-1,0],bottom:true}]
}
function jointRails(rails,id,parent){
 const shared=rails.filter(r=>r.owners.includes(id)&&r.owners.includes(parent));
 const ends=new Set(shared.flatMap(r=>[key(r.a),key(r.b)]));
 return {shared,local:rails.filter(r=>ends.has(key(r.a))||ends.has(key(r.b)))}
}
function scopeQuality(rails,id,parent){
 const {shared,local}=jointRails(rails,id,parent);if(!shared.length)return null;
 const clashes=new Set(),problems=local.filter(railProblem);
 for(const r of local)for(const i of r.clashes)clashes.add([r.index,i].sort((a,b)=>a-b).join('/'));
 return {clean:problems.length===0,issues:problems.length,
  invalid:local.filter(r=>!r.solid.valid||!r.fit).length,clashes:clashes.size,
  unsupportedEnds:local.reduce((s,r)=>s+[r.solid.endAContact,r.solid.endBContact].filter(e=>e?.contactArea===0).length,0),
  noContact:local.reduce((s,r)=>s+r.noContact,0)}
}
function verify(config,id,parent,depth){
 const m=buildFrame(config),j=m.joints.find(j=>j.a===id&&j.b===parent);
 if(!j||!['overlap','touch'].includes(j.kind)||config.strictPanels&&(!m.strictPanels||j.incomplete))return null;
 const quality=scopeQuality(m.rails.rails,id,parent);if(!quality)return null;
 const neighbours=m.joints.filter(k=>k!==j).map(k=>({a:k.a,b:k.b,kind:k.kind,clearance:k.passageClearance,
  quality:scopeQuality(m.rails.rails,k.a,k.b)}));
 const scene={...m.rails.validation,issues:m.rails.rails.filter(railProblem).length};
 const clearance=j.passageClearance??{ok:false,height:null,width:.8,min:minPassageHeight};
 // "ready" describes this pair only. Other joints and the entire scene
 // are returned separately, including any loss of neighbouring clearance.
 const status=clearance.ok?(quality.clean?'ready':'review'):clearance.height==null?'unknown':'low';
 return {depth,clearance,quality,scene,neighbours,status};
}
function verifiedRank(r){
 const q=r.quality;
 return [r.clearance.ok?0:1,r.clearance.ok?0:-(r.clearance.height??-1),q.clean?0:1,
  q.issues,-r.neighbours.filter(n=>n.clearance?.ok).length,
  r.neighbours.reduce((v,n)=>v+(n.quality?.issues??0),0),q.clashes,q.invalid,q.unsupportedEnds,q.noContact,
  r.scene.issues,r.scene.clashes,r.depth]
}
function withDepth(c,n,depth){
// Manual panel selection is cleared by the same UI action after a successful fit.
 const {parentFace,childFace,...node}=n;
 return {...c,nodes:c.nodes.map(p=>p===n?{...node,depth}:p)}
}
function probes(c,n,parent){
 const c0=withDepth(c,n,0),ps=layout(c0),a=ps.find(p=>p.id===parent.id),b=ps.find(p=>p.id===n.id);
 const axis=b.link.normal,base=origin(b),fixed=shell(a),moving=shell(b);
 const extent=ring=>{const s=ring.map(p=>dot(p,axis));return Math.max(...s)-Math.min(...s)};
 const span=Math.min(extent(a.local.floor),extent(b.local.floor));
 // Native grid units and positions are used directly. Only sample once per
 // slider tick; stay this side of coincident/contained domes.
 const large=fixed.length+moving.length>180;
 const fractions=large?[.26,.35,.48,.62,.75,.86]:[.16,.22,.28,.35,.41,.47,.53,.59,.65,.71,.77,.83,.89];
 const options=new Set(fractions.map(f=>snap(f*span)));
 const start=origin(a),results=[],visited=new Set();
 function assess(depth){
  if(visited.has(depth))return;visited.add(depth);
  const shift=mul(axis,-depth),end=add(base,shift),part={...b,x:end[0],z:end[2]};
  const body=moving.map(f=>({...f,p:f.p.map(p=>add(p,shift))}));
  const faces=freeUnionCells([fixed,body]).filter(f=>!f.bottom),edges=contours(faces);
  const study=buildRails({freePlacement:true,parts:[a,part],faces,edges},c.stock);
  const {shared,local}=jointRails(study.rails,n.id,parent.id);if(!shared.length)return;
  const head=checkWalkStrip({from:start,to:end},faces);
  const bad=local.filter(r=>!r.fit).length;
  const min=Math.min(...local.map(r=>dist(r.a,r.b)));
  const intact=faces.filter(f=>f.id===n.id&&!f.trimmed&&(f.kind==='hex'||f.kind==='pent')).length;
  const short=local.reduce((s,r)=>s+Math.max(0,1-dist(r.a,r.b)/Math.max(.06,r.width*.0015))**2,0);
  results.push({depth,study,faces,end,rank:[head.ok?0:1,head.ok?0:-(head.height??-1),bad,short,-Math.min(min,.25),-intact,depth]})
 }
 for(const depth of options)assess(depth);
 const ranked=()=>results.sort((p,q)=>compareRank(p.rank,q.rank));
 if(!large){
  // If a member was just cropped near a vertex, moving by a neighbouring
  // slider tick can completely change the actual mitre and end contact.
  for(const d of ranked().slice(0,3).map(p=>p.depth))for(const tick of [-.05,.05])assess(snap(d+tick));
 }
 const shortlist=ranked().slice(0,large?3:6);
 for(const t of shortlist){
  const rs=t.study.rails;for(const r of rs)r.floorY=0;
  const solids=buildRailSolids(rs),pairs=otherRailIntersections(rs,solids);
  for(const [i,r] of rs.entries()){
   const solid=r.solid=solids[i];r.clashes=[];
   r.fit=solid.valid&&!r.issues.some(e=>e!=='ends');r.noContact=solid.valid?
    [...solid.endAPlanes,...solid.endBPlanes].filter(p=>p.neighbour!=null&&p.contactArea<=1e-6).length:0
  }
  for(const [i,j] of pairs){rs[i].clashes.push(j);rs[j].clashes.push(i)}
  const q=scopeQuality(rs,n.id,parent.id),walk=checkWalkStrip({from:start,to:t.end},t.faces,rs);
  t.rank=[walk.ok?0:1,walk.ok?0:-(walk.height??-1),q.issues,q.clashes,q.invalid,q.noContact,...t.rank]
 }
 return shortlist.sort((a,b)=>compareRank(a.rank,b.rank)).map(t=>t.depth);
}
export function directDock(c,id){
 const n=c.nodes.find(p=>p.id===id),parent=c.nodes.find(p=>p.id===n?.parent);
 if(!parent||n.dir==='top'||!c.freePlacement)return null;
 const tested=new Set();let best=null;
 const check=depth=>{
  if(tested.has(depth)||tested.size>=2)return;tested.add(depth);
  const r=verify(withDepth(c,n,depth),id,parent.id,depth);
  if(r&&(!best||compareRank(verifiedRank(r),verifiedRank(best))<0))best=r
 };
 // For a simple pair, try a conventional direct landing once before doing
 // the broad phase. A current, already successful position stays put.
 const zero=layout(withDepth(c,n,0)),a=zero.find(p=>p.id===parent.id),b=zero.find(p=>p.id===id),axis=b.link.normal;
 const extent=part=>{const x=part.local.floor.map(p=>dot(p,axis));return Math.max(...x)-Math.min(...x)};
 const span=Math.min(extent(a),extent(b)),usual=snap(span*.35);
 if(c.strictPanels){
  // The cheap raw-intersection score favours trimmed facets which are
  // forbidden here. Keep a moderate fitting (or the chosen depth) if it
  // passes, then try a compact union just short of full containment.
  const compact=snap(span*.95);
  check(n.depth>0&&n.depth<span?n.depth:(c.nodes.length===2?usual:snap(span*.65)));
  if(best?.status!=='ready')check(compact);
  return best
 }
 if(n.depth>0&&n.depth<span*.93)check(n.depth);
 else if(c.nodes.length===2)check(usual);
 if(best?.status==='ready')return best;
 for(const depth of [...probes(c,n,parent),usual]){
  check(depth);if(best?.status==='ready'||tested.size>=2)break
 }
 return best;
}
