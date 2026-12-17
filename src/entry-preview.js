import {measuredRecess} from './entry-recess.js';
import {paneDepth} from './window-section.js';
import {hd6Canopy,hd6Portal,hd6Windows,referenceEntrance} from './entry-hd6.js';
import {panelSet} from './entry-panels.js';
import * as T from './three-runtime.js';
import {deckDrop,stairProfile,stairJoint,stairInfill,addRamp} from './terrace-descent.js';
export {deckDrop,stairProfile} from './terrace-descent.js';
import {deckGround,deckTop} from './deck.js';
import {perimeter,aperture} from './entry-cut.js';
import {facadeAnchor,fitEntrance} from './entry-fit.js';
import {approachOf,dimensions} from './accessory-state.js';

// Frame and facade share the same opening, independent of the door leaf.
export const headings={front:0,right:Math.PI/2,back:Math.PI,left:-Math.PI/2};
export function outerDistance(ring,origin,axis){
 let distance=-Infinity;
 for(const [i,p] of ring.entries()){
  const a=p.clone().sub(origin),b=ring[(i+1)%ring.length].clone().sub(origin);
  const x=a.cross(axis),y=b.cross(axis);
  if(x*y>1e-10||Math.abs(x-y)<1e-10)continue;
  distance=Math.max(distance,a.lerp(b,x/(x-y)).dot(axis));
 }
 return distance;
}

export function entryAnchor(plans,options){
 if(!['door','round','porch'].includes(options?.entry))return null;
 if(Number.isFinite(options.position)&&plans.length){
  const plan=plans[options.loop]??plans[0],path=perimeter(plan),at=path.length*options.position/100;
  const half=(options.openingWidth??1.04)/2;
  const point=path.point(at),tangent=path.point(at+half).sub(path.point(at-half)).normalize();
  const axis=new T.Vector2(-tangent.y,tangent.x),yaw=Math.atan2(axis.x,axis.y);
  const edge=outerDistance(plan.rim,point,axis);
  if(!Number.isFinite(edge))return null;
  return {point,yaw,axis,wall:0,edge};
 }
 const yaw=headings[options.side]??0,axis=new T.Vector2(Math.sin(yaw),Math.cos(yaw));
 const candidates=plans.flatMap(plan=>plan.centres.map(origin=>({
  origin,wall:outerDistance(plan.ring,origin,axis),edge:outerDistance(plan.rim,origin,axis)
 }))).filter(p=>Number.isFinite(p.wall)&&Number.isFinite(p.edge));
 // Prefer the outermost dome on the selected side of a multi-dome project.
 const score=p=>p.origin.dot(axis)+p.wall;
 const anchor=candidates.sort((a,b)=>score(b)-score(a))[0];
 if(!anchor)return null;
 const {origin,wall,edge}=anchor,point=origin.clone().addScaledVector(axis,wall);
 return {point,yaw,axis,wall,edge};
}

export function buildEntry(plans,options,materials,faces=[],stock={}){
 if(stock.rails)stock={...stock,width:stock.rails.settings?.width,depth:stock.rails.effectiveDepth};
 const initial=entryAnchor(plans,options);
 if(!initial)return null;
 const porch=options.vestibule??(options.entry==='porch'),faceted=options.opening==='facet';
 const leaf=options.leaf??(options.entry==='round'?'round':'glass');
 const ref=faces.length&&referenceEntrance(stock,options)&&Math.abs(initial.point.x)<1e-5&&Math.abs(initial.yaw)<1e-5?
  hd6Portal(faces,aperture(initial,faceted,0,options),stock,options):null;
 const aligned=(stock.system==='tria'||stock.system==='zome')&&faces.length?facadeAnchor(plans,initial,options,outerDistance):null;
 let anchor=aligned||initial;
 let fit=ref?null:fitEntrance(anchor,options,stock,faces,materials,porch,faceted);
 if(aligned&&(!fit||(options.canopy&&!fit.canopy))){
  const original=fitEntrance(initial,options,stock,faces,materials,porch,faceted);
  if(original&&(!fit||original.canopy)){fit=original;anchor=initial}
 }
 if(!ref&&!fit)return null;
 const {point,yaw,wall,edge}=anchor;
 const group=new T.Group();
 group.position.set(point.x,0,point.y);group.rotation.y=yaw;
 const {beam,steel=new T.MeshBasicMaterial(),boards,trim,glass=new T.MeshBasicMaterial()}=materials;
 const frameFinish=materials.frameWood??(stock.system==='zome'?(boards??beam??trim):trim);
 const mesh=(geometry,material,x,y,z)=>{
  const part=new T.Mesh(geometry,material);
  part.position.set(x,y,z);part.castShadow=part.receiveShadow=true;group.add(part);
  return part;
 };
 const box=(w,h,d,mat,x,y,z)=>{
  const geometry=new T.BoxGeometry(w,h,d);
  if(mat&&(mat===materials.frameWood||mat===materials.doorWood)){
   const {position:p,uv}=geometry.attributes;
   for(let i=0;i<p.count;i++){
    const [u,v]=h>w?[p.getY(i),p.getX(i)]:[p.getX(i),p.getY(i)];
    uv.setXY(i,u*.59+x+y*.71,(v+p.getZ(i))*2.4+y*.39);
   }
  }
  return mesh(geometry,mat,x,y,z);
 };
 const cut=ref?aperture(anchor,faceted,0,options):fit.cut;
 const {half,height,bevel}=cut;
 const edges=fit?.edges??[],front=ref?.front??fit.front;
 const doorHalf=(options.openingWidth??1.04)/2,offset=ref?.offset??-fit.side/2;
 const sidelightWidth=ref?.windows.find(p=>p.name==='Боковое окно')?.p;
 const side=ref?(sidelightWidth?sidelightWidth[1][0]-sidelightWidth[0][0]:0):fit.side;
 if(anchor.seat)group.userData.facadeSeat={...anchor.seat,single:anchor.seat.available>=fit.outer.half*2-1e-7};
 group.userData.thresholdSpan=[offset-doorHalf,offset+doorHalf+side];
 group.userData.seat=front;
 group.userData.cut=ref?.shellCut??cut;
 group.userData.reference=!!ref;
 group.userData.dimensions={width:doorHalf*2,assemblyWidth:doorHalf*2+side,sidelightWidth:side,height:cut.top,...(porch?{porchDepth:front}:{})};
 if(ref){
  ref.portal.position.copy(group.position);ref.portal.rotation.copy(group.rotation);
  Object.assign(group.userData,{railCut:ref.shellCut,entryCells:ref.cells,portal:ref.portal});
 }else if(faces.length){
  const {band,outer}=fit;
  group.userData.railCut=outer;
  group.userData.entryCells=band.cells;
  const portal=band.frame(beam);
  portal.position.copy(group.position);portal.rotation.copy(group.rotation);
  // The cut wall already carries its own interior lining. Keep the collar
  // solely in the structural group, including on oblique facets.
  group.userData.portal=portal;
 }
 // Each reveal terminates at the intersection with its own panel, including sloping roofs.
 group.userData.shellMeshes=[];
 const lining=[];
 const sideFrame=new T.Group();
 const vestibuleEdges=[];
 const facets=panelSet(materials.entryProfile??materials.profile??trim,true);
 // Construct continuous jambs and headers independently of tessellation.
 const w=(stock.width??95)/1000,d=(stock.depth??45)/1000;
 if(porch&&edges.length){
  const feet=[-half,half].map(x=>edges.flatMap(e=>[e.a,e.b]).find(p=>Math.abs(p[0]-x)<1e-6&&Math.abs(p[1])<1e-6));
  if(feet.every(Boolean)){
   const world=([x,,z])=>[point.x+x*Math.cos(yaw)+z*Math.sin(yaw),0,point.y-x*Math.sin(yaw)+z*Math.cos(yaw)];
   const [a,b]=feet;
   group.userData.vestibuleFloor=[[a,b,[half,0,front],[-half,0,front]]].map(poly=>poly.map(world));
   // A finish strip on the passage side, above the finished floor. Stop
   // at the backs of the box and sill stock, clear of the door swing.
   for(const foot of feet){
    const end=front-.074/2-d,start=foot[2],length=end-start;
    if(length>.001){
     const edge=box(.004,.072,length,trim,Math.sign(foot[0])*(half-.002),.036,(start+end)/2);
     edge.name='Тамбур · нижняя кромка';vestibuleEdges.push(edge);
    }
   }
  }
 }
 function member(a,b,name,section=w,thickness=d){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),length=u.distanceTo(v);
  if(length<.001)return;
  const part=new T.Mesh(new T.BoxGeometry(section,thickness,length),beam);
  part.name=name??'Связь входа';
  part.position.lerpVectors(u,v,.5);
  part.up.set(0,0,1);
  if(Math.abs(v.z-u.z)>.99*length)part.up.set(0,1,0);
  part.lookAt(v);
  // A floor tie bears on its lower face, not on its longitudinal axis.
  if(Math.abs(u.y)+Math.abs(v.y)<1e-7){
   const vertical=(x,y)=>Math.abs(new T.Vector3(x,y,0).applyQuaternion(part.quaternion).y);
   part.position.y=(vertical(section,0)+vertical(0,thickness))/2;
  }
  part.castShadow=part.receiveShadow=true;sideFrame.add(part);
 }
 if(edges.length){
  const corners=[[-half,0],[-half,height],...(faceted?[[bevel-half,cut.top],[half-bevel,cut.top]]:[]),[half,height],[half,0]];
  const rings=[corners.map(([x,y])=>[x+Math.sign(x)*w/2,y+(y?w/2:0),front-d/2])];
  for(const [j,ring] of rings.entries())for(let i=1;i<ring.length;i++){
   const where=j<rings.length-1?'Тамбур':'Вход';
   const label=i===1?'левая стойка':i===ring.length-1?'правая стойка':
    ring[i-1][1]===ring[i][1]?'перемычка':i===2?'левый скос':'правый скос';
   if(!faceted&&j===rings.length-1){
    const [a,b]=[ring[i-1].slice(),ring[i].slice()];
    if(i===1)b[1]=height;
    if(i===2){a[0]-=w/2;b[0]+=w/2}
    if(i===3)a[1]=height;
    member(a,b,where+' · '+label);
   }else member(ring[i-1],ring[i],where+' · '+label);
  }
  corners.forEach(([x,y],i)=>{
   const at=edges.flatMap(e=>[e.a,e.b]).find(p=>Math.hypot(p[0]-x,p[1]-y)<1e-5);
   if(!at)return;
   const start=[x+Math.sign(x)*w/2,y+(y?w/2:0),at[2]-d/2];
   const end=rings[0][i].slice();
   if(!porch&&front>=at[2]){
    start[2]=at[2];end[2]=front-d;
    if(end[2]-start[2]<.001)return;
   }
   member(start,end,(y?'Связь проёма':'Порог')+(x<0?' · слева':' · справа'));
  });
 }
 group.userData.postWidth=w;
 const jamb=.052,depth=.074;
 // Straight returns meet the rear perimeter of the box. Extending them
 // to its centre duplicates the side and head faces over half its depth.
 const seatZ=front-depth/2;
 let zone;
 function face(a,b,c){
  lining.push(...a,...b,...c);
  facets.add(zone,...[a,b,c].map(p=>new T.Vector3(...p)));
 }
 // Intersections with fan diagonals stay in the same panel. Only a
 // change of wall cell or a fold of the opening creates a joint.
 const cells=new Map();
 for(const {a,b,side,faceKey} of edges){
  if(!cells.has(faceKey))cells.set(faceKey,cells.size+1);
  const section=side+'-'+cells.get(faceKey);
  zone='return-'+section;
  const c=[a[0],a[1],seatZ],d=[b[0],b[1],seatZ];
  // One straight return joins each shell edge directly to the jamb.
  face(a,b,c);face(b,d,c);
 }
 if(ref){
  for(const {kind,p} of ref.inserts){
   zone=kind;
   for(let i=1;i<p.length-1;i++)face(p[0],p[i],p[i+1]);
  }
  const used=new Set();
  for(const [a,b,name,section,thickness] of ref.ribs){
   const key=[a.join(),b.join()].sort().join('/');
   if(!used.has(key))member(a,b,name,section,thickness);
   used.add(key);
  }
 }
 const windows=ref?.windows??[];
 if(side&&!ref){
  const divider=offset+doorHalf;
  windows.push({name:'Боковое окно',p:[[divider,0,front],[half,0,front],[half,height,front],[divider,height,front]]});

 }
 for(const window of windows){
  const [a,b]=window.p;
  const sill=window.name==='Боковое окно';
  if(sill){
   const x=a[0]-jamb/2;
   const backing=front-depth/2-d/2;
   member([x,jamb,backing],[x,height,backing],'Стойка бокового окна',jamb);
   member([a[0]-jamb,jamb/2,backing],[b[0],jamb/2,backing],'Подоконник бокового окна',jamb);
  }else member([a[0],a[1]+.021,a[2]-depth/2-d/2],[b[0],b[1]+.021,b[2]-depth/2-d/2],'Перекладина фрамуги',.042);
 }
 const canopy=!options.canopy?null:ref?hd6Canopy(ref,materials,member,options,stock):fit.canopy;
 if(porch&&canopy){
  // Section the underside along the same broken contour as the vestibule.
  const roof=canopy.roof.geometry.attributes.position,triangles=[];
  for(let i=0;i<roof.count;i+=3){
   const t=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(roof,i+j));
   if(new T.Triangle(...t).getNormal(new T.Vector3()).y< -1e-6)triangles.push(t);
  }
  function closeSpan(a,b,key,upright=true){
   const dx=b[0]-a[0],dz=b[2]-a[2],cuts=new Set([0,1]);
   for(const t of triangles)for(let i=0;i<3;i++){
    const p=t[i],q=t[(i+1)%3],u=q.x-p.x,v=q.z-p.z,det=dx*v-dz*u;
    if(Math.abs(det)<1e-9)continue;
    const x=p.x-a[0],z=p.z-a[2],r=(x*v-z*u)/det,h=(x*dz-z*dx)/det;
    if(h>=0&&h<=1&&r>0&&r<1)cuts.add(r);
   }
   zone=key;
   let prev;
   for(const r of [...cuts].sort((a,b)=>a-b)){
    const p=new T.Vector3(...a).lerp(new T.Vector3(...b),r);
    const ray=new T.Ray(p,new T.Vector3(0,1,0));
    const hits=triangles.map(t=>ray.intersectTriangle(...t,false,new T.Vector3())).filter(Boolean);
    const lo=p.toArray(),hi=[p.x,Math.min(...hits.map(h=>h.y),hits.length?Infinity:p.y),p.z];
    if(prev&&key==='shoulder--1'){face(prev.lo,hi,lo);face(prev.lo,prev.hi,hi)}
    else if(prev){face(prev.lo,lo,hi);face(prev.lo,hi,prev.hi)}
    prev={lo,hi};
   }
   if(upright&&prev.hi[1]-b[1]>.075)member(b,prev.hi,'Тамбур · опора козырька');
  }
  const span=half-bevel;
  const left=[-span,cut.top,seatZ],right=[span,cut.top,seatZ];
  closeSpan(left,right,'header');
  for(const point of [left,right]){
   const anchor=edges.flatMap(e=>[e.a,e.b]).find(p=>Math.hypot(p[0]-point[0],p[1]-cut.top)<1e-5);
   // The shell and front jamb share one straight shoulder under the canopy.
   if(anchor)closeSpan(point,anchor,'shoulder-'+Math.sign(point[0]),false);
  }
 }
 if(lining.length){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(lining,3));
  g.computeVertexNormals();
  const skin=mesh(g,materials.skin??materials.lining??trim,0,0,0);
  group.userData.shellMeshes.push(skin);
  group.userData.reveals=facets.finish(skin,null,materials.innerTrim);
 }
 if(group.userData.reveals)group.userData.revealMaterials={edge:materials.entryProfile??materials.profile??trim,inner:materials.innerTrim};
 const firstFilling=group.children.length;
 const inner=doorHalf-jamb,clearance=.005,leafHalf=inner-clearance,leafHeight=height-.08;
 const stop=leaf==='open'?0:.014;
 if(stock.system==='zome'&&!porch&&!faceted&&edges.length){
  group.userData.recess=measuredRecess(edges,cut,offset,2*(inner-stop),height-jamb-stop);
 }
 // One continuous head across the door and the fixed pane. Both jambs
 // terminate under it. The right door jamb also seats the fixed glass.
 const jambHeight=height-jamb;
 for(const sign of [-1,1])box(jamb,jambHeight,depth,frameFinish,sign*(doorHalf-jamb/2),jambHeight/2,front).name=
  sign<0?'Коробка · левая стойка':'Коробка · правая стойка';
 box(2*doorHalf+side,jamb,depth,frameFinish,side/2,height-jamb/2,front).name='Коробка · перемычка';
 const sillDepth=.095;
 if(ref)Object.assign(ref.shellCut,{sillFront:front+sillDepth/2,sillBack:seatZ});
 box(inner*2,.018,sillDepth,steel,0,.009,front).name='Коробка · порог';
 if(side){
  const right=doorHalf+side,light=side-jamb;
  box(jamb,jambHeight,depth,frameFinish,right-jamb/2,jambHeight/2,front).name='Боковое окно · стойка';
  box(light,jamb,depth,frameFinish,doorHalf+light/2,jamb/2,front).name='Боковое окно · низ';
  mesh(new T.BoxGeometry(light,jambHeight-jamb,paneDepth),glass,doorHalf+light/2,height/2,front).name='Боковое окно';
 }
 if(leaf!=='open'){
  // A recessed stop covers the 5 mm perimeter clearance behind the leaf.
  for(const sign of [-1,1])box(stop,jambHeight-.018,.006,trim,sign*(inner-stop/2),(jambHeight+.018)/2,front-.034);
  for(const y of [.025,jambHeight-.007])box(2*(inner-stop),stop,.006,trim,0,y,front-.034);
 }
 if(faceted){
  // Cut the glass and three mitred frame strips from the same trapezoid.
  const outer=[[-half,height],[bevel-half,cut.top],[half-bevel,cut.top],[half,height]];
  const inset=.034, diagonal=inset*Math.SQRT2;
  const inner=[[-half+diagonal,height],[bevel-half+diagonal-inset,cut.top-inset],
   [half-bevel-diagonal+inset,cut.top-inset],[half-diagonal,height]];
  function insert(points,thickness,material,name){
   const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   mesh(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false}),material,0,0,front-thickness/2).name=name;
  }
  insert(inner,paneDepth,glass,'Остекление фрамуги');
  for(let i=0;i<3;i++)insert([outer[i],outer[i+1],inner[i+1],inner[i]],depth,trim,'Рама фрамуги '+(i+1));
 }
 const firstLeaf=group.children.length;
 if(leaf!=='open'){
  const z=front-.009;
  if(leaf==='glass'){
   for(const sign of [-1,1])box(.035,leafHeight,.044,steel,sign*(leafHalf-.0175),.023+leafHeight/2,z);
   for(const y of [.044,height-.078])box(leafHalf*2-.07,.042,.044,steel,0,y,z);
   mesh(new T.BoxGeometry(leafHalf*2-.07,leafHeight-.084,paneDepth),glass,0,.023+leafHeight/2,z);
  }else if(leaf==='wood'){
   // Five flush courses with a recessed spline closing each shadow joint.
   const joint=.009,course=(leafHeight-4*joint)/5;
   for(let i=0;i<5;i++){
    const y=.023+i*(course+joint);
    box(2*leafHalf,course,.044,materials.doorWood??beam,0,y+course/2,z).name='Дверь · секция '+(i+1);
    if(i<4)box(2*leafHalf,joint,.030,trim,0,y+course+joint/2,z).name='Дверь · стык '+(i+1);
   }
  }else{
   const face=new T.Shape();
   face.moveTo(-leafHalf,.023);face.lineTo(leafHalf,.023);face.lineTo(leafHalf,height-.057);face.lineTo(-leafHalf,height-.057);face.closePath();
   if(leaf==='round'){
    // Use identical polygonal seats for the leaf, glazing bead and pane.
    const circle=radius=>Array.from({length:48},(_,i)=>{
     const angle=i*Math.PI/24;
     return new T.Vector2(radius*Math.cos(angle),1.52+radius*Math.sin(angle));
    });
    const outside=circle(.184),inside=circle(.170);
    face.holes.push(new T.Path(outside));
    const bead=new T.Shape(outside);
    bead.holes.push(new T.Path(inside));
    const solid=(shape,depth)=>new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
    mesh(solid(bead,.044),trim,0,0,z-.022).name='Штапик иллюминатора';
    mesh(solid(new T.Shape(inside),paneDepth),glass,0,0,z-paneDepth/2).name='Стекло иллюминатора';
   }
   const wood=new T.ExtrudeGeometry(face,{depth:.044,bevelEnabled:false});
   const uv=wood.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.45,uv.getX(i)+.5);
   mesh(wood,materials.doorWood??beam,0,0,z-.022);
  }
  // The glass door takes its fixings on the stile. Both pulls meet the
  // same 44 mm leaf, including on the room side.
  const x=leafHalf-(leaf==='glass' ? .021 : .104),length=Math.min(1.24,leafHeight*.6);
  for(const sign of [-1,1]){
   const label=sign>0?'снаружи':'изнутри';
   box(.026,length,.03,steel,x,1.04,z+sign*.079).name='Дверь · ручка '+label;
   for(const end of [-1,1]){
    box(.022,.028,.042,steel,x,1.04+end*(length/2-.085),z+sign*.043).name=
     'Дверь · крепление '+label+(end>0?' верх':' низ');
   }
  }
 }
 if(leaf!=='open'){
  const pivot=new T.Group();
  pivot.position.set(offset-leafHalf,0,front+.014);
  group.userData.swing={pivot,width:2*leafHalf,height:leafHeight+.023,angle:0,parts:group.children.slice(firstLeaf)};
 }
 group.userData.fillings=group.children.slice(firstFilling).map((node,i)=>{
  node.position.x+=offset;
  const name=firstFilling+i<firstLeaf?'Коробка':'Дверь';
  const material=node.name==='Боковое окно'||node.material===glass?'glass':node.material===steel?'steel':'wood';
  return {node,name:node.name||name+' '+(i+1),material};
 });
 group.userData.fillings.push(...vestibuleEdges.map((node,i)=>({node,name:node.name+' '+(i+1),material:'steel'})));
 if(ref)group.userData.fillings.push(...hd6Windows({frameWidth:w,postFace:ref.postFace,windows:windows.filter(p=>p.name!=='Боковое окно')},mesh,materials));
 group.userData.leaf=leaf;
 if(options.canopy){
  group.userData.canopyFits=!!canopy;
  if(canopy){
   group.userData.roof=canopy.schedule;group.userData.projection=canopy.projection;
   group.userData.canopyMesh=canopy.roof;
   group.userData.shellMeshes.push(canopy.roof);
   group.add(canopy.roof);
   if(canopy.frame)group.userData.portal.add(canopy.frame);
   Object.assign(group.userData.dimensions,{canopyWidth:canopy.width,projection:canopy.projection});
   for(const key of canopy.cells)group.userData.entryCells.add(key);
  }
 }
 if(sideFrame.children.length)group.userData.portal?.add(sideFrame);
 const width=options.rampWidth??1.2,approach=approachOf(options),rim=edge-wall;
 const swing=approach==='stairs'&&group.userData.swing;
 // Keep a standing visitor on the level surface, beyond walkDoor's
 // opening guard (260 mm) with the walking radius (240 mm) behind them.
 const landing=Math.max(.24,front+.32,swing?swing.pivot.position.z+swing.width+.26+.24:0);
 const extend=landing>rim+1e-6;
 const left=extend?Math.min(offset-doorHalf-.08,approach==='none'?0:offset-width/2):offset-width/2;
 const right=extend?Math.max(offset+doorHalf+side+.08,approach==='none'?0:offset+width/2):offset+width/2;
 const joint=approach==='stairs'?stairJoint(plans,cut,left,right,rim):null;
 const backEdge=joint?.crest??rim;
 // Deep oblique cuts get their own straight bearing strip and side supports.
 const start=Math.max(landing,backEdge+(joint?.depth>.24 ? .24 : 0)),parts=[];
 group.userData.approach={type:approach,start,width,offset,parts};
 const part=(kind,step,name,...args)=>{
  const node=box(...args);
  node.name=name;
  parts.push({kind,step,node});
 };
 const support=.065,slab=.14;
 for(const outline of joint?.outlines??[]){
  const node=mesh(stairInfill(outline,slab),boards,0,deckTop-slab,0);
  node.name='Добор площадки';
  parts.push({kind:'apron',step:0,node,outline,height:slab});
 }
 if(start-backEdge>1e-6){
  part('landing',0,'Верхняя площадка',right-left,slab,start-backEdge,boards,(left+right)/2,deckTop-slab/2,(start+backEdge)/2);
  if(approach==='stairs'){
   // Extend the stair's side supports under both outer landing edges,
   // leaving the inboard end clear of the foundation beams and caps.
   const back=backEdge+Math.min(slab,(start-backEdge)/2),height=deckDrop-slab;
   for(const x of [left+support,right-support]){
    part('landing-support',0,'Опора площадки',support,height,start-back,beam,x,deckGround+height/2,(start+back)/2);
   }
  }
 }
 if(approach==='stairs'){
  const {rises,rise,tread}=Object.assign(group.userData.approach,stairProfile());
  const thickness=.04;
  for(let i=1;i<rises;i++){
   const height=deckDrop-i*rise,z=start+(i-.5)*tread;
   // Two boards per tread with a recessed riser and a narrow drain joint.
   for(const sign of [-1,1]){
    part('tread',i,'Проступь '+i,width,thickness,tread/2-.002,boards,offset,deckGround+height-thickness/2,z+sign*(tread/4+.001));
    part('step-support',i,'Опора ступени '+i,support,height-thickness,tread,beam,offset+sign*(width/2-support),deckGround+(height-thickness)/2,z);
   }
   part('riser',i,'Подступенок '+i,width-3*support,rise-thickness,.035,beam,offset,deckGround+height-(rise+thickness)/2,z+tread/2-.035);
  }
 }
 if(approach==='ramp')addRamp(group,options.rampLength??dimensions.rampLength.initial,width,start,offset,boards,beam);
 return group;
}

// Probe the current perimeter only on request, leaving the reviewed project intact.
export function nearestEntry(plans,options,faces,stock){
 const material=new T.MeshBasicMaterial();
 const materials=Object.fromEntries(['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
 const pos=options.position??0;
 try{
  if(options.canopy&&options.canopyWidth!=null&&options.canopyWidth+1e-8<
   (options.openingWidth??1.04)+2*(stock.width??stock.rails?.settings?.width??95)/1000)return null;
  const probe=delta=>{
   const position=T.MathUtils.euclideanModulo(Math.round(pos*10)+delta,1000)/10;
   const candidate=buildEntry(plans,{...options,position,approach:'none'},materials,faces,stock);
   if(!candidate)return null;
   const ok=candidate.userData.portal&&(!options.canopy||candidate.userData.canopyFits);
   for(const obj of [candidate,candidate.userData.portal])obj?.traverse(o=>o.geometry?.dispose());
   return ok?position:null;
  };
  // Search both ways, then refine the first valid interval on the same
  // 0.1% grid as the placement control. Never move an already valid door.
  const here=probe(0);
  if(here!=null)return here;
  for(let step=10;step<=500;step+=10){
   const coarse=probe(step)??probe(-step);
   if(coarse==null)continue;
   for(let delta=step-9;delta<step;delta++){
    const fine=probe(delta)??probe(-delta);
    if(fine!=null)return fine;
   }
   return coarse;
  }
  return null;
 }finally{material.dispose()}
}
