import {component} from './model-details.js';
import * as T from 'three';
import {deckTop, contains} from './deck.js';
import {entryAnchor, headings, outerDistance} from './entry-preview.js';

const chairOffset=.86, halfWidth=chairOffset+.51, halfDepth=.6;

// Test the padded footprint as a whole: a concave rim may cross between two valid corners.
function crossesBoundary(ring, centre, right, forward){
 const local=ring.map(p=>{
  const d=p.clone().sub(centre);
  return new T.Vector2(d.dot(right),d.dot(forward));
 });
 const area=new T.Box2(new T.Vector2(-halfWidth,-halfDepth),new T.Vector2(halfWidth,halfDepth));
 return local.some((a,i)=>{
  if(area.containsPoint(a))return true;
  const b=local[(i+1)%local.length];
  for(const sign of [-1,1]){
   const tx=(sign*halfWidth-a.x)/(b.x-a.x),ty=(sign*halfDepth-a.y)/(b.y-a.y);
   if(tx>=0&&tx<=1&&Math.abs(a.y+tx*(b.y-a.y))<=halfDepth)return true;
   if(ty>=0&&ty<=1&&Math.abs(a.x+ty*(b.x-a.x))<=halfWidth)return true;
  }
  return false;
 });
}

export function furniturePlacement(plans,options){
 if(!options?.furniture)return null;
 const side=headings[options.furnitureSide]??0, yaw=side+T.MathUtils.degToRad(options.furnitureAngle??0);
 const normal=a=>new T.Vector2(Math.sin(a),Math.cos(a));
 const outward=normal(side),along=normal(side+Math.PI/2),right=normal(yaw+Math.PI/2),forward=normal(yaw);
 const entry=entryAnchor(plans,options);
 function available(plan,centre){
  if(!contains(plan.rim,centre)||crossesBoundary(plan.rim,centre,right,forward))return false;
  if(plans.some(p=>contains(p.ring,centre)||crossesBoundary(p.ring,centre,right,forward)))return false;
  if(!entry)return true;
  // Leave the entire approach clear from the threshold to the outside of the deck.
  const extent=dir=>halfWidth*Math.abs(dir.dot(right))+halfDepth*Math.abs(dir.dot(forward));
  const across=normal(entry.yaw+Math.PI/2),d=centre.clone().sub(entry.point);
  return d.dot(entry.axis)+extent(entry.axis)<-.3 ||
    Math.abs(d.dot(across))>Math.max(.92,(options.rampWidth??1.2)/2+.15)+extent(across);
 }
 for(const plan of plans)for(const origin of plan.centres){
  const reach=Math.max(...plan.rim.map(p=>Math.abs(p.clone().sub(origin).dot(along))));
  for(let offset=0;offset<=reach;offset+=.2)for(const sign of offset?[1,-1]:[1]){
   const start=origin.clone().addScaledVector(along,sign*offset);
   const inner=outerDistance(plan.ring,start,outward),outer=outerDistance(plan.rim,start,outward);
   if(!Number.isFinite(inner)||outer-inner<2*halfDepth)continue;
   for(let delta=0;delta<=(outer-inner)/2-halfDepth;delta+=.15)for(const direction of delta?[1,-1]:[1]){
    const centre=start.clone().addScaledVector(outward,(inner+outer)/2+direction*delta);
    if(available(plan,centre))return {centre,yaw};
   }
  }
 }
 return null;
}

export function buildFurniture(plans,options,materials){
 const placement=furniturePlacement(plans,options);
 if(!placement)return null;
 const group=new T.Group();
 group.position.set(placement.centre.x,deckTop,placement.centre.y);
 group.rotation.y=placement.yaw;
 const {beam,steel,cushion=beam}=materials;
 const batches=new Map();
 function box(material,x,y,z,w,h,d,pitch=0){
  const matrix=new T.Matrix4().makeRotationX(pitch).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
  if(!batches.has(material))batches.set(material,[]);
  batches.get(material).push(placementMatrix.clone().multiply(matrix));
 }
 const placementMatrix=new T.Matrix4();
 for(const sign of [-1,1]){
  placementMatrix.makeRotationY(-sign*.18).setPosition(sign*chairOffset,0,0);
  for(const s of [-1,1]){
   for(const z of [-.30,.30])box(steel,s*.33,.29,z,.036,.58,.036);
   box(beam,s*.33,.6,0,.065,.044,.76);
   box(steel,s*.33,.312,0,.038,.045,.72);
  }
  box(beam,0,.33,0,.65,.045,.7);
  box(cushion,0,.41,.035,.61,.12,.62);
  box(cushion,0,.65,-.306,.61,.49,.108,-.16);
  box(beam,0,.692,-.378,.68,.055,.045,-.16);
 }
 for(const [material,matrices] of batches){
  const mesh=new T.InstancedMesh(component(material===cushion?'upholstery':'stock'),material,matrices.length);
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 }
 for(const [radius,height,y,material] of [[.28,.045,.45,beam],[.032,.41,.225,steel],[.19,.028,.014,steel]]){
  const part=new T.Mesh(component(radius>.1?'table':'barrel',radius,height,radius),material);
  part.position.y=y;part.castShadow=part.receiveShadow=true;group.add(part);
 }
 return group;
}
