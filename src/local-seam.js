// Fill a concave seam with a convex wedge between points on two touching
// exterior panels. The union removes old members inside the wedge.
import {add,sub,cross,mag,dist} from './geometry.js';
import {freeUnionCells} from './free-union.js';
import {planGap} from './docking.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {makeBridgeSolid} from './free-bridge.js';
import {singleLoop} from './panel-outline.js';
import {analyzeDrainage} from './roof-drainage.js';
const sourcePair=e=>e.owners.length===2&&e.signature.split(',').every(k=>/^\d+\/0\/\d+$/.test(k));
const eps=1e-7, maxBodyChecks=22, maxHulls=36;
const key=p=>p.map(x=>Math.round(x/eps)).join('/');
const area=p=>p.slice(1,-1).reduce((s,q,i)=>s+mag(cross(sub(q,p[0]),sub(p[i+2],p[0])))/2,0);
function perimeterDistance(r,a,b){
 const i=r.findIndex(p=>dist(p,a)<eps),j=r.findIndex(p=>dist(p,b)<eps);if(i<0||j<0)return Infinity;
 let around=0,arc=0;for(let t=0;t<r.length;t++){
  const k=(i+t)%r.length,d=dist(r[k],r[(k+1)%r.length]);around+=d;
  if(t<(j-i+r.length)%r.length)arc+=d
 }
 return Math.min(arc,around-arc)
}
function inspect(solids,parts,contours,guard){
 const faces=freeUnionCells(solids).filter(f=>!f.bottom);
 const areas=new Map();for(const f of faces)areas.set(f.faceKey,(areas.get(f.faceKey)??0)+area(f.p));
 const stock=new Set();for(const d of parts)d.local.faces.forEach((f,i)=>{const k=d.id+'/0/'+i;if(['hex','pent','half'].includes(f.kind)&&Math.abs((areas.get(k)??0)-area(f.p))<1e-6)stock.add(k)});
 const roofIds=new Set(parts.filter(d=>d.dir==='top'||Math.abs(d.y)>eps).map(d=>d.id));
 const protectedArea=guard?.protectedArea??new Map(faces.filter(f=>roofIds.has(f.id)||f.owners?.some(i=>roofIds.has(i))).map(f=>[f.faceKey,areas.get(f.faceKey)]));
 if(guard&&([...guard.stock].some(k=>!stock.has(k))||[...protectedArea].some(([k,a])=>Math.abs(a-(areas.get(k)??0))>1e-6)))return null;
 const edges=contours(faces);
 if(!guard&&!edges.some(sourcePair))return null;
 const water=analyzeDrainage({faces}).counts;
 if(guard&&(water.basins>guard.water.basins||water.flatFaces>guard.water.flatFaces))return null;
 const rails=buildRails({freePlacement:true,parts,faces,edges},parts[0].designStock).rails;
 for(const r of rails)r.floorY=0;
 const cells=buildRailSolids(rails),pairs=otherRailIntersections(rails,cells);
 const hit=new Set(pairs.flat());cells.forEach((s,i)=>{if(!s.valid||s.limitedSection||rails[i].issues.some(v=>v!=='ends')||
  [...s.endAPlanes,...s.endBPlanes].some(p=>p.neighbour!=null&&p.contactArea<=1e-6)||
  [s.endAContact,s.endBContact].some(c=>c?.contactArea===0))hit.add(i)});
 const badSeams=[...hit].filter(i=>rails[i].seam).length;
 const invalid=cells.filter(s=>!s.valid).length,unsupported=cells.reduce((n,s)=>n+[s.endAContact,s.endBContact].filter(c=>c?.contactArea===0).length,0),noContact=cells.reduce((n,s)=>n+(s.valid?[...s.endAPlanes,...s.endBPlanes].filter(p=>p.neighbour!=null&&p.contactArea<=1e-6).length:0),0);
 return {faces,edges,invalidFlags:cells.map(s=>!s.valid||s.limitedSection),pairs,stock,protectedArea,water,stats:[invalid,pairs.length,unsupported,noContact,water.basins,water.flatFaces,badSeams,cells.filter(s=>s.limitedSection).length]}
}
export function localSeamSolids(parts,solids,contours){
 if(parts.length<2||parts.some(d=>d.link?.manual))return [];
 const eligible=new Set(parts.filter(d=>Math.abs(d.y)<eps&&d.dir!=='top').map(d=>d.id));
 const floor=d=>d.local.floor.map(p=>add(p,[d.x,d.y,d.z]));
 const pairs=[];
 for(const [i,a] of parts.entries())for(const [j,b] of parts.entries()){
  if(j<=i||!eligible.has(a.id)||!eligible.has(b.id)||planGap(floor(a),floor(b))>=-eps||!solids[i].length||!solids[j].length)continue;
  pairs.push({i,j,owners:[a.id,b.id]})
 }
 if(!pairs.length)return [];
 const base=inspect(solids,parts,contours),out=[];
 if(!base||!base.pairs.length&&!base.stats[0]&&!base.stats[7])return [];
 const tried=new Set();let trials=0,attempts=0;
 const ringAt=(scene,k)=>{
  const polygons=scene.faces.filter(f=>f.faceKey===k);if(!polygons.length)return null;
  const edges=scene.edges.filter(e=>k in e.faceDirections);
  return singleLoop(edges,polygons[0].n)
 };
 let before=base,verified=[],verifiedGain=0;
 const scoreStats=(a,b)=>a.reduce((s,v,i)=>s+(v-b[i])*[3,7,2,1,6,1,1,3][i],0);
 for(let pass=0;pass<4&&trials<maxBodyChecks&&attempts<maxHulls;pass++){
  const impacts=new Map();
  for(const [a,b] of before.pairs)for(const i of [a,b])impacts.set(i,(impacts.get(i)??0)+4);
  before.invalidFlags.forEach((invalid,i)=>{if(invalid)impacts.set(i,(impacts.get(i)??0)+1)});
  const bad=[...impacts].map(([i,w])=>({e:before.edges[i],w}));
  const near=(a,b)=>Math.min(dist(a.a,b.a),dist(a.a,b.b),dist(a.b,b.a),dist(a.b,b.b));
  const affected=before.edges.map((e,i)=>({e,i,weight:bad.reduce((s,r)=>s+(e===r.e?3*r.w:near(e,r.e)<.22?r.w:0),0)}))
   .filter(({e,weight})=>weight>0&&sourcePair(e)&&e.owners.every(id=>eligible.has(id)))
   .sort((a,b)=>b.weight-a.weight);
  let best=null,score=0;
  // Interleave distinct junctions so one knot cannot exhaust the inspection budget.
  const groups=new Map();for(const a of affected){
   const k=a.e.owners.slice().sort().join('/');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)
  }
  const ranked=[...groups].sort(([x],[y])=>out.filter(p=>p.owners.join('/')===x).length-out.filter(p=>p.owners.join('/')===y).length);
  const queue=[];for(let i=0;i<10;i++)for(const [,g] of ranked)if(g[i])queue.push(g[i]);
  for(const {e} of queue){
   const keys=Object.keys(e.faceDirections);if(keys.length!==2)continue;
   const rings=keys.map(k=>ringAt(before,k));if(rings.some(p=>!p))continue;
   // At each side take the actual two landings flanking this seam interval.
   // Their convex hull bridges directly between the neighbouring flat faces.
   const ends=[e.a,e.b],small=rings.map(p=>{
    const ii=ends.map(q=>p.findIndex(v=>dist(v,q)<eps));if(ii.includes(-1))return p;
    const keep=new Set(ii.flatMap(i=>[i,(i+1)%p.length,(i+p.length-1)%p.length]));
    return p.filter((_,i)=>keep.has(i))
   });
   for(const rim of [rings,small]){
    const stamp=rim.flat().map(key).sort().join(';');
    if(tried.has(stamp)||trials>=maxBodyChecks||attempts>=maxHulls)continue;tried.add(stamp);attempts++;
    const owners=e.owners.slice().sort((a,b)=>a-b),id='seam-'+owners.join('-')+'-'+pass;
    const hull=makeBridgeSolid(...rim,{id,owners,floorY:parts[0].y});if(!hull)continue;
    const solid=hull.faces.map(f=>({...f,id:owners[1],localSeam:true}));
    const candidate=inspect([...solids,...out.map(v=>v.solid),solid],parts,contours,base);
    if(!candidate)continue;trials++;
    if(!candidate.faces.some(f=>f.faceKey.startsWith(id+'/')))continue;
    const gain=scoreStats(before.stats,candidate.stats);
    // Record a finished exterior rail joining the two original outlines.
    // The displaced path via either endpoint of the old seam is longer.
    const corners=rim.map(r=>new Set(r.filter(p=>ends.every(q=>dist(p,q)>eps)).map(key)));
    const chords=candidate.edges.filter(edge=>edge.signature.includes(id+'/')&&[[0,1],[1,0]].some(([i,j])=>corners[i].has(key(edge.a))&&corners[j].has(key(edge.b))))
     .map(edge=>{const length=dist(edge.a,edge.b),i=corners[0].has(key(edge.a))?0:1;
      const via=Math.min(...ends.map(p=>perimeterDistance(rings[i],edge.a,p)+perimeterDistance(rings[1-i],edge.b,p)));
      return {a:edge.a,b:edge.b,length,via}}).filter(c=>Number.isFinite(c.via)&&c.via-c.length>eps).sort((a,b)=>a.length-b.length);
    const patch={solid,owners,chord:chords[0]??null,width:Math.max(...rim.flat().map(p=>Math.min(...ends.map(q=>dist(p,q)))))};
    const total=scoreStats(base.stats,candidate.stats);
    if(total>verifiedGain&&candidate.stats.every((v,i)=>v<=base.stats[i])){verifiedGain=total;verified=[...out,patch]}
    // Intermediate candidates may cost contacts. Only verified combinations
    // that match or improve every baseline metric are returned.
    if(candidate.stats.some((v,i)=>v>base.stats[i]+[2,0,1,5,0,0,5,0][i])||gain<=score)continue;
    best={patch,candidate};
    score=gain;
   }
   if(score>0)break;
  }
  if(!best)break;
  out.push(best.patch);before=best.candidate
 }
 return verified
}
