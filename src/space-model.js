// Parametric zoning study, in the local entrance frame. The batch Sculta
// assembly uses these very same layers (scripts/sculta-house.mjs --spaces).
import * as T from './three-runtime.js';
import {deckPieces} from './space-flue.js';
import {component} from './model-details.js';
import {clip,section} from './room-envelope.js';
import {cutBox,profiles} from './space-contours.js';
import {mirror,deckTop,soffit,counterTop,mattress} from './space-zones.js';
import {cassettePanel} from './space-cassette-panel.js';
import {deckFrame,hammockModel,plywood} from './space-hammock.js';
import {loftFrame} from './space-loft-model.js';
import {TABLE,podiumLayout} from './space-podium-layout.js';
import {byLounger,loungerBoards} from './space-lounger-plan.js';
import {saunaGeometry,saunaLocal} from './space-sauna-plan.js';
import {publicWCModel} from './space-public-wc.js';

function face(vertices,points,normal){
 if(points.length<3)return;
 const [x,y]=normal[0]?[2,1]:normal[1]?[0,2]:[0,1];
 const flat=points.map(p=>new T.Vector2(p[x],p[y]));
 const n=new T.Vector3(...normal);
 for(const indices of T.ShapeUtils.triangulateShape(flat,[])){
  const [a,b,c]=indices.map(i=>new T.Vector3(...points[i]));
  const cross=b.clone().sub(a).cross(c.clone().sub(a));
  if(cross.lengthSq()<1e-18)continue;
  if(cross.dot(n)<0)vertices.push(...a,...c,...b);
  else vertices.push(...a,...b,...c);
 }
}
// Caps are triangulated independently. Retain intermediate seam vertices
// even when a panel fan is collinear on the cutting plane. Otherwise a T
// junction survives at every discarded diagonal.
export function stitch(points){
 const nodes=new Map(),vertices=[];
 for(let i=0;i<points.length;i+=3){
  const key=points.slice(i,i+3).map(v=>Math.round(v*1e8)).join('/');
  if(!nodes.has(key)){
   const p=new T.Vector3().fromArray(points,i);p.index=nodes.size;nodes.set(key,p);
  }
  vertices.push(nodes.get(key));
 }
 const result=[],triangles=[],edges=new Map();
 const key=(a,b)=>Math.min(a.index,b.index)*nodes.size+Math.max(a.index,b.index);
 for(let i=0;i<vertices.length;i+=3){
  const tri=vertices.slice(i,i+3);
  // A fan diagonal can make a needle thinner than Float32 precision.
  // Drop only that needle, then split its long neighbour at the tip.
  const longest=Math.max(...tri.map((a,j)=>a.distanceTo(tri.at(j-1))));
  if(new T.Triangle(...tri).getArea()<=longest*5e-7)continue;
  triangles.push(tri);
  tri.forEach((v,j)=>{
   const id=key(v,tri.at(j-1));edges.set(id,(edges.get(id)??0)+1);
  });
 }
 for(const tri of triangles){
  const ring=[];
  for(let j=0;j<3;j++){
   const a=tri.at(j-1),b=tri[j],dir=b.clone().sub(a),length=dir.lengthSq();
   ring.push(a);
   if(edges.get(key(a,b))!==1)continue;
   const inner=[];
   for(const p of nodes.values()){
    if(p===a||p===b)continue;
    const rel=p.clone().sub(a),u=rel.dot(dir)/length;
    if(u>1e-8&&u<1-1e-8&&rel.addScaledVector(dir,-u).lengthSq()<=1e-12)inner.push({p,u});
   }
   for(const {p} of inner.sort((a,b)=>a.u-b.u))ring.push(p);
  }
  if(ring.length===3)result.push(...tri[0],...tri[1],...tri[2]);
  else{
   const center=tri[0].clone().add(tri[1]).add(tri[2]).multiplyScalar(1/3);
   for(let j=0;j<ring.length;j++)result.push(...center,...ring.at(j-1),...ring[j]);
  }
 }
 return result;
}
function geometry(points){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(stitch(points),3));
 g.computeVertexNormals();
 return g;
}

// Close an axis-aligned design volume against actual lining triangles.
// At a belly the top and bottom can have different outlines. The return
// follows every intermediate crease as well, even across a fan diagonal.
export function fittedSolid(plan,box,lo,hi){
 const [l,r,a,b]=box,points=[];
 const {shell,bands}=plan;
 for(const t of shell.triangles){
  if(t.r<l||t.l>r||t.b<a||t.a>b)continue;
  let p=clip(clip(t.p,1,lo,1),1,hi,-1);
  p=clip(clip(clip(clip(p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  for(let i=2;i<p.length;i++){
   const [u,v,w]=[p[0],p[i-1],p[i]].map(q=>new T.Vector3(...q));
   if(new T.Triangle(u,v,w).getArea()>1e-9)points.push(...u,...v,...w);
  }
 }
 for(const y of [lo,hi]){
  const ring=y===0?shell.floor:section(shell.triangles,1,y)
   .map(([x,,z])=>[x,z]).sort(([x,z],[u,v])=>Math.atan2(z,x)-Math.atan2(v,u));
  face(points,cutBox(ring,box).map(([x,z])=>[x,y,z]),[0,y===lo?-1:1,0]);
 }
 for(const x of [l,r]){
  const ring=cutBox(bands.profile.vertical(0,x),[a,b,lo,hi]);
  face(points,ring.map(([z,y])=>[x,y,z]),[x===l?-1:1,0,0]);
 }
 for(const z of [a,b]){
  const ring=cutBox(bands.profile.vertical(2,z),[l,r,lo,hi]);
  face(points,ring.map(([x,y])=>[x,y,z]),[0,0,z===a?-1:1]);
 }
 return geometry(points);
}

// Rotate the *lining*, about the dome origin, into the cabinet axes.
// A height slice remains star-shaped about 0, even under a sloping facet.
// This lets every shelf end on its own actual crease, without a false back.
export function profileForCabinet(plan){
 const {pose,length}=plan.best.wardrobe;
 const {yaw,back,side,t0,t1}=pose;
 const cs=Math.cos(yaw),sn=Math.sin(yaw),u=side*(t0+t1)/2;
 const rotate=([x,z])=>[x*cs-z*sn,x*sn+z*cs];
 const triangles=plan.shell.triangles.map(triangle=>{
  const p=triangle.p.map(([x,y,z])=>{const [a,b]=rotate([x,z]);return [a,y,b]});
  const xs=p.map(q=>q[0]),zs=p.map(q=>q[2]);
  return {...triangle,p,l:Math.min(...xs),r:Math.max(...xs),a:Math.min(...zs),b:Math.max(...zs)};
 });
 const shell={triangles,floor:plan.shell.floor.map(rotate),ceiling:()=>plan.bands.profile.peak};
 const bands={profile:profiles(shell)},axis={shell,bands};
 const local=(left,right,lo,hi,front=0,rear)=>{
  const geometry=fittedSolid(axis,[u+left,u+right,rear===undefined?-50:rear-back,front-back],lo,hi);
  geometry.translate(-u,0,back);
  return geometry;
 };
 return {local,width:length};
}

export function zoneAssembly(plan){
 const c=plan.best,root=new T.Group(),layers={},materials=new Map();
 root.name='GeoSatva · '+plan.seed;
 const put=(layer,geo,color,position)=>{
  if(!geo.attributes.position.count){geo.dispose();return}
  if(!layers[layer]){
   const g=layers[layer]=new T.Group();g.name=layer;root.add(g);
  }
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.8,side:T.DoubleSide}));
  const mesh=new T.Mesh(geo,materials.get(color));
  if(position)mesh.position.set(...position);
  mesh.name=layer;mesh.castShadow=mesh.receiveShadow=true;
  layers[layer].add(mesh);
  return mesh;
 };
 const block=(layer,box,lo,hi,color,round=.005)=>{
  const [l,r,a,b]=box;
  return put(layer,component('stock',r-l,hi-lo,b-a,round),color,[(l+r)/2,(lo+hi)/2,(a+b)/2]);
 };
 const fill=(layer,box,lo,hi,color)=>put(layer,fittedSolid(plan,box,lo,hi),color);
 function bathing(layer,q,room){
  const {pool:p,sauna:s}=q,ash=0xd6ac77,teal=0x5b9e9b,iron=0x3c5658;
  function sheet(name,vertices,color){
   const g=component('stem');
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   g.deleteAttribute('normal');g.deleteAttribute('uv');g.computeVertexNormals();
   g.name+=' · '+name;
   const m=put(layer,g,color);
   m.name=name;
   return m;
  }
  function cutPanel(name,ring,lo,hi,color){
   // The bench ends and the cabin floor have as many breakpoints as
   // the actual dome section. A fan would overhang re-entrant joints.
   const vertices=[],cap=y=>ring.map(([x,z])=>[x,y,z]);
   const bottom=cap(lo),top=cap(hi);
   face(vertices,top,[0,1,0]);face(vertices,bottom,[0,-1,0]);
   const ccw=ring.reduce((a,[x,z],i)=>a+ring.at(i-1)[0]*z-ring.at(i-1)[1]*x,0)>0;
   for(let i=0;i<ring.length;i++){
    const j=(i+1)%ring.length;
    const side=[bottom[i],top[i],top[j],bottom[i],top[j],bottom[j]];
    for(const v of ccw?side:side.reverse())vertices.push(...v);
   }
   return sheet(name,vertices,color);
  }
  // Both Sculta blanks have matching rings on their two caps. Fit each
  // corner to the actual CCW contour, retaining the indexed face layout.
  function prism(name,ring,lo,hi,color){
   const hex=ring.length===6,g=component(hex?'floret':'stem'),a=g.attributes.position;
   for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    const j=hex?(Math.round(Math.atan2(z,x)*3/Math.PI)+6)%6:z<0?(x<0?0:1):(x<0?3:2);
    a.setXYZ(i,ring[j][0],a.getY(i)<0?lo:hi,ring[j][1]);
   }
   g.computeVertexNormals();
   const mesh=put(layer,g,color);
   mesh.name=name;
   return mesh;
  }
  function bar(name,a,b,w,d,color){
   const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.sub(start);
   const m=put(layer,component('stem',w,dir.length(),d),color);
   m.name=name;m.position.copy(start).addScaledVector(dir,.5);
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
   return m;
  }
  function translucent(m,opacity){
   Object.assign(m.material,{transparent:true,opacity,depthWrite:false});
   m.castShadow=false;
  }
  if(q.lounger){
   const seat=q.lounger;
   for(const {x,step,left,right,start,end} of loungerBoards(seat)){
    const a=step/2-.0025;
    const ring=[[-a,end],[a,end],[a,start],[-a,start]].map(([u,d])=>byLounger(seat,x+u,seat.front+d));
    prism('pool · lounger',ring,.093,(left+right)*.5,ash);
   }
  }
  prism('pool · base',p.outer,p.bottom??0,p.base,teal);
  for(let i=0;i<6;i++){
   const j=(i+1)%6;
   prism('pool · rim',[p.outer[i],p.outer[j],p.inner[j],p.inner[i]],p.base,p.top,p.sunken?0x74968b:ash);
  }
  for(const key of ['steps','inside','benches'])for(const t of p.parts[key])
   prism('pool · '+key,t.shape,key==='steps'?0:p.base,t.top,key==='inside'?teal:ash);
  translucent(prism('pool · water',p.inner,p.waterY-.003,p.waterY,0x68c9e6),.48);
  const {steps,stairs}=p.parts;
  for(const side of stairs?[q.side]:[]){
   const x=stairs.x+side*(stairs.w/2-.043);
   let last;
   for(const t of [steps[0],steps.at(-1),{z:p.center[1]+p.across/2-.055,top:p.top}]){
    const joint=[x,t.top+.802,t.z];
    bar('pool · rail',[x,t.top,t.z],joint,.032,.032,iron);
    if(last)bar('pool · rail',last,joint,.045,.045,iron);
    last=joint;
   }
  }
  if(!s)return;
  const g=saunaGeometry(s),{head}=saunaLocal(s),ceiling=s.h-.056;
  cutPanel('sauna · floor',g.outer,0,.012,0x74968b);
  if(g.skin){
   if(g.ceiling)cutPanel('sauna · ceiling',g.ceiling.shape,g.ceiling.under,g.ceiling.top,0xad8755);
   const palette={glass:0x92d6da,wood:ash,lining:0xbe906a,stone:0x74968b,roof:0x96765e};
   for(const {shape,lo,hi,kind,role} of g.panels){
    const m=prism('sauna · '+role,shape,lo,hi,palette[kind]);
    if(kind==='glass')translucent(m,.42);
   }
   const batches=new Map();
   for(const {kind,key,p,cut} of g.skin){
    if(cut&&key&&room.glass?.has(key))continue;
    if(!batches.has(kind))batches.set(kind,[]);
    for(const v of p)batches.get(kind).push(...v);
   }
   for(const [kind,vertices] of batches){
    const m=sheet('sauna · '+kind,vertices,palette[kind]);
    if(kind==='glass')translucent(m,.42);
   }
  }else{
   prism('sauna · roof',g.outer,ceiling,s.h,0x9b7756);
   const w=g.walls;
   for(const [i,ring] of w.entries())prism('sauna · wall',ring,.012,i<3?ceiling:head,ash);
   prism('sauna · header',[w[3][0],w[4][1],w[6][2],w[5][3]],head,ceiling,0x9b7756);
  }
  for(const [i,ring] of g.benches.entries())cutPanel('sauna · bench',ring,.012,g.tops[i],0xe8c78b);
  prism('sauna · heater',g.heater,.012,.615,iron);
  for(const [i,[x,z]] of g.guard.entries()){
   const [u,v]=g.guard.at(i-1);
   bar('sauna · guard',[x,.778,z],[u,.778,v],.021,.021,ash);
   bar('sauna · guard',[x,.012,z],[x,.778,z],.021,.021,ash);
  }
  // Use one shared centre edge when the leaves meet. Scaling the panes
  // independently can leave a hairline gap on the exact centre ray.
  const edge=([x,z],d)=>[x+s.v*d,z+s.u*d];
  for(const [i,leaf] of g.leaves.entries()){
   const [a,b]=i?leaf:[leaf[1],leaf[0]];
   const ring=[edge(a,-.01),edge(b,-.01),edge(b,.01),edge(a,.01)];
   translucent(prism('sauna · door',ring,.019,head-.009,0x92d6da),.42);
  }
 }
 const items=(layer,list)=>{
  for(const q of list??[]){
   if(q.pool){bathing(layer,q,layer==='annex'?plan.annex:plan);continue}
   const tone=q.kind==='divider'?0xc59b63:({garden:0x699574,yoga:0xc46f54,music:0x626e89,
    work:0x6897a0,tea:0xc58a5a,art:0xce935c,library:0xb19785})[q.purpose];
   const mesh=put(layer,component('stock',q.w,q.h,q.d,.005),tone,[q.x,q.h/2,q.z]);
   mesh.rotation.y=q.yaw;mesh.name=q.purpose+' · '+q.kind;
  }
 };
 function garden(layer,g){
  if(!g)return;
  for(const col of g.columns)block(layer,col.box,0,g.rings[0].y,0x356459);
  for(const t of g.trays){
   const mesh=put(layer,component('stock',t.w,t.h,t.d,.004),0x6da363,[t.x,t.bottom+t.h/2,t.z]);
   mesh.rotation.y=t.yaw;mesh.name='garden · tray';
  }
  const beam=(a,b)=>{
   const d=b.clone().sub(a);
   const part=put(layer,component('stock',.082,d.length(),.082,.002),0x36625a,a.lerp(b,.5).toArray());
   part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
  };
  const vertex=(ring,j)=>new T.Vector3(ring.points[j][0],ring.y+.07,ring.points[j][1]);
  for(const [i,ring] of g.rings.entries())for(let j=0;j<6;j++){
   beam(vertex(ring,j),vertex(ring,(j+1)%6));
   if(i)beam(vertex(ring,j),vertex(g.rings[i-1],j));
  }
 }
 items('activities',c.items);garden('activities',c.gantry);
 if(c.publicWC)layers.activities.add(publicWCModel(c.publicWC));
 const wood=0xb48057,lightWood=0xe6bb83,wall=0x6dad9d,shadow=0x38625c,linen=0xc9d8fa;
 if(!c.activity){
 const {sign:s,z,edge,bathBox,bed,familyBath}=c;
 const rect=(...args)=>mirror(s,args);
 // The service core is closed on all sides, except the sliding doorway.
 const [left,right]=mirror(s,familyBath?.hall??bathBox),rear=bathBox[2];
 fill('bath',rect(left,right,rear,z),0,.025,0xc0e2d5);
 if(familyBath){
  for(const q of familyBath.wings){
   const {inner:u,side,end,a,b,front,door}=q,[,,start,stop]=door.box;
   const sideBox=(...box)=>mirror(side,box);
   const far=q.key==='wc'?end:50;
   fill('bath',q.floor,0,.025,0xc0e2d5);
   fill('bath',sideBox(u,far,b,front),.025,soffit,wall);
   fill('bath',sideBox(u-.065,u,rear,start),.025,soffit,wall);
   fill('bath',sideBox(u-.065,u,stop,z-.065),.025,soffit,wall);
   block('bath',door.box,door.top,soffit,shadow);
   if(q.key==='wc')fill('bath',sideBox(end,end+.065,rear,front),.025,soffit,wall);
   else{
    fill('bath',sideBox(end,50,rear,b),.025,.451,wood);
    const rail=(u+end)/2;
    block('bath',sideBox(rail-.24,rail+.24,a-.04,a),.025,soffit,wall);
   }
  }
  block('bath',familyBath.basin,.025,.86,linen);
  block('bath',familyBath.wcFixture,.025,.45,linen);
  block('bath',familyBath.shower,.025,.031,0x53817b,.001);
  if(familyBath.machine)block('bath',familyBath.machine.box,0,.894,linen);
 }else{
 fill('bath',rect(left,left+.065,rear,z-.065),.025,soffit,wall);
 fill('bath',rect(right-.065,right,rear,z-.065),.025,soffit,wall);
 }
 const wallZ=c.bath[2];
 fill('bath',rect(left+.065,right-.065,wallZ,wallZ+.055),.025,soffit,wall);
 block('bath',rect(left,c.jamb,z-.065,z),.025,soffit,wall);
 block('bath',rect(edge-.1,right,z-.065,z),.025,soffit,wall);
 block('bath',rect(c.jamb,edge-.1,z-.065,z),familyBath?2.025:2,soffit,shadow);
 if(!familyBath)block('bath',rect(c.jamb+.006,edge-.106,z-.058,z-.023),.03,1.995,shadow);
 const range=c.wingBox?[c.kitchenBox,c.wingBox]:[c.kitchenBox];
 for(const box of range){
  fill('kitchen',box,0,counterTop-.055,wood);
  fill('kitchen',box,counterTop-.055,counterTop,lightWood);
 }
 if(c.wardrobe?.pose){
  const {pose,height}=c.wardrobe,{local,width}=profileForCabinet(plan);
  const shell=local(-width/2,width/2,0,height,.655);
  shell.rotateY(pose.yaw);shell.translate(pose.origin[0],0,pose.origin[1]);
  put('entry',shell,0xc1a478);
 }else if(c.wardrobe)for(const section of c.wardrobe.sections)block('entry',section.box,0,c.wardrobe.height,0xc1a478);
 else if(c.storage.length)fill('entry',c.storageBox,0,.9,0xc1a478);
 if(c.tech)block('utility',c.tech,0,soffit,0xb49273);
 if(c.stove)block('heat',c.stove.box,0,1.076,0x665347);
 for(const bay of c.bays??[])fill('niches',bay.box,0,bay.name==='return'?2.01:.845,0xb79b80);
 block('entry',c.dressing,0,.012,0xcdab76);
 const room=podiumLayout(plan);
 if(room){
  const {q,bases,leaves,seats,bays,chest,at}=room;
  const part=(name,box,lo,hi,color)=>{
   block('living',box,lo,hi,color,.001).name='podium · '+name;
  };
  for(const base of bases)put('living',cassettePanel(base,at,0,q.top),0xcdbb91).name='podium · base';
  for(const seat of seats){
   const geo=component('floret',seat.radius,seat.top-q.top,seat.radius);
   const p=geo.attributes.position;
   for(let j=0;j<p.count;j++){
    const [x,z]=at([seat.x+p.getX(j),seat.d-p.getZ(j)]);
    p.setXYZ(j,x,p.getY(j)+(seat.top+q.top)/2,z);
   }
   geo.computeVertexNormals();
   put('living',geo,seat.count===2?shadow:wood).name='podium · cell';
  }
  // Scribe a simple Sculta blank at each actual crease. The little corner
  // wedges are fixed. Only fitted openings receive a lid in this study.
  for(const {profile} of bays)for(let i=1;i<profile.length;i++){
   const [l,a]=profile[i-1],[r,b]=profile[i];
   if(r-l<.00005)continue;
   const geo=component('stem'),p=geo.attributes.position;
   for(let j=0;j<p.count;j++){
    const f=p.getX(j)+.5,d=.536+(.5-p.getZ(j))*(a+f*(b-a)-.536);
    const [x,z]=at([l+f*(r-l),d]);
    p.setXYZ(j,x,(p.getY(j)+.5)*(chest.cap-.003),z);
   }
   geo.computeVertexNormals();
   put('living',geo,wood).name='podium · return';
  }
  for(const lid of chest?.boxes??[])part('hatch',lid.box,chest.cap-.003,chest.cap,lightWood);
  for(const mount of [room.mount,...room.cheeks])part('mount',mount,chest.cap-.003,q.mountTop,wood);
  for(const leaf of leaves)part('leaf',leaf.box,2*TABLE.axisY-q.table[2],q.table[2],lightWood);
  for(const leg of room.legs)part('leg',leg,q.top,2*TABLE.axisY-q.table[2],wood);
 }else{
  fill('living',c.loungeBox,0,.016,0xacc7b2);
  const back=c.seatBox.slice();
  back[c.frontSeat?2:c.livingSide<0?1:0]+=.49*(c.frontSeat?1:c.livingSide);
  fill('living',c.seatBox,.016,.42,0x719987);
  fill('living',back,.42,.78,0x538271);
  if(c.coffeeBox)block('living',c.coffeeBox,.45,.493,0xc3a372);
 }
 if(c.upper){
  const thin=plan.settings.railMode==='net'&&c.loft?.beams?.length;
  for(const plate of c.hammock?.panels??deckPieces(c))fill('loft',plate,thin?deckTop-plywood:soffit,deckTop,0x97a8c9);
  if(c.hammock)layers.loft.add(hammockModel(c.hammock));
  // This is an access reservation, not the fabrication geometry of a stair.
  for(let i=0;i<9;i++){
   const step=1.25/9,t=c.stair[3]-step*i,h=(i+1)*deckTop/9;
   block('access',rect(edge+.025,edge+.635,t-step+.002,t-.002),0,h-.049,0x92745b);
   block('access',rect(edge+.008,edge+.652,t-step,t),h-.049,h,lightWood);
  }
  block('access',c.landing,deckTop,deckTop+.009,0x7787a7);
 }else{
  fill('alcove',c.sleepBox,0,.12,0x7787a7);
 }
 const base=c.upper?deckTop:.12;
 const [l,r,a,b]=bed;
 put('sleep',component('upholstery',r-l-.015,mattress,b-a-.015),linen,[(l+r)/2,base+mattress/2,(a+b)/2]);
 if(c.secondary)block('sleep',c.secondary.bed,0,.214,linen);
 if(c.loft?.extension&&c.hammock){
  layers.loft.add(loftFrame(c.loft,plan.settings.style==='capsule'),deckFrame(c,c.hammock.panels));
 }else{
  for(const p of c.loft?.posts??[])block('loft',p.box,0,p.hi,wood);
  for(const p of c.loft?.beams??[])block('loft',p.box,p.lo,p.hi,wood);
 }
 }
 if(plan.annex){
  items('annex',plan.annex.best?.items);
  garden('annex',plan.annex.best?.gantry);
  for(const item of plan.annex.regions){
   const h={bed:.46,desk:.78,library:1.55,sofa:.78,table:.49,closet:2.01,nightstand:.44}[item.name]??.78;
   block('annex',item.box,0,h,item.name==='bed'?linen:item.name==='sofa'?wall:lightWood);
  }
  for(const {box,height} of plan.annex.returns)put('annex',fittedSolid(plan.annex,box,0,height),wood);
  const {offset:[x,z],delta}=plan.annexTransform;
  if(layers.annex){layers.annex.position.set(x,0,z);layers.annex.rotation.y=delta}
 }
 root.updateMatrixWorld(true);
 return {root,layers,dispose(){
  root.removeFromParent();
  root.traverse(o=>{
   o.geometry?.dispose();
   if(o.isInstancedMesh){o.dispose();o.material.dispose()}
  });
  for(const material of materials.values())material.dispose();
 }};
}
