import {flatRings} from './entry-sheets.js';
import {retainTrim} from './entry-trim.js';
import {retainEave} from './canopy-soffit.js';
import {canopyBearings} from './canopy-bearings.js';
import {flatUnit,paneDepth} from './window-section.js';
import * as T from './three-runtime.js';
import {hd6Reference} from './hd6-reference.js';
import {panelSet} from './entry-panels.js';
import {entryDimensions} from './accessory-state.js';

let entry;
export function referenceEntrance(stock,options){
 const {x,y}=stock.hd6Scale??{x:1,y:1};
 return !stock.firstFloor && (stock.skirtHeight??.403)<=.8 && (stock.hd6||stock.hd6Scale) && (stock.skirtHeight??.403)+2.01681686*y>(options.openingHeight??2.16)+.05 &&
  (options.position??0)%100===0 && (options.openingWidth??1.04)<=Math.min(1.32,1.514*x-.12) &&
  options.opening!=='facet' && !(options.vestibule??(options.entry==='porch'));
}

// Transform shared shell contacts only. Door and frame sizes stay in metres.
// Changing the skirt moves their nodes, but the door still starts at the floor.
export function hd6Portal(faces,cut,stock,options={}){
 entry??=hd6Reference().entry;
 const lift=stock.skirtHeight??.403;
 const scale=stock.hd6Scale??{x:1,y:1,z:1};
 const world=([x,y,z])=>[x*scale.x,y<0?0:y*scale.y+lift,z*scale.z];
 const local=p=>cut.local(world(p));
 const panel=name=>entry.modules.find(m=>m.type===name).p.map(local);
 const [top,,,low]=panel('Д2'),foot=panel('Е2')[3],crest=panel('Г2').at(-1);
 const line=(a,b,y)=>a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]);
 const planes=[p=>p[1]+.09,p=>p[2]+1.85,p=>.85-p[2]];
 for(const sign of [-1,1]){
  planes.push(p=>line(foot,low,Math.max(lift,p[1]))-sign*p[0],
   p=>line(low,top,p[1])-sign*p[0],
   p=>crest[1]+(top[1]-crest[1])*sign*p[0]/top[0]-p[1]);
 }
 // Г and Ж retain original vertices. Preserve them as single, named polygons
 // in the bill of materials, independent of how the display triangulates them.
 const replacements=new Map();
 for(const {type,p} of entry.modules.filter(m=>/^[ГЖ]/.test(m.type))){
  const target=p.map(world);
  const matches=q=>target.some(r=>Math.hypot(...q.map((n,i)=>n-r[i]))<1e-6);
  const source=faces.find(f=>f.p.filter(matches).length===target.length);
  if(source)replacements.set(source.faceKey,{type,p:source.p.filter(matches)});
 }
 const shellCut={...cut,planes,top:crest[1],replacements,breakHeight:lift};
 // Seat both vertical jambs in front of the projecting D/E knuckle.
 // The former 15 mm setback placed the uprights through all three cassettes.
 const [head,bend]=panel('Д2').slice(1,3),base=panel('Е2')[2];
 // In elevation the sides of the head infill follow the D jambs.
 shellCut.cassetteLimit=y=>line(bend,head,y);
 const halfDepth=(stock.depth??45)/2000;
 const projection=p=>Math.hypot(1,(p[2]-bend[2])/(p[1]-bend[1]));
 const frameZ=bend[2]+halfDepth*(1+Math.max(projection(head),projection(base)))+.001;
 const front=frameZ+halfDepth+.074/2;
 // Outward face of both mirrored D posts in the transom section.
 const postNormal=new T.Vector3(0,bend[2]-head[2],head[1]-bend[1]).normalize();
 // The reference vertices describe the outside of the sheet. Project
 // the actual rectangular section onto each cassette normal and recess
 // all shared axes together, so mitres keep a common vertex.
 const halfWidth=(stock.width??95)/2000;
 let setback=0;
 for(const row of ['Д','Е','М']){
  if(row==='М'&&!lift)continue;
  const points=panel(row+'2').map(p=>new T.Vector3(...p));
  const n=new T.Triangle(...points.slice(0,3)).getNormal(new T.Vector3());
  for(let i=0;i<3;i++){
   const axis=points[i+1].clone().sub(points[i]).normalize();
   const side=new T.Vector3(0,0,1).cross(axis).normalize();
   const depth=axis.clone().cross(side);
   setback=Math.max(setback,(halfWidth*Math.abs(side.dot(n))+halfDepth*Math.abs(depth.dot(n)))/Math.abs(n.z));
  }
 }
 const behind=([x,y,z])=>[x,y,z-setback];
 const postFace=new T.Plane(postNormal,-postNormal.dot(new T.Vector3(...behind(head)))-halfDepth-.001);
 const cells=new Set(faces.filter(f=>{
  const p=f.p.map(cut.local);
  return planes.every(plane=>p.some(q=>plane(q)>-1e-6));
 }).map(f=>f.faceKey));
 const inserts=[],ribs=[],corners=[];
 const extra=Math.max(0,lift-.403);
 const lower=p=>[p[0],p[1]-extra,p[2]];
 // The cover shows a left-hand leaf, a fixed sidelight and a sloping transom.
 // Their frame widths are a visual reconstruction, independent of the cassettes.
 const canopyLimit=options.canopy&&options.canopyWidth!=null?options.canopyWidth/2-(stock.width??95)/1000:Infinity;
 const limit=Math.min(panel('Е2')[2][0]-.028,canopyLimit);
 const offset=2*(limit-cut.half)>.16?cut.half-limit:0;
 const left=offset-cut.half,right=offset?limit:cut.half;
 // The foot of each folded return is wider than the door box.
 shellCut.starterSpan=[panel('Е1')[2][0],panel('Е2')[2][0]];
 for(const suffix of ['1','2']){
  const sign=suffix==='1'?-1:1;
  for(const kind of ['Д','Е','М']){
   const p=panel(kind+suffix);
   if(kind==='М'&&lift===0)continue;
   inserts.push({kind:kind+suffix,p});
   // The existing shell carries the outside edge.
   const label='Кассета '+kind+suffix;
   const [a,b,c,d]=p.map(behind);
   ribs.push([a,b,label+' · верх'],[b,c,label+' · стойка'],[c,d,label+' · низ']);
  }
  const [,head,bend]=panel('Д'+suffix),base=panel('Е'+suffix)[2];
  const jamb=[[base[0],0,base[2]],base,bend,head];
  const at=y=>[sign<0?left:right,Math.min(y,cut.height),front];
  for(let i=1;i<jamb.length;i++){
   const a=jamb[i-1],b=jamb[i];
   if(b[1]-a[1]<1e-8)continue;
   const row=['М','Е','Д'][i-1];
   const rings=flatRings([a,b,at(b[1]),at(a[1])]);
   rings.forEach((p,j)=>inserts.push({kind:'Откос '+row+suffix+(rings.length>1?' · '+(j+1):''),p,left:sign<0}));
  }
  corners.push([head,at(head[1])]);
  const hand=sign<0?'левая':'правая';
  // Keep the backing in the pocket between the jamb and its inner liner.
  const postAt=y=>[at(y)[0]-sign*halfDepth,at(y)[1],front-.037-halfWidth];
  ribs.push([lower(head),postAt(head[1]),'Связь входа · '+hand],[postAt(0),postAt(head[1]),'Стойка входа · '+hand,2*halfDepth,2*halfWidth]);
 }
 const [[a,b],[c,d]]=corners;
 inserts.push({kind:'Над фрамугой',p:[a,crest,c]});
 // Keep the transom at its nominal elevation. A solid infill takes
 // the extra height between the glazing and the raised shell cassette.
 const ca=lower(a),cc=lower(c);
 if(extra>1e-8){
  inserts.push({kind:'Добор над фрамугой',p:[ca,cc,c,a]});
  // The head moves with the shell, while the window stays above the door.
  // The gap between each old cheek and the lowered glass is triangular.
  inserts.push({kind:'Щека фрамуги 1',p:[a,ca,b]},{kind:'Щека фрамуги 2',p:[c,cc,d]});
  ribs.push([ca,cc,'Фрамуга · опора добора']);
  if(extra>(stock.width??95)/1000){
   ribs.push([ca,a,'Добор · левая стойка'],[cc,c,'Добор · правая стойка']);
  }
 }
 // The transom must clear the side posts of the raised cassettes.
 // Move both ends of each rebate equally to preserve the glazing slope.
 const rebate=(stock.width??95)/2000;
 const inset=p=>[p[0]-Math.sign(p[0])*rebate,p[1],p[2]];
 const windows=[{name:'Фрамуга',p:[b,d,cc,ca].map(inset)}];
 if(offset){
  const divider=offset+cut.half;
  windows.push({name:'Боковое окно',p:[[divider,0,front],[right,0,front],d,[divider,cut.height,front]]});

 }
 ribs.push([a,c,'Фрамуга · верхняя перемычка']);
 for(const {kind,p,left} of inserts)if(left??(kind.endsWith('1')||kind==='Над фрамугой'))p.reverse();
 const portal=new T.Group();
 return {shellCut,front,postFace,cells,portal,inserts,ribs,local,offset,windows,extra,wall:faces.flatMap(f=>f.p.slice(2).map((v,i)=>[f.p[0],f.p[i+1],v].map(p=>new T.Vector3(...cut.local(p)))))};
}

export function hd6Canopy(reference,materials,member,options,stock){
 const {local,front}=reference,parts=panelSet(materials.profile??materials.trim??materials.steel);
 const [left,right]=entry.canopy[2].p.slice(1);
 const required=reference.shellCut.half+(stock.width??95)/1000;
 const half=options.canopyWidth==null?T.MathUtils.clamp(Math.abs(local(right)[0]),required,entryDimensions.canopyWidth.max/2):options.canopyWidth/2;
 if(half<required-1e-8)return null;
 // A side window moves the leaf away from the dome axis. Leave the ridge
 // fixed and slide only the front edge far enough to cover the framed leaf.
 const centre=T.MathUtils.clamp(0,reference.offset+required-half,reference.offset-required+half);
 const {min,max}=entryDimensions.canopyRun;
 const projection=options.canopyRun??T.MathUtils.clamp(local(right)[2]-front,min,max);
 const positions=[],used=new Set(),contacts=new Set();
 const facets=entry.canopy.map(({type,p})=>({type,tri:p.map(q=>{
   const v=new T.Vector3(...local(q));
   // Preserve the five shell contacts. Only the two front tips can move.
   if(q===left||q===right){v.x=centre+(q===left?-half:half);v.z=front+projection;v.y-=reference.extra}
   else contacts.add(v);
   return v;
  })}));
 const plates=[];
 const bearing=canopyBearings(facets.map(f=>f.tri),reference.wall,0,stock);
 for(const {type,tri} of facets){
  if(new T.Triangle(...tri).getNormal(new T.Vector3()).y<0)tri.reverse();
  parts.add(type,...tri);
  for(const [i,a] of tri.entries()){
   positions.push(...a);
   const b=tri[(i+1)%3],key=[a.toArray().join(),b.toArray().join()].sort().join('/');
   if(used.has(key))continue;
   used.add(key);
   const eave=q=>Math.abs(q.z-front-projection)<1e-6;
   const name=eave(a)&&eave(b)?'лобовая рейка':!eave(a)&&!eave(b)?'примыкание':'скат';
   const seat=q=>bearing(q).toArray();
   const start=seat(a),end=seat(b);
   member(start,end,'Козырёк '+type+' · '+name);
   if(name==='примыкание')plates.push(new T.Line3(new T.Vector3(...start),new T.Vector3(...end)));
  }
 }
 // Carry the eave timber back to the transom even when the dome is
 // scaled independently of the door stock.
 const head=reference.ribs.find(r=>r[2]==='Фрамуга · верхняя перемычка');
 for(const anchor of head.slice(0,2)){
  const start=new T.Vector3(...anchor);
  const candidates=plates.map(line=>line.closestPointToPoint(start,true,new T.Vector3()));
  const end=candidates.sort((a,b)=>a.distanceToSquared(start)-b.distanceToSquared(start))[0];
  if(end.distanceTo(start)>(stock.depth??45)/1000)member(anchor,end.toArray(),'Козырёк · опора на фрамугу');
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 const roof=new T.Mesh(geometry,materials.skin??materials.lining??materials.steel);
 roof.castShadow=roof.receiveShadow=true;
 const schedule=parts.finish(roof,contacts);
 retainEave(roof,facets,reference.wall,stock,materials);
 return {roof,schedule,cells:reference.cells,width:half*2,projection};
}

// Split each planar opening into glazing and four border strips without
// a second opaque skin behind the glass.
export function hd6Windows(ref,mesh,materials){
 const parts=[];
 function add(points,material,name){
  const geometry=flatUnit(points,material==='glass'?paneDepth:.052);
  const pos=geometry.attributes.position,uv=[];
  for(let i=0;i<pos.count;i++)uv.push(pos.getX(i),pos.getY(i));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const node=mesh(geometry,material==='glass'?materials.glass:(materials.frameWood??materials.trim),0,0,0);
  parts.push({node,name,material});
 }
 for(const {name,p} of ref.windows){
  const outer=p.map(q=>new T.Vector3(...q));
  const normal=new T.Triangle(...outer.slice(0,3)).getNormal(new T.Vector3());
  if(normal.y<0)normal.negate();
  // The frame sits on the exposed upper face of the transom rails.
  for(const point of outer)point.addScaledVector(normal,(ref.frameWidth??.095)/2+.052/2);
  // The head rail also carries the neighbouring shell panels. Seat the
  // transom within its face, leaving the outboard half for the shell joint.
  for(const [top,bottom] of [[2,1],[3,0]]){
   const along=outer[bottom].clone().sub(outer[top]).normalize();
   outer[top].addScaledVector(along,(ref.frameWidth??.095)/2);
  }
  // Extrude the actual yz profiles across the head and the two rebates.
  const [left,right]=outer,rebate=ref.frameWidth/2;
  function profile(points,x,width,label,sign=0){
   if(points.length<3)return;
   const shape=new T.Shape(points.map(q=>new T.Vector2(-q.z,q.y)));
   const g=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false}).rotateY(Math.PI/2);
   const {position,uv}=g.attributes;
   // The window flares out towards the crown. Shear each strip along
   // the slope, preserving both its width and the cut against the post.
   const slope=outer[3].clone().sub(left),flare=-slope.x;
   slope.x=0;
   const point=new T.Vector3();
   for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i).sub(left);
    position.setX(i,position.getX(i)+sign*flare*point.dot(slope)/slope.lengthSq());
    uv.setXY(i,position.getX(i)*.59,position.getY(i)*2.4);
   }
   g.computeVertexNormals();
   const node=mesh(g,materials.frameWood??materials.trim,x,0,0);
   parts.push({node,name:name+' · '+label,material:'wood'});
  }
  const base=new T.Vector3(...p[0]);
  const at=(i,sign)=>outer[i].clone().addScaledVector(normal,sign*.026);
  profile([base,base.clone().add(new T.Vector3(0,0,.037)),at(0,1)],
   left.x-rebate,right.x-left.x+2*rebate,'примыкание');
  // A raised cassette can cut across the end of the sloped trim.
  const strip=[at(0,-1),at(0,1),at(3,1),at(3,-1)];
  const fitted=strip.flatMap((a,i)=>{
   const b=strip[(i+1)%4],u=ref.postFace.distanceToPoint(a),v=ref.postFace.distanceToPoint(b);
   const points=u>=0?[a]:[];
   if(u*v<0)points.push(a.clone().lerp(b,u/(u-v)));
   return points;
  });
  profile(fitted,left.x-rebate,rebate,'боковой добор 1',-1);
  profile(fitted,right.x,rebate,'боковой добор 2',1);
  const inner=outer.map((q,i)=>{
   const inset=j=>outer[(i+j)%4].clone().sub(q).normalize().multiplyScalar(.042);
   return q.clone().add(inset(1)).add(inset(3));
  });
  add(inner,'glass',name);
  retainTrim(parts.at(-1).node,ref,outer,normal,materials);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   add([outer[i],outer[j],inner[j],inner[i]],'wood',name+' · рама '+(i+1));
  }
 }
 return parts;
}
