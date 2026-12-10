import {flatUnit,paneDepth} from './window-section.js';
import * as T from 'three';
import {hd6Reference} from './hd6-reference.js';
import {panelSet} from './entry-panels.js';
import {entryDimensions} from './accessory-state.js';

let entry;
export function referenceEntrance(stock,options){
 const {x,y}=stock.hd6Scale??{x:1,y:1};
 return (stock.hd6||stock.hd6Scale) && (stock.skirtHeight??.403)+2.01681686*y>(options.openingHeight??2.16)+.05 &&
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
 const shellCut={...cut,planes,top:crest[1],replacements};
 // Seat both vertical jambs in front of the projecting D/E knuckle.
 // The former 15 mm setback placed the uprights through all three cassettes.
 const [head,bend]=panel('Д2').slice(1,3),base=panel('Е2')[2];
 const halfDepth=(stock.depth??45)/2000;
 const projection=p=>Math.hypot(1,(p[2]-bend[2])/(p[1]-bend[1]));
 const front=bend[2]+halfDepth*(1+Math.max(projection(head),projection(base)))+.001;
 const cells=new Set(faces.filter(f=>{
  const p=f.p.map(cut.local);
  return planes.every(plane=>p.some(q=>plane(q)>-1e-6));
 }).map(f=>f.faceKey));
 const inserts=[],ribs=[],corners=[];
 // The cover shows a left-hand leaf, a fixed sidelight and a sloping transom.
 // Their frame widths are a visual reconstruction, independent of the cassettes.
 const canopyLimit=options.canopy&&options.canopyWidth!=null?options.canopyWidth/2-(stock.width??95)/1000:Infinity;
 const limit=Math.min(panel('Е2')[2][0]-.028,canopyLimit);
 const offset=2*(limit-cut.half)>.16?cut.half-limit:0;
 const left=offset-cut.half,right=offset?limit:cut.half;
 for(const suffix of ['1','2']){
  const sign=suffix==='1'?-1:1;
  for(const kind of ['Д','Е','М']){
   const p=panel(kind+suffix);
   if(kind==='М'&&lift===0)continue;
   inserts.push({kind:kind+suffix,p});
   // The existing shell carries the outside edge.
   const label='Кассета '+kind+suffix;
   ribs.push([p[0],p[1],label+' · верх'],[p[1],p[2],label+' · стойка'],[p[2],p[3],label+' · низ']);
  }
  const [,head,bend]=panel('Д'+suffix),base=panel('Е'+suffix)[2];
  const jamb=[[base[0],0,base[2]],base,bend,head];
  const at=y=>[sign<0?left:right,Math.min(y,cut.height),front];
  for(let i=1;i<jamb.length;i++){
   const a=jamb[i-1],b=jamb[i];
   if(b[1]-a[1]<1e-8)continue;
   inserts.push({kind:'Откос '+suffix,p:[a,b,at(b[1]),at(a[1])]});
  }
  corners.push([head,at(head[1])]);
  const hand=sign<0?'левая':'правая';
  ribs.push([head,at(head[1]),'Связь входа · '+hand],[at(0),at(head[1]),'Стойка входа · '+hand]);
 }
 const [[a,b],[c,d]]=corners;
 inserts.push({kind:'Над фрамугой',p:[a,crest,c]});
 const windows=[{name:'Фрамуга',p:[b,d,c,a]}];
 if(offset){
  const divider=offset+cut.half;
  windows.push({name:'Боковое окно',p:[[divider,0,front],[right,0,front],d,[divider,cut.height,front]]});

 }
 ribs.push([a,c,'Фрамуга · верхняя перемычка']);
 for(const {kind,p} of inserts)if(kind.endsWith('1')||kind==='Над фрамугой')p.reverse();
 const portal=new T.Group();
 return {shellCut,front,cells,portal,inserts,ribs,local,offset,windows};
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
 for(const {type,p} of entry.canopy){
  const tri=p.map(q=>{
   const v=new T.Vector3(...local(q));
   // Preserve the five shell contacts. Only the two front tips can move.
   if(q===left||q===right){v.x=centre+(q===left?-half:half);v.z=front+projection}
   else contacts.add(v);
   return v;
  });
  if(new T.Triangle(...tri).getNormal(new T.Vector3()).y<0)tri.reverse();
  parts.add(type,...tri);
  for(const [i,a] of tri.entries()){
   positions.push(...a);
   const b=tri[(i+1)%3],key=[a.toArray().join(),b.toArray().join()].sort().join('/');
   if(used.has(key))continue;
   used.add(key);
   const eave=q=>Math.abs(q.z-front-projection)<1e-6;
   const name=eave(a)&&eave(b)?'лобовая рейка':!eave(a)&&!eave(b)?'примыкание':'скат';
   const seat=q=>[q.x,q.y,q.z+(eave(q)?0:(stock.depth??45)/2000)];
   member(seat(a),seat(b),'Козырёк '+type+' · '+name);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 const roof=new T.Mesh(geometry,materials.skin??materials.lining??materials.steel);
 roof.castShadow=roof.receiveShadow=true;
 const schedule=parts.finish(roof,contacts);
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
  const node=mesh(geometry,material==='glass'?materials.glass:materials.trim,0,0,0);
  parts.push({node,name,material});
 }
 for(const {name,p} of ref.windows){
  const outer=p.map(q=>new T.Vector3(...q));
  const inner=outer.map((q,i)=>{
   const inset=j=>outer[(i+j)%4].clone().sub(q).normalize().multiplyScalar(.042);
   return q.clone().add(inset(1)).add(inset(3));
  });
  add(inner,'glass',name);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   add([outer[i],outer[j],inner[j],inner[i]],'wood',name+' · рама '+(i+1));
  }
 }
 return parts;
}
