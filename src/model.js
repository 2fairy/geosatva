// Shared by scene, inspector and PDF. All use the same set of exterior contours.
import {railProblem} from './joint-focus.js';
import {checkWalkStrip,minPassageHeight} from './passage-clearance.js';
import {planQuarterPosts,planTowerPosts} from './quarter-posts.js';
import {transitionInventory} from './panel-outline.js';
import {analyzeDrainage} from './roof-drainage.js';
import {strictExterior} from './strict-exterior.js';
import {layout,exterior,contours} from './composition.js';
import {buildRails} from './rails.js';
import {buildRailSolids} from './rail-ends.js';
import {otherRailIntersections} from './rail-intersections.js';
import {dot,sub} from './geometry.js';
import {systemShell} from './system-shell.js';
import {fitBelt} from './lower-belt.js';
import {hd6Shape,hd6Size,raiseShell,trimShell} from './house-shell.js';
import {measureBodies,sourceBody} from './free-exterior.js';
function buildShell(config,options){
 if(config.hd6Pair&&config.nodes.length===2&&config.system==='hexa'&&!config.customGrid){
  const parts=layout(config),d=parts[1];
  const joined=measureBodies(parts,parts.map(sourceBody),[{a:d.id,b:d.parent,kind:'overlap',depth:d.depth,offset:d.offset??0}],contours);
  for(const f of joined.faces)if(f.trimmed){f.hd6Joint=true;delete f.hd6Type}
  const m=strictExterior(joined,contours,{preview:true});
  m.system='hexa';return m;
 }
 if(hd6Shape(config)){
  const m=exterior(layout(config));
  m.system='hexa';m.hd6=Object.keys(hd6Size).every(k=>Math.abs(m.dim[k]-hd6Size[k])<1e-6);
  m.hd6Scale={x:m.dim.w/hd6Size.w,y:m.dim.h/hd6Size.h,z:m.dim.l/hd6Size.l};
  m.strictPanels={complete:true,openEdges:0,missing:0,missingArea:0,affected:[],unified:[],count:m.faces.length};
  return m;
 }
 if(config.system!=null&&config.system!=='hexa')return systemShell(config,options);
 const source=exterior(layout(config),config.strictPanels?{...options,preview:true}:options);
 const m=config.strictPanels?strictExterior(source,contours,options):source;
 m.system='hexa';
 return m;
}
export function buildFrame(config,options){
 const m=frameAtHeight(config,options);
 return fitBelt(m,config,height=>frameAtHeight({...config,skirtHeight:height},options));
}
function frameAtHeight(config,options){
 const m=raiseShell(trimShell(buildShell(config,options),config.cutHeight??0,contours),config.skirtHeight??0,contours,config.firstFloor===true,config.maxCellArea??undefined),study=buildRails(m,config.stock||{}),rails=study.rails;
 m.design=config.design;
 const floors=new Map(m.parts.map(p=>[p.id,p.y]));
 for(const r of rails)r.floorY=m.freePlacement?0:Math.min(...r.owners.map(id=>floors.get(id)));
 const solids=buildRailSolids(rails);
 rails.forEach((r,i)=>{r.solid=solids[i];r.clashes=[];r.stockLength=null;r.noContact=0;
  // The axis setback estimate assumes all cutter planes act at once across
  // the entire section. The finished solid resolves which cuts actually remain.
  r.issues=r.issues.filter(issue=>issue!=='ends');
  if(r.solid.limitedSection)r.issues.push('trimmed-section');
  if(!r.solid.valid && !r.issues.length)r.issues.push(...r.solid.issues);
  r.fit=r.solid.valid&&!r.issues.length;
  if(!r.solid.valid)return;
  const {u,side,n}=r.frame;
  const span=faces=>{
   const xs=faces.flat().map(p=>dot(u,sub(p,r.a)));
   return (Math.max(...xs)-Math.min(...xs))*1000;
  };
  r.stockLength=span(r.solid.surfaces);
  if(r.bundle)r.pieceLengths=r.solid.pieces.map(span);
  for(const [sign,planes] of [[-1,r.solid.endAPlanes],[1,r.solid.endBPlanes]])for(const pl of planes){
   const x=sign*dot(pl.normal,u),y=dot(pl.normal,side),z=dot(pl.normal,n);
   pl.miter=Math.atan2(y,x)*180/Math.PI;pl.tilt=Math.atan2(z,Math.hypot(x,y))*180/Math.PI;
   if(pl.neighbour!=null&&pl.contactArea<=1e-6)r.noContact++;
  }
 });
 for(const [owner,s] of Object.entries({all:study.summaries.all,...study.summaries.byOwner})){
  const subset=owner==='all'?rails:rails.filter(r=>r.owners.includes(+owner));
  s.insufficient=subset.filter(r=>!r.fit).length;
  s.insufficientSeams=subset.filter(r=>r.seam&&!r.fit).length
 }
 const pairs=otherRailIntersections(rails,solids);
 for(const [i,j] of pairs){rails[i].clashes.push(j);rails[j].clashes.push(i)}
 study.validation={invalid:solids.filter(s=>!s.valid).length,clashes:pairs.length,groundCuts:solids.filter(s=>s.groundCut).length,
 noContact:rails.reduce((s,r)=>s+r.noContact,0),
 unsupportedEnds:rails.reduce((s,r)=>s+[r.solid.endAContact,r.solid.endBContact].filter(e=>e?.contactArea===0).length,0),
 affectedSeams:rails.filter(r=>r.seam&&(!r.fit||!r.solid.valid||r.clashes.length||r.noContact||
 [r.solid.endAContact,r.solid.endBContact].some(e=>e?.contactArea===0))).length};
 m.rails=study;
 m.postStudy=m.parts.length===1&&m.parts[0].quarterPosts?planQuarterPosts(m,m.parts[0],config.stock??{}):planTowerPosts(m,config.stock??{});
 const posts=m.postStudy?.posts??[];
 const obstacles=rails.concat(posts.map(solid=>({solid})));
 if(config.design)for(const p of m.parts){
  if(p.dir==='top')continue;
  // Reserve a full standing area, including a 100 mm floor build-up.
  const offsets=posts.some(post=>post.owner===p.id)?[[1.7,0],[-1.7,0],[0,1.7],[0,-1.7],[1.4,1.4],[1.4,-1.4],[0,2],[-2,0]]:[[0,0]];
  for(const [dx,dz] of offsets){
   const x=p.x+dx,z=p.z+dz;
   const {height}=checkWalkStrip({from:[x-1,p.y,z],to:[x+1,p.y,z]},m.faces,obstacles,2);
   if(height>=minPassageHeight+.1){p.standingArea={x,z,height:height-.1};break}
  }
 }
 for(const j of m.joints){
  const child=m.parts.find(p=>p.id===j.a),parent=m.parts.find(p=>p.id===j.b);
  if(j.incomplete||!child?.link||child.dir==='top'||!parent||!['overlap','touch'].includes(j.kind)||Math.abs(child.y-parent.y)>1e-7)continue;
  const from=[parent.x,parent.y,parent.z],to=[child.x,child.y,child.z];
  if(Math.hypot(to[0]-from[0],to[2]-from[2])<1e-6)continue;
  // A lantern occupies the centre. Start in the room outside its post ring.
  const length=Math.hypot(to[0]-from[0],to[2]-from[2]);
  if(m.parts[0].residential&&posts.some(p=>p.owner===parent.id)&&length>3){
   for(const k of [0,2])from[k]+=(to[k]-from[k])/length;
  }
  const width=m.parts[0].residential?1.2:.8;
  const result=checkWalkStrip({from,to},m.faces,obstacles,width);
  if(m.parts[0].residential){
   result.floorAllowance=.1;
   if(result.height!=null)result.height=Math.max(0,result.height-result.floorAllowance);
   result.ok=result.height>=minPassageHeight;
   result.from=from;result.to=to;
  }
  j.passageClearance={...result,width,min:minPassageHeight}
 }

 // A short seam fragment may be narrower than the stock. Try the next
 // subdivision before changing any requested dimension or centre distance.
 if(m.system!=='hexa'&&m.parts.length>1&&!options?.refine&&study.validation.invalid&&
    m.parts.every(p=>p.dir!=='top')&&m.faces.length<1200){
  try{
   const next=frameAtHeight(config,{...options,refine:true});
   const issues=frame=>frame.rails.rails.filter(railProblem).length;
   if(next.rails.validation.invalid<study.validation.invalid&&issues(next)<issues(m)&&
      m.joints.every(j=>!j.passageClearance?.ok||next.joints.find(k=>k.a===j.a)?.passageClearance?.ok))return next;
  }catch(error){if(!(error instanceof RangeError))throw error}
 }
 const extent=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
 for(const solid of [...solids.filter(s=>s.valid),...(m.postStudy?.posts??[])])for(const face of solid.surfaces)for(const p of face)for(let k=0;k<3;k++){
  extent[k][0]=Math.min(extent[k][0],p[k]);extent[k][1]=Math.max(extent[k][1],p[k]);
 }
 m.stockDimensions=Number.isFinite(extent[0][0])?Object.fromEntries(['w','h','l'].map((k,i)=>[k,extent[i][1]-extent[i][0]])):null;
 m.transitions=transitionInventory(m);m.drainage=m.strictPanels?.complete===false?null:analyzeDrainage(m);return m
}

// Scope the joint inspector to the selected pair and rails entering its nodes.
// Warnings elsewhere in a multi-dome project stay in the composition summary.
export function jointConflict(rails,child,parent){
 const shared=r=>r.owners.includes(child)&&r.owners.includes(parent);
 const key=p=>p.map(x=>Math.round(x/1e-6)).join('/');
 const nodes=new Set(rails.filter(shared).flatMap(r=>[key(r.a),key(r.b)]));
 return rails.filter(railProblem)
  .filter(r=>shared(r)||nodes.has(key(r.a))||nodes.has(key(r.b)))
  .sort((a,b)=>Number(shared(b))-Number(shared(a))||Number(a.solid.valid)-Number(b.solid.valid))[0];
}
