import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {fittedSolid} from './space-model.js';
import {mirror} from './space-zones.js';
import {clip} from './room-envelope.js';
import {area,cutBox,spanAt} from './space-contours.js';

const walnut=0x6e462e,shadow=0x2d211b,bronze=0x94704d,graphite=0x312f2c;
const shutters=new WeakMap();

// Two tambours turn into the sides of the 260 mm space in front of the
// boiler. The louvres and their dark backing never enter the room.
const flat=.220,radius=.046,quarter=radius*Math.PI/2,travel=.241;
function shutter(parent,y,h,vent){
 const count=vent?16:21,pitch=.245/count;
 const geometry=component('stock',pitch-(vent?.0042:.0008),h,vent?.008:.004,.00065);
 const fins=new T.InstancedMesh(geometry,new T.MeshStandardMaterial(vent?
  {color:0x493932,metalness:.49,roughness:.36}:{color:walnut,roughness:.69}),count*2);
 fins.name=vent?'Вертикальные ламели':'Ревизионная шторка';
 fins.userData.finish=vent?'METAL':'WOOD';
 fins.instanceMatrix.setUsage(T.DynamicDrawUsage);
 fins.boundingBox=new T.Box3(new T.Vector3(-.278,y-h/2,.34),new T.Vector3(.278,y+h/2,.6));
 fins.boundingSphere=fins.boundingBox.getBoundingSphere(new T.Sphere());
 fins.castShadow=fins.receiveShadow=true;
 parent.add(fins);
 const back=new T.Mesh(component('stem',1,h+.003,.003),
  new T.MeshStandardMaterial({color:vent?0x131516:shadow,roughness:.93}));
 back.name='Теневая подложка';
 back.position.set(0,y,.567);
 back.castShadow=true;
 const backs=[back,back.clone()];
 // Offset the two leaves in depth so their central overlap stays opaque
 // without two coplanar surfaces fighting at a grazing camera angle.
 backs[1].position.z+=.001;
 parent.add(...backs);
 const m=new T.Matrix4();
 return amount=>{
  const advance=amount*travel;
  for(let i=0;i<2;i++){
   const side=i*2-1;
   const width=.246-advance;
   backs[i].scale.x=width;
   backs[i].position.x=side*(.244-width/2);
   for(let j=0;j<count;j++){
    const d=advance+(j+.5)*pitch-flat;
    const a=T.MathUtils.clamp(d/radius,0,Math.PI/2);
    const u=flat+Math.min(0,d)+radius*Math.sin(a);
    const z=(vent?.586:.590)-radius*(1-Math.cos(a))-Math.max(0,d-quarter);
    m.makeRotationY(side*a).setPosition(side*u,y,z);
    fins.setMatrixAt(i*count+j,m);
   }
  }
  fins.instanceMatrix.needsUpdate=true;
 };
}

export function openPantry(group,amount=0){
 const move=shutters.get(group);
 if(!move)return;
 const t=T.MathUtils.clamp(Number.isFinite(amount)?amount:0,0,1);
 group.userData.open=t;
 for(const set of move)set(t);
}

function service(root,tech,gas){
 const [l,r,a]=tech;
 const body=new T.Group();
 body.name='Ревизия котла и бака';
 body.position.set((l+r)/2,0,a);root.add(body);
 const {part,build}=props('Каркас техсекции');
 const panel=(...args)=>part('stem',...args);
 const metal=(x,y,z,w,h,d)=>part('stock',bronze,x,y,z,w,h,d,0,0,0,'metal');
 for(const side of [-1,1]){
  // The actual appliance is 430 mm wide in a 600 mm bay.
  panel(walnut,side*.292,1.086,.299,.016,2.018,.598);
  panel(walnut,side*.258,1.096,.595,.052,1.633,.006);
  panel(shadow,side*.237,1.097,.552,.012,1.61,.024);
  metal(side*.231,1.407,.595,.002,.965,.005);
 }
 panel(shadow,0,.039,.273,.54,.078,.515);
 // One pull-out drawer below the tank hatch, a shallow parts tray above.
 for(const [lo,hi] of [[.081,.276],[.782,.897],...gas?[]:[[1.918,2.095]]]){
  const y=(lo+hi)/2;
  panel(shadow,0,y,.291,.568,hi-lo,.57);
  panel(walnut,0,y,.588,.564,hi-lo,.02);
 }
 // Continuous service opening through to the separate rear reservation.
 // Keep the frame and fasteners on this side of the datum.
 for(const side of [-1,1]){
  panel(graphite,side*.253,.529,.015,.062,.5,.03);
  for(const y of [.314,.743])part('barrel',bronze,side*.239,y,.032,.006,.004,.006,Math.PI/2,0,0,'metal');
 }
 for(const y of [.292,.765])panel(graphite,0,y,.015,.444,.026,.03);
 for(const y of [.282,.775,.91,1.91])panel(shadow,0,y,.469,.568,.012,.254);
 metal(0,.285,.586,.453,.005,.008);
 panel(shadow,0,.912,.167,.568,.018,.334);
 if(gas){
  // Clear the central connector from the boiler all the way to the
  // service chase. Keep the end of the ceiling strip open for inspection.
  for(const s of [-1,1])panel(graphite,s*.188,2.052,.24,.188,.066,.46);
  for(let i=0;i<5;i++)metal(0,1.944+i*.029,.579,.522,.009,.027);
 }else panel(shadow,0,1.905,.168,.568,.018,.336);
 body.add(build());
 shutters.set(root,[shutter(body,.529,.478,false),shutter(body,1.41,.984,true)]);
 root.userData.hatch=[(l+r)/2,.529,a+.59];
 root.userData.service=[(l+r)/2,1.41,a+.59];
 openPantry(root);
}

// Only the portions of actual window or entrance triangles inside this
// narrow bay block shelves. Allow a reveal around the clipped opening.
function excluded(plan,box){
 const [l,r,a,b]=box,result=[];
 for(const t of plan.shell.triangles){
  if(!plan.glass?.has(t.key)&&!plan.entryCells?.has(t.key))continue;
  const p=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,a,1),2,b,-1);
  if(!p.length)continue;
  const h=p.map(q=>q[1]);
  result.push([Math.min(...h)-.035,Math.max(...h)+.035]);
 }
 return (a,b)=>result.some(([l,h])=>a<h&&b>l);
}

// Reserve a small rectangular patch for the loose objects across their
// whole height and depth, including any seam between its four corners.
function room(plan,s,end,a,b,lo,hi){
 const p=plan.bands.profile.clear(lo,hi).map(([x,z])=>[s*x,z]);
 const u=spanAt(p,1,a),v=spanAt(p,1,b);
 if(!u||!v)return 0;
 let limit=Math.max(u[0],v[0]);
 for(const [x,z] of p)if(z>a&&z<b&&x<0)limit=Math.max(limit,x);
 return end-limit-.014;
}

function contents(kit,s,index,y,end,z,width){
 const part=(kind,c,x,h,d,w,H,D,finish)=>kit.part(kind,c,s*(end+x),y+h,z+d,w,H,D,0,0,0,finish);
 const box=(...a)=>part('stem',...a),pad=(...a)=>part('upholstery',...a);
 const turn=(c,x,h,d,r,H)=>part('barrel',c,x,h,d,r,H,r);
 const linen=0xd9c7ab,olive=0x737051;
 const w=Math.min(width-.024,.264),x=-.012-w/2;
 if(index===0){
  // Birch slatted bin, inset finger pull and a charcoal lining.
  box(0x413731,x,.113,-.136,w-.012,.216,.224);
  for(let i=0;i<9;i++)box(i%2?0xa5734a:0xb48459,x,.014+i*.025,-.019,w,.022,.011);
  for(const side of [-1,1])box(walnut,x+side*(w/2-.006),.115,-.13,.012,.23,.234);
  box(shadow,x,.188,-.012,w*.48,.023,.005);
 }else if(index===1){
  const n=Math.floor(w/.036);
  for(let i=0;i<n;i++){
   const t=-.032-i*.036,h=.204+(i*29%61)/1000;
   box([olive,linen,0x985e3a,graphite][i%4],t,h/2,-.132,.033,h,.176);
   box(0xe4c497,t,h*.75,-.043,.022,.004,.002);
   box(0xbe996b,t,.025,-.043,.028,.002,.002);
  }
 }else if(index===2){
  // A low stack of saucers with a speckled tea cup.
  for(let i=0;i<4;i++)turn(i%2?linen:olive,x,.008+i*.014,-.126,.074,.016);
  turn(linen,x,.103,-.126,.05,.09);
  turn(shadow,x,.148,-.126,.043,.004);
  for(const h of [.082,.133])box(linen,x+.064,h,-.126,.04,.011,.01);
  box(linen,x+.082,.108,-.126,.011,.06,.012);
 }else if(index===3){
  for(const side of [-1,1]){
   const u=x+side*.046,H=side===1?.147:.194;
   turn(side===1?olive:0xb98551,u,H/2,-.115,.042,H);
   turn(walnut,u,H+.009,-.115,.044,.019);
   box(linen,u,H*.6,-.073,.04,.031,.003);
  }
 }else{
  for(let i=0;i<3;i++)pad([linen,olive,0xae835e][i],x,.032+i*.059,-.14,w,.063,.20);
 }
}

function shelves(root,plan,tech,s){
 const [end,,a,b]=mirror(s,tech);
 const blocked=excluded(plan,mirror(s,[-50,end,a,b]));
 const wall=new T.Group(),kit=props('Хранение в торце');
 wall.name='Полки по граням';
 const height=[.106,.478,.899,1.21,1.58,2.071];
 const material=new T.MeshStandardMaterial({color:0xa4734d,roughness:.73});
 for(const [i,y] of height.entries()){
  const lo=y-.025;
  if(blocked(lo-.012,y))continue;
  const front=b-[.017,.053,.011,.071,.036,.012][i];
  const box=mirror(s,[-50,end,a+.012,front]);
  const shape=cutBox(plan.bands.profile.clear(lo,y),box);
  if(area(shape)<.018)continue;
  const g=fittedSolid(plan,box,lo,y);
  if(!g.attributes.position.count){g.dispose();continue}
  const shelf=new T.Mesh(g,material);
  shelf.name='Полка по обшивке';shelf.castShadow=shelf.receiveShadow=true;
  shelf.userData.finish='WOOD';wall.add(shelf);
  root.userData.shelves.push({height:y,area:area(shape),shape});
  // Narrow warm strip in the underside of alternate projecting shelves.
  const reach=room(plan,s,end,front-.036,front+.001,lo-.012,y);
  if(reach>.115){
   kit.part('stem',bronze,s*(end-reach/2),lo+.007,front-.009,reach-.025,.005,.02,0,0,0,'metal');
   if(i===2||i===4||i===5)kit.part('stem',0xffdaae,s*(end-reach/2),lo-.002,front-.024,reach-.061,.004,.011,0,0,0,'glow');
  }
  const hi=y+[.23,.27,.156,.218,.2,0][i];
  if(hi===y||blocked(y,hi))continue;
  const w=room(plan,s,end,front-.26,front-.006,lo,hi);
  if(w>=(i===2?.194:.146))contents(kit,s,i,y,end,front,w);
 }
 if(wall.children.length){
  const objects=kit.build();
  for(const mesh of objects.children)if(mesh.geometry.name==='Sculta · barrel')mesh.userData.finish='STONE';
  wall.add(objects);root.add(wall);
 }else material.dispose();
}

export function spacePantry(plan){
 const root=new T.Group(),{tech,sign}=plan.best;
 root.name='Техшкаф и торцевые полки';root.userData.shelves=[];
 if(!tech)return root;
 service(root,tech,plan.best.flue?.kind==='gas');
 if(plan.shell?.triangles&&plan.bands?.profile)shelves(root,plan,tech,sign);
 root.updateMatrixWorld(true);
 return root;
}
