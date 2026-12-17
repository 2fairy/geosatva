import {canopyBearings} from './canopy-bearings.js';
import {defaultCanopyWidth,entryDimensions} from './accessory-state.js';
import {panelSet} from './entry-panels.js';
import * as T from './three-runtime.js';

// Trace a projected fold across the same triangle fans as the cladding.
// Barycentric coordinates vary linearly along the fold, including at seams.
function trace(triangles,a,b){
 const spans=[],cuts=new Set([0,1]);
 for(const {p,key} of triangles){
  const coords=q=>p.map((v,i)=>{
   const w=p[(i+1)%3],u=p[(i+2)%3];
   return ((w.x-q.x)*(u.y-q.y)-(w.y-q.y)*(u.x-q.x))/
    ((w.x-v.x)*(u.y-v.y)-(w.y-v.y)*(u.x-v.x));
  });
  const start=coords(a),end=coords(b);
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
   const d=end[i]-start[i];
   if(Math.abs(d)<1e-10){if(start[i]<-1e-8)hi=-1;continue}
   if(d>0)lo=Math.max(lo,-start[i]/d);
   else hi=Math.min(hi,-start[i]/d);
  }
  if(hi-lo<1e-7)continue;
  const point=t=>p.reduce((q,v,i)=>q.addScaledVector(v,start[i]+t*(end[i]-start[i])),new T.Vector3());
  spans.push({lo,hi,point,key});cuts.add(lo);cuts.add(hi);
 }
 const steps=[...cuts].sort((a,b)=>a-b),path=[],cells=new Set();
 for(let i=1;i<steps.length;i++){
  const l=steps[i-1],r=steps[i],t=(l+r)/2;
  if(r-l<1e-7)continue;
  const span=spans.filter(s=>s.lo<=t&&s.hi>=t).sort((a,b)=>b.point(t).z-a.point(t).z)[0];
  if(!span)return null;
  const first=span.point(l);
  if(path.length&&path.at(-1).distanceTo(first)>.001)return null;
  if(!path.length)path.push(first);
  path.push(span.point(r));cells.add(span.key);
 }
 return {path,cells};
}

export function buildCanopy(faces,cut,front,system,materials,porch=false,projection,stock={},options={}){
 const triangles=[],nodes=[];
 const back=Math.min(-3,(cut.depthRange?.[0]??-1.85)-1.2);
 const outer=Math.max(1,(cut.depthRange?.[1]??.85)+.15);
 for(const face of faces){
  const points=face.p.map(q=>new T.Vector3(...cut.local(q)));
  if(points.every(p=>p.y<cut.top-.6)||points.every(p=>p.z<back)||points.every(p=>p.z>outer))continue;
  nodes.push(...points);
  for(let i=1;i+1<points.length;i++){
   const p=[points[0],points[i],points[i+1]];
   const n=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
   if(n.z>1e-8)triangles.push({p,key:face.faceKey});
  }
 }
 const hexa=system==='hexa',zome=system==='zome';
 const margin=(stock.width??95)/1000;
 const half=options.canopyWidth==null?Math.max(defaultCanopyWidth({...options,vestibule:porch},system)/2,cut.half+margin):options.canopyWidth/2;
 // Allow space for both jambs. Never enlarge a requested width silently.
 if(half<cut.half+margin-1e-8)return null;
 const base=cut.top+Math.max(.13,(stock.width??95)/2000+.08);
 // The soffit is 38 mm below the roof. A contact on the shell may
 // still cross a corner of the void after the door has been cut out.
 const thickness=.038;
 // On a vertical frontage the sloping wall plates share the plane of
 // the door head. Reserve the full plate section below the soffit there.
 const verticalFront=!porch&&(stock.firstFloor||stock.skirtHeight>=cut.top);
 const plateClearance=verticalFront?Math.hypot(margin,(stock.depth??45)/1000):0;
 const clearanceHalf=cut.half+plateClearance/2;
 const clearY=cut.top+thickness+.002+plateClearance;
 const snap=(x,y,r,accept=()=>true)=>{
  const goal=new T.Vector2(x,y);
  if(stock.firstFloor||(stock.skirtHeight??0)>.8)return goal;
  let best=r,result=goal;
  for(const p of nodes){
   const d=goal.distanceTo(p);
   if(p.z>back&&p.z<outer&&d<best&&accept(p)){best=d;result=new T.Vector2(p.x,p.y)}
  }
  return result;
 };
 // HEXA has two shoulders, TRIA a single triangular hip on each side.
 // On a steep ZOME keep the eaves narrow and follow the diamond above the door.
 // Prefer real junctions, while keeping the crest over the clear opening.
 // Retry with tighter tolerances if the traced seat cannot be built.
 for(const [attempt,scale] of [1,1,.78,.56,.4,.28,.18].entries()){
  const align=attempt===0;
  const apex=snap(0,base+(zome ? .48 : hexa ? .37 : .64)*scale,align ? (hexa||zome ? .7 : .98) : .16*scale,
   p=>Math.abs(p.x)<Math.min(.48,half*.67)&&p.y>=base+.12);
  const cells=new Set(),wings=[];
  for(const sign of [-1,1]){
   const end=snap(sign*(half+(zome ? .36 : .68)*scale),base-.36*scale,align ? .7 : .19*scale,
    p=>sign*p.x>=cut.half+margin+.07&&p.y<=base+.02&&p.y>=base-.78);
   const guides=[apex];
   const clears=p=>sign*p.x>=clearanceHalf||end.y>=clearY||
    (p.y-clearY)*(sign*end.x-clearanceHalf)>=(clearY-end.y)*(clearanceHalf-sign*p.x);
   if(align){
    const target=hexa?half+.08:zome?half*.53:half*.65;
    const shoulder=snap(sign*target,base+(hexa ? .26 : zome ? .25 : .52),.55,
     p=>sign*p.x>Math.max(.24,sign*apex.x+.16)&&sign*p.x<sign*end.x-.11&&
      p.y>=base+.03&&p.y<=apex.y+.025&&p.y>end.y+.14&&clears(p));
    if(nodes.some(p=>shoulder.distanceTo(p)<1e-6))guides.push(shoulder);
   }else if(hexa)guides.push(snap(sign*(half+.08)*scale,base+.18*scale,.15*scale));
   if(!align&&zome)guides.push(snap(sign*half*.53*scale,base+.32*scale,.1*scale));
   // When no node clears the opening, trace one additional corner
   // along the facade instead of letting the wing enter the reveal.
   if(!clears(guides.at(-1))){
    if(guides.length>1)guides.pop();
    if(!clears(apex))guides.push(new T.Vector2(sign*clearanceHalf,clearY));
   }
   guides.push(end);
   const path=[];path.shoulder=-1;
   for(let i=1;i<guides.length;i++){
    const span=trace(triangles,guides[i-1],guides[i]);
    if(!span){path.length=0;break}
    path.push(...span.path.slice(path.length?1:0));
    if(i===1&&guides.length>2)path.shoulder=path.length-1;
    for(const key of span.cells)cells.add(key);
   }
   if(path.length<2||path.at(-1).x*sign<cut.half+margin-1e-6)break;
   wings.push(path);
  }
  if(wings.length!==2)continue;
  // Fit the optional sidelight only if the two outer ends, shoulders
  // and ridge can still seat on real shell nodes.
  if(hexa&&options.preferNodes){
   const seats=new Set(wings.flat().map(q=>nodes.findIndex(p=>q.distanceTo(p)<1e-5)));
   seats.delete(-1);
   if(seats.size<5)continue;
  }
  const nose=Math.max(front+(projection??(porch ? .34 : .48)),...wings.flat().map(p=>p.z+.14));
  if(nose-front>(options.canopyRun??entryDimensions.canopyRun.max)+1e-7)continue;
  const corners=[-1,1].map(s=>new T.Vector3(s*half,base,nose));
  const positions=[],down=new T.Vector3(0,-thickness,0);
  const tri=(a,b,c)=>positions.push(...a,...b,...c);
  // Intersect the soffit independently. A vertical translation of the
  // flashing penetrates an inclined wall and misses breaks between cells.
  const underside=new Map(),segments=new Map(),returns=new Map();
  let fits=true;
  for(const path of wings){
   for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];
    const hit=trace(triangles,a.clone().add(down),b.clone().add(down));
    if(!hit||hit.path.length<2){fits=false;break}
    for(const key of hit.cells)cells.add(key);
    underside.set(a,hit.path[0]);underside.set(b,hit.path.at(-1));
    segments.set(a,hit.path);
   }
  }
  // A 38 mm vertical return can itself cross a cell boundary. A straight
  // chord between the two seats would cut through the ridge in between.
  if(fits)for(const path of wings){
   const end=path.at(-1),hit=trace(triangles,end,underside.get(end));
   if(!hit){fits=false;break}
   returns.set(end,hit.path);
   for(const key of hit.cells)cells.add(key);
  }
  if(!fits)continue;
  const low=p=>underside.get(p)??p.clone().add(down);
  const parts=panelSet(materials.profile??materials.trim??materials.steel);
  let zone="centre";
  function panel(a,b,c){parts.add(zone,a,b,c);if(new T.Triangle(a,b,c).getNormal(new T.Vector3()).y<0)[a,c]=[c,a];tri(a,b,c);if(zone==="centre")tri(low(c),low(b),low(a))}
  function edge(a,b){tri(a,b,low(a));tri(low(a),b,low(b))}
  const peak=wings[0][0];
  panel(peak,corners[1],corners[0]);edge(...corners);
  const frame=new T.Group(),bearings=new Set();
  const roofFacets=[[peak,...corners],...wings.flatMap((path,i)=>path.slice(1).map((b,j)=>[path[j],b,corners[i]]))];
  const bearing=canopyBearings(roofFacets,triangles.map(t=>t.p),thickness,stock);
  function spar(a,b,label){
   // The top contact is on the cladding. Seat the stock outboard, keeping
   // common endpoints for the ties, contact battens and projecting rafters.
   const seat=p=>bearings.has(p)?p.clone().add(new T.Vector3(0,0,.004)):
    bearing(p)??p.clone().add(new T.Vector3(0,0,(stock.depth??45)/2000));
   a=seat(a);b=seat(b);
   const axis=b.clone().sub(a);
   if(axis.length()<1e-5)return;
   const beam=new T.Mesh(new T.BoxGeometry((stock.depth??45)/1000,(stock.width??95)/1000,axis.length()),materials.beam);
   beam.name='Козырёк · '+label;
   beam.position.lerpVectors(a,b,.5);
   beam.lookAt(b);
   beam.castShadow=beam.receiveShadow=true;frame.add(beam);
  }
  // Tie the ridge and both eaves back to the portal, including where
  // a support lands between two original shell ribs.
  const ties=[trace(triangles,apex,new T.Vector2(0,cut.top+margin/2))];
  for(const path of wings){
   const end=path.at(-1),y=Math.min(end.y,cut.height);
   ties.push(trace(triangles,end,new T.Vector2(Math.sign(end.x)*(cut.half+margin/2),y)));
  }
  if(ties.some(t=>!t))continue;
  // The cladding is triangulated for tracing. Do not turn short triangle
  // intersections into separate scraps of timber at a common bearing.
  function run(points,label){
   const path=points.slice();
   for(let j=1;j<path.length-1;){
    const a=path[j-1],b=path[j],c=path[j+1];
    const off=new T.Line3(a,c).closestPointToPoint(b,true,new T.Vector3()).distanceTo(b);
    // At the portal the tie seats 4 mm outboard. Preserve a final fold
    // larger than that allowance instead of bridging across the wall.
    const tolerance=bearings.has(c) ? .004 : (stock.depth??45)/2000;
    if(off<1e-6||Math.min(a.distanceTo(b),b.distanceTo(c))<margin*1.5&&off<tolerance)path.splice(j,1);
    else j++;
   }
   for(let j=1;j<path.length;j++)spar(path[j-1],path[j],label);
  }
  for(const tie of ties){
   bearings.add(tie.path.at(-1));
   for(const key of tie.cells)cells.add(key);
   run(tie.path,'связь с проёмом');
  }
  spar(...corners,'лобовая рейка');
  wings.forEach((path,i)=>{
   const tip=corners[i];
   for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j];
    zone="wing-"+i+(j<=path.shoulder?"-upper":"-lower");
    if(i)panel(a,b,tip);else panel(b,a,tip);
    const lower=segments.get(a);
    for(let k=1;k<lower.length;k++){
     const l=lower[k-1],r=lower[k],tipBelow=low(tip);
     if(new T.Triangle(l,r,tipBelow).getNormal(new T.Vector3()).y>0)tri(r,l,tipBelow);
     else tri(l,r,tipBelow);
     // The shell itself closes this contact. A second skin would z-fight.
    }

    if(j-1===path.shoulder)spar(a,tip,'ребро ската');
   }
   if(path.shoulder>0){
    run(path.slice(0,path.shoulder+1),'примыкание');
    run(path.slice(path.shoulder),'примыкание');
   }else run(path,'примыкание');
   const rim=returns.get(path.at(-1));
   for(let j=1;j<rim.length;j++)tri(rim[j-1],tip,rim[j]);
   tri(rim.at(-1),tip,low(tip));
   spar(peak,tip,'диагональ');spar(path.at(-1),tip,'боковая рейка');
  });
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  const roof=new T.Mesh(geometry,materials.skin??materials.lining??materials.steel);
  roof.castShadow=roof.receiveShadow=true;
  const schedule=parts.finish(roof,underside);
  schedule.lines=frame.children.map(m=>m.geometry.parameters.depth);
  return {roof,frame,cells,schedule,width:half*2,projection:nose-front};
 }
 return null;
}
