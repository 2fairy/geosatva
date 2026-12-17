import * as T from './three-runtime.js';
import {aperture,fitApertureDepth,portalGeometry,reveals} from './entry-cut.js';
import {buildCanopy} from './entry-canopy.js';

// At the default front position the +Z ray may hit a vertex. Seat the
// threshold on the nearer full chord instead of bisecting the corner.
// Preserve an explicitly placed point even if the opening spans two facets.
export function facadeAnchor(plans,anchor,options,outerDistance){
 const plan=plans[options.loop]??plans[0];
 if(!plan)return null;
 const auto=(options.position??0)%100===0&&(!options.side||options.side==='front'||options.position!=null);
 let best;
 for(const [i,a] of plan.ring.entries()){
  const b=plan.ring[(i+1)%plan.ring.length],t=b.clone().sub(a),length=t.length();
  if(length<1e-5)continue;
  const axis=new T.Vector2(t.y,-t.x).normalize();
  if(axis.dot(anchor.axis)<.8)continue;
  const at=anchor.point.clone().sub(a).dot(t)/t.lengthSq();
  if(at< -1e-6||at>1+1e-6)continue;
  const foot=a.clone().lerp(b,at);
  if(foot.distanceTo(anchor.point)>.0001)continue;
  const point=auto?a.clone().lerp(b,.5):anchor.point;
  const score=Math.abs(.5-at);
  if(best&&score>=best.score-1e-8)continue;
  const edge=outerDistance(plan.rim,point,axis);
  if(!Number.isFinite(edge))continue;
  best={point,axis,edge,wall:0,yaw:Math.atan2(axis.x,axis.y),score,
   seat:{index:i,length,available:Math.max(0,length*(auto?1:2*Math.min(at,1-at)))}};
 }
 return best;
}

// A wide assembly keeps the selected door leaf. Its right-hand pane is
// independent of the leaf and the visible jambs are cut against real faces.
export function fitEntrance(anchor,options,stock,faces,materials,porch,faceted){
 const {system}=stock,width=options.openingWidth??1.04;
 const margin=(stock.width??95)/1000,depth=(stock.depth??45)/1000;
 const adaptive=(system==='tria'||system==='zome')&&faces.length>0;
 const allowance=options.canopy&&options.canopyWidth!=null?options.canopyWidth-width-2*margin:Infinity;
 const hexaBay=system==='hexa'&&faces.length>0;
 const wide=(hexaBay||adaptive||stock.firstFloor||(stock.skirtHeight??0)>.8)&&!faceted&&(hexaBay||!porch)&&options.leaf!=='open'&&allowance>=.2;
 // Use a single lower facet whenever both jambs and useful glazing fit.
 const spare=(anchor.seat?.available??0)-width-2*margin-.002;
 const sizes=wide?[Math.min(.42,allowance,spare>=.2?spare:Infinity),.2,0]:[0];
 for(const side of new Set(sizes)){
  const settings={...options,openingWidth:width+side,preferNodes:hexaBay&&side>0&&!stock.firstFloor&&stock.skirtHeight<=.8&&options.canopyWidth==null};
  const cut=aperture(anchor,faceted,0,settings),outer=aperture(anchor,faceted,margin,settings);
  let edges=faces.length?reveals(faces,cut):[];
  if(faces.length&&(!edges||!reveals(faces,outer))){
   if(!fitApertureDepth(faces,cut,outer,depth))continue;
   edges=reveals(faces,cut);
  }
  if(!edges)continue;
  if(side&&porch&&hexaBay){
   // A sidelight can extend along one facade bay. Across the re-entrant
   // junction between domes it would carry the flat canopy through a rib.
   const seats=new Set(edges.map(edge=>edge.faceKey));
   if(new Set(faces.filter(face=>seats.has(face.faceKey)).map(face=>face.id)).size>1)continue;
  }
  const depths=edges.flatMap(({a,b})=>[a[2],b[2]]);
  const seat=depths.length?T.MathUtils.clamp((Math.min(...depths)+Math.max(...depths))/2,-.36,.16):0;
  // Keep the back face of a straight jamb outside the projecting wall
  // band. A seat halfway between the sill and head cuts through the band.
  // The outside corner of the collar can project past the clear jamb
  // where two domes meet. Seat the door beyond both boundaries.
  const outerEdges=faces.length?reveals(faces,outer):[];
  const outerZ=Math.max(...(outerEdges??[]).flatMap(({a,b})=>[a[2],b[2]]));
  const flush=depths.length?Math.max(...depths,outerZ)+depth:seat;
  const front=porch?Math.max(options.porchDepth??.5,seat+.48,...depths.map(z=>z+.21)):adaptive?depth:flush;
  const canopy=options.canopy?buildCanopy(faces,cut,front,system??'hexa',materials,porch,options.canopyRun??.4,stock,settings):null;
  if(side&&options.canopy&&!canopy)continue;
  const band=faces.length?portalGeometry(faces,cut,outer,depth):null;
  if(faces.length&&!band){
   for(const node of [canopy?.roof,canopy?.frame])node?.traverse(o=>o.geometry?.dispose());
   continue;
  }
  return {cut,outer,edges,front,band,canopy,side,projecting:outerZ>Math.max(...depths)+depth};
 }
 return null;
}
