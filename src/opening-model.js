import {referenceLining,liningArea} from './entry-lining.js';
import {liningFaces} from './panel-lining.js';
import {faceArea} from './space-daylight.js';
import {revealDepth} from './entry-cut.js';
import {portalCells} from './frame-audit.js';
import {fitRevealPanels} from './reveal-fit.js';
import {fitEntryTimber} from './entry-joinery.js';
import {contours} from './composition.js';
import {Vector3,Matrix4} from 'three';
import {add,sub,mul,dist,dot,mag,cross,unit,mean} from './geometry.js';
import {solidMeasure} from './timber.js';

const eps=1e-8;
function clip(poly,f){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],u=f(a),v=f(b);
  if(u>=-eps)out.push(a);
  if(u>eps&&v< -eps||u< -eps&&v>eps)out.push(add(a,mul(sub(b,a),u/(u-v))));
 }
 return out.length>=3&&out.some((p,i)=>mag(cross(sub(p,out[0]),sub(out[(i+1)%out.length],out[0])))>1e-12)?out:[];
}
// A plane through a convex timber cell adds a closed, outward-facing end.
function half(body,f){
 const faces=body.map(p=>clip(p,f)).filter(p=>p.length);
 const points=[];
 for(const p of faces.flat())if(Math.abs(f(p))<eps&&!points.some(q=>dist(p,q)<eps))points.push(p);
 if(points.length>=3){
  const origin=mean(points),n=unit([[1,0,0],[0,1,0],[0,0,1]].map(p=>f([0,0,0])-f(p)));
  const x=unit(sub(points[0],origin)),y=cross(n,x);
  const angle=p=>Math.atan2(dot(sub(p,origin),y),dot(sub(p,origin),x));
  faces.push(points.sort((p,q)=>angle(p)-angle(q)));
 }
 return faces;
}
function subtract(body,planes,solid){
 const result=[];
 if(planes.some(f=>body.every(face=>face.every(p=>f(p)<=eps))))return [body];
 let rest=body;
 for(const f of planes){
  if(rest.every(face=>face.every(p=>f(p)>=-eps)))continue;
  if(rest.every(face=>face.every(p=>f(p)<=eps)))return [body];
  const slice=fn=>solid?half(rest,fn):rest.map(p=>clip(p,fn)).filter(p=>p.length);
  const outside=slice(p=>-f(p));
  if(outside.length)result.push(outside);
  rest=slice(f);
  if(!rest.length)return [body];
 }
 return result;
}
const planes=cut=>cut.planes.map(f=>p=>f(cut.local(p)));
// Match the room-facing triangles in ExteriorStage before they are clipped
// for the entry. Offsetting already cut faces would change their mitres.
export function linerArea(model,glassCells,opening){
 const cut=opening?.cut&&planes(opening.cut);
 let total=opening?.takeoff?.liningArea??0;
 for(const {bottom,faceKey,p} of liningFaces(model.faces)){
  if(bottom||glassCells.has(faceKey))continue;
  if(!cut){total+=faceArea(p);continue}
  for(let i=2;i<p.length;i++){
   const triangle=[p[0],p[i-1],p[i]];
   for(const body of subtract([triangle],cut,false))for(const poly of body)total+=faceArea(poly);
  }
 }
 return total;
}

function triangles(mesh,matrix){
 const {index,attributes:{position}}=mesh.geometry,faces=[];
 for(let i=0;i<(index?.count??position.count);i+=3){
  const face=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(matrix).toArray());
  if(mag(cross(sub(face[1],face[0]),sub(face[2],face[0])))>1e-11)faces.push(face);
 }
 return faces;
}
// The stair lives outside the portal timber inventory. Read the actual
// preview boxes in entry coordinates, retaining flat quads for SketchUp.
function stairAssembly(entry){
 const {approach,swing}=entry.userData;
 if(approach?.type!=='stairs'||!approach.parts?.length)return;
 const {type,width,offset,start,rise,rises,tread,run}=approach;
 const parts=approach.parts.map(({kind,step,node,outline,height:cutHeight},index)=>{
  const size=node.geometry.parameters;
  const height=cutHeight??size.height;
  const span=k=>Math.max(...outline.map(p=>p[k]))-Math.min(...outline.map(p=>p[k]));
  const width=outline?span(0):size.width,depth=outline?span(1):size.depth;
  node.updateMatrix();
  const matrix=new Matrix4().multiplyMatrices(entry.matrix,node.matrix);
  const points=outline??[[-width/2,-depth/2],[-width/2,depth/2],[width/2,depth/2],[width/2,-depth/2]];
  const ring=y=>points.map(([x,z])=>new Vector3(x,y,z).applyMatrix4(matrix).toArray());
  const p=ring(outline?height:height/2),base=ring(outline?0:-height/2);
  const surfaces=[p,base.toReversed(),...p.map((a,i)=>{
   const j=(i+1)%p.length;
   return [p[j],a,base[i],base[j]];
  })];
  return {id:'ЛС-'+(index+1),kind,step,name:node.name,width,height,depth,
   top:p[0][1],bottom:base[0][1],p,surfaces};
 });
 const hinge=swing?{pivot:swing.pivot.position.clone().applyMatrix4(entry.matrix).toArray(),width:swing.width}:null;
 return {type,width,offset,start,rise,rises,tread,run,parts,hinge};
}

const cache=new WeakMap();
export function withOpening(model,entry){
 if(!entry?.userData.portal)return model;
 if(cache.get(entry)?.source===model)return cache.get(entry);
 const {cut,railCut,portal,projection,seat}=entry.userData;
 const inner=planes(cut),outer=planes(railCut),changed=[],rails=[],faces=[];
 let next=model.rails.rails.length;
 for(const rail of model.rails.rails){
  if(!rail.solid.valid){rails.push(rail);continue}
  const pieces=rail.solid.pieces.flatMap(p=>subtract(p,outer,true));
  if(pieces.length===rail.solid.pieces.length&&pieces.every((p,i)=>p===rail.solid.pieces[i])){rails.push(rail);continue}
  const parts=[];
  for(const piece of pieces){
   if(solidMeasure(piece).volume<1e-11)continue;
   const axis=rail.frame.u,ts=piece.flat().map(p=>dot(sub(p,rail.a),axis)),lo=Math.min(...ts),hi=Math.max(...ts);
   const id=parts.length?next++:rail.index;
   parts.push({...rail,index:id,original:rail.index,a:add(rail.a,mul(axis,lo)),b:add(rail.a,mul(axis,hi)),bundle:null,pieceLengths:null,
    stockLength:(hi-lo)*1000,solid:{valid:true,pieces:[piece],surfaces:piece,endAPlanes:[],endBPlanes:[]},
    issues:['opening'],clashes:[],noContact:0});
  }
  changed.push({index:rail.index,parts});rails.push(...parts);
 }
 let area=0;
 for(const face of model.faces){
  const {p,faceKey}=face;
  if(face.bottom){faces.push(face);continue}
  const fragments=[];
  let touched=false;
  for(let i=1;i<p.length-1;i++){
   const body=[[p[0],p[i],p[i+1]]],out=subtract(body,inner,false);
   if(out[0]!==body)touched=true;
   fragments.push(...out.flat());
  }
  const replacement=cut.replacements?.get(faceKey);
  const polygons=replacement?[replacement.p]:touched?fragments:[p];
  for(const poly of polygons){
   faces.push({...face,p:poly,kind:touched?'cut':face.kind,hd6Type:replacement?.type??(touched?undefined:face.hd6Type)});
   for(let j=2;j<poly.length;j++)area+=mag(cross(sub(poly[j-1],poly[0]),sub(poly[j],poly[0])))/2;
  }
 }
 const edges=contours(faces),length=edges.reduce((sum,e)=>sum+dist(e.a,e.b),0);
 entry.updateMatrix();portal.updateMatrix();
 const members=[],skins=[];
 function walk(node,parent){
  node.updateMatrix();
  const matrix=new Matrix4().multiplyMatrices(parent,node.matrix);
  if(node.isMesh){
   const strip=node.userData.strip;
   const world=faces=>faces.map(f=>f.map(p=>new Vector3(...p).applyMatrix4(matrix).toArray()));
   const surfaces=strip?world(strip.faces):triangles(node,matrix);
   const axes=strip?strip.axes.map(a=>new Vector3(...a).transformDirection(matrix).toArray()):
    [2,0,1].map(i=>new Vector3().setFromMatrixColumn(matrix,i).normalize().toArray());
   node.userData.frameIndex=-(members.length+1);
   if(strip){
    const [length,width,height]=axes.map(axis=>{
     const ts=surfaces.flat().map(p=>dot(p,axis));return Math.max(...ts)-Math.min(...ts);
    });
    const pieces=strip.pieces.map(world),measures=pieces.map(solidMeasure);
    const volume=measures.reduce((sum,q)=>sum+q.volume,0);
    const center=measures.reduce((sum,q)=>add(sum,mul(q.center,q.volume/volume)),[0,0,0]);
    members.push({name:node.name,axes,surfaces,pieces,length,width,height,portalSide:strip.side,volume,center});
   }else{
    const {width,height,depth}=node.geometry.parameters;
    members.push({name:node.name||'Вход '+(members.length+1),axes,surfaces,width,height,length:depth,...solidMeasure(surfaces)});
   }
  }
  for(const child of node.children)walk(child,matrix);
 }
 walk(portal,new Matrix4());

 for(const node of entry.userData.shellMeshes){
  node.updateMatrix();skins.push(triangles(node,new Matrix4().multiplyMatrices(entry.matrix,node.matrix)));
 }
 const canopyIndex=entry.userData.shellMeshes.indexOf(entry.userData.canopyMesh);
 fitEntryTimber(members,rails,cut,half,subtract,clip,faces,skins[canopyIndex]);
 const fillings=(entry.userData.fillings??[]).map(({node,name,material})=>{
  node.updateMatrix();
  const surfaces=triangles(node,new Matrix4().multiplyMatrices(entry.matrix,node.matrix));
  const shape=node.geometry.parameters?.shapes;
  const pieces=shape?.holes?.length?portalCells(surfaces,cut.local):undefined;
  return {name,material,surfaces,pieces};
 });
 const grossReveals=entry.userData.reveals?.panels??[];
 const returns=revealDepth(model.faces,liningFaces(model.faces),cut);
 const inside=entry.userData.reference?referenceLining(grossReveals,seat,returns,entry.userData.thresholdSpan,entry.userData.postWidth):{panels:[],parts:[],seams:[]};
 const fitted=fitRevealPanels(entry,members,rails,fillings,subtract,clip,inside);
 if(fitted){
  const index=entry.userData.shellMeshes.findIndex(mesh=>mesh!==entry.userData.canopyMesh);
  skins[index]=triangles(entry.userData.shellMeshes[index],entry.matrix);
 }
 const opening={vestibuleFloor:entry.userData.vestibuleFloor,thresholdSpan:entry.userData.thresholdSpan,facadeSeat:entry.userData.facadeSeat,excludedCells:[...(entry.userData.entryCells??[])],cut,seat,projection,changed,members,skins,fillings,leaf:entry.userData.leaf,reference:entry.userData.reference,dimensions:entry.userData.dimensions,panels:{
  grossReveals,
  finish:entry.userData.reveals?.finish??[],
  reveals:entry.userData.reveals?.panels??[],
  canopy:entry.userData.roof?.panels??[]
 }};
 opening.approach=stairAssembly(entry);
 opening.lining={matrix:entry.matrix.clone(),returns,...inside};
 const panels=opening.panels.reveals;
 if(opening.reference){
  for(const [prefix,list] of [['Н',panels],['ВН',inside.parts]]){
   list.forEach((p,i)=>{p.mark=prefix+String(i+1).padStart(2,'0')});
  }
 }
 opening.takeoff={
  sheetArea:inside.parts.reduce((sum,p)=>sum+p.area,0),
  finishArea:opening.panels.finish.reduce((sum,p)=>sum+p.area,0),
  skinArea:panels.reduce((sum,p)=>sum+p.area,0),
  liningArea:liningArea(opening.lining.returns)+liningArea(inside.panels),
  frameVolume:members.reduce((sum,q)=>sum+q.volume,0),
  changedRails:changed.length,
  frameCount:members.length
 };
 const result={...model,source:model,opening,faces,edges,length,area,volume:null,rails:{...model.rails,rails}};
 cache.set(entry,result);return result;
}
