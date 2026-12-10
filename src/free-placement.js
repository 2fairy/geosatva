// Rigid placement in metres. The selected ground edges touch at zero travel.
import {add,sub,mul,dot,unit,mean} from './geometry.js';
import {ports} from './docking.js';

const eps=1e-8,rad=Math.PI/180;
const horizontal=n=>unit([n[0],0,n[2]]);
const heading=n=>Math.atan2(n[2],n[0]);
const groundCenter=face=>mean(face.p.filter(p=>Math.abs(p[1])<eps));
function facingPort(local,direction){
 return ports(local).reduce((best,face)=>
  dot(horizontal(face.n),direction)>dot(horizontal(best.n),direction)+eps?face:best)
}
function rotate(local,turn){
 return {...local,topAnchor:local.topAnchor&&turn(local.topAnchor),floor:local.floor.map(turn),
  faces:local.faces.map(f=>({...f,n:turn(f.n),p:f.p.map(turn)})),
  intrinsicAxes:(local.intrinsicAxes??[[1,0,0],[0,0,1]]).map(turn)}
}
function turnBy(angle){
 const cos=Math.cos(angle),sin=Math.sin(angle);
 return ([x,y,z])=>[cos*x-sin*z,y,sin*x+cos*z]
}
const travel=v=>Number.isFinite(v)?v:0;

export function placeFreeSide(parent,part,bearing=0){
 const theta=bearing*rad,normal=[Math.cos(theta),0,Math.sin(theta)],tangent=[-normal[2],0,normal[0]];
 const parentPort=facingPort(parent.local,normal),portalNormal=horizontal(parentPort.n);
 const against=mul(portalNormal,-1),childPort=facingPort(part.local,against);
 // Circular and elliptical systems keep their axes aligned when the grid changes.
 const axial=part.local.system!=null;
 const turn=turnBy(part.fixedYaw??(axial?0:heading(against)-heading(childPort.n)));
 const anchor=add([parent.x,parent.y,parent.z],groundCenter(parentPort));
 let nominal=sub(anchor,turn(groundCenter(childPort)));
 if(axial){
  const reach=ring=>Math.max(...ring.map(p=>dot(p,normal)));
  const span=reach(parent.local.floor)+reach(part.local.floor.map(turn));
  nominal=add([parent.x,parent.y,parent.z],mul(normal,span));
 }
 const depth=travel(part.depth),offset=travel(part.offset);
 const [x,y,z]=add([travel(part.shiftX),0,travel(part.shiftZ)],add(nominal,add(mul(normal,-depth),mul(tangent,offset))));
 return {...part,local:rotate(part.local,turn),x,y,z,joint:'free',actualBearing:heading(portalNormal)/rad,
  link:{parent:parent.id,child:part.id,parentFace:parentPort.i,childFace:childPort.i,
   bearing,normal,tangent,portalNormal,anchor,nominal,depth,offset}}
}

export function placeFreeTop(parent,part,bearing=0){
 const normal=[0,1,0],turn=turnBy(bearing*rad),tangent=turn([1,0,0]);
 const roof=parent.local.crownSlope?.faceIndex??parent.local.faces.reduce((best,f,i,faces)=>f.n[1]>faces[best].n[1]+eps?i:best,0);
 const face=parent.local.faces[roof],childPort=facingPort(part.local,[-1,0,0]);
 const anchor=add([parent.x,parent.y,parent.z],part.fitSeat?mean(face.p):parent.local.topAnchor??mean(face.p));
 const topY=Math.max(...parent.local.faces.flatMap(f=>f.p.map(p=>p[1])));
 const nominal=[anchor[0],parent.y+topY+.15,anchor[2]];
 const requestedDepth=travel(part.depth),depth=Math.min(requestedDepth,nominal[1]),offset=travel(part.offset);
 const [x,y,z]=add([travel(part.shiftX),0,travel(part.shiftZ)],add(nominal,add(mul(normal,-depth),mul(tangent,offset))));
 return {...part,local:rotate(part.local,turn),x,y,z,joint:'free',actualBearing:bearing,
  link:{parent:parent.id,child:part.id,parentFace:roof,childFace:childPort.i,
   bearing,normal,tangent,portalNormal:face.n,anchor,nominal,depth,requestedDepth,offset,floorLimited:depth<requestedDepth}}
}
