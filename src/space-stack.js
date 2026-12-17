import * as T from 'three';
import {component} from './model-details.js';
import {capsule,paper,enamel,ink,vermillion} from './space-capsule.js';
import {soffit,deckTop} from './space-zones.js';

const up=new T.Vector3(0,1,0),bronze=0xb78456;
function pieces(root){
 const materials=new Map();
 function solid(name,geometry,color,center,axis=up,metal=.38){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,metalness:metal,roughness:.38}));
  const q=new T.Mesh(geometry,materials.get(color));
  q.name=name;q.userData.finish='METAL';
  q.position.copy(center);q.quaternion.setFromUnitVectors(up,axis);
  q.castShadow=q.receiveShadow=true;root.add(q);
  return q;
 }
 const part=(name,type,r,h,color,center,axis=up)=>solid(name,component(type,r,h,r),color,center,axis);
 return {part,solid};
}

// Use the Sculta round trim profile, transported without twist around the
// elbows. Keep a single continuous skin and the two panel datums on its axis.
function jacket(route,r,outsideOnly){
 const blank=component('capsuleRim'),p=blank.attributes.position,polar=new Set();
 for(let i=0;i<p.count;i++)polar.add((Math.round(Math.atan2(p.getZ(i),p.getX(i))*24/Math.PI)+48)%48);
 const angles=[...polar].sort((a,b)=>a-b).map(i=>i*Math.PI/24);
 const points=[route[0]],tangents=[],len=angles.length,index=[],xyz=[],uv=[];
 for(let i=1;i<route.length-1;i++){
  const prev=route[i-1],q=route[i],next=route[i+1];
  // The straight collar contains both panel centres. The stove has
  // fewer bends than the boiler, so locate them from the common end.
  if(i===route.length-4||i===route.length-3){points.push(q);continue}
  const a=q.distanceTo(prev),b=q.distanceTo(next),d=Math.min(.126,a*.46,b*.46);
  if(Math.abs(prev.distanceTo(next)-a-b)<1e-8){points.push(q);continue}
  // A quadratic fillet tightens at mid-span. At the boiler its inner
  // surface ran backwards. Sweep a true circular elbow with exact tangent
  // frames, leaving a short straight between neighbouring bends.
  const start=q.clone().sub(prev).normalize(),end=next.clone().sub(q).normalize();
  const axis=start.clone().cross(end).normalize(),turn=start.angleTo(end);
  const radius=d/Math.tan(turn/2);
  const radial=start.clone().cross(axis).multiplyScalar(radius);
  const centre=q.clone().addScaledVector(start,-d).sub(radial);
  for(let j=0;j<=8;j++){
   const angle=turn*j/8;
   tangents[points.length]=start.clone().applyAxisAngle(axis,angle);
   points.push(radial.clone().applyAxisAngle(axis,angle).add(centre));
  }
 }
 points.push(route.at(-1));blank.dispose();
 // Keep transporting the profile through all bends. Only emit vertices
 // from the outer panel onwards when the room itself isn't displayed.
 const first=outsideOnly?points.indexOf(route.at(-3)):0;
 let x=new T.Vector3(1,0,0),tangent=up.clone(),travel=0;
 for(const [i,o] of points.entries()){
  const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
  const dir=tangents[i]??b.clone().sub(a).normalize();
  x.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent,dir));
  const z=dir.clone().cross(x).normalize();x=z.clone().cross(dir).normalize();
  tangent=dir;travel+=a.distanceTo(o);
  if(i<first)continue;
  for(const [j,theta] of angles.entries()){
   const v=o.clone().addScaledVector(x,r*Math.cos(theta)).addScaledVector(z,r*Math.sin(theta));
   xyz.push(...v);uv.push(j/len,travel);
   if(i>first){
    const l=(i-first)*len+j,k=(i-first)*len+(j+1)%len;
    index.push(l-len,k-len,l,l,k-len,k);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(index);g.computeVertexNormals();
 g.name='Sculta · capsuleRim · Гнутый кожух';
 return g;
}

export function spaceStack(plan,{outsideOnly=false}={}){
 const group=new T.Group(),c=plan.best,f=c.flue;
 group.name='Канал · эскиз';
 if(!f)return group;
 const {solid,part}=pieces(group);
 const wood=f.kind==='wood',body=wood?0x353639:capsule(plan)?paper:0xb8aca4;
 const path=f.points.map(p=>new T.Vector3(...p)),axis=new T.Vector3(...f.axis);
 const [base,,,foot]=path,inside=path.at(-4),outside=path.at(-3),tip=path.at(-1);
 const place=(center,dir,d)=>center.clone().addScaledVector(dir,d);
 const casing=solid('Канал через центр панели',jacket(path,.056,outsideOnly),body,new T.Vector3(),up,.18);
 casing.userData.face=f.key;
 // These two collars use the lining and outer face independently. Both
 // use their own six-node centre. They leave the source panel IDs intact.
 for(const [point,sign,where] of [[inside,-1,'Внутри'],[outside,1,'Снаружи']]){
  if(outsideOnly&&sign<0)continue;
  const dir=axis.clone().multiplyScalar(sign);
  const ring=(name,type,color,d,r,h)=>part(name,type,r,h,color,place(point,dir,d),dir);
  const trim=ring(where+' · '+f.key,'floret',ink,.005,.174,.022);
  const ref=new T.Vector3(...(sign<0?f.lining:f.roof)[0]).sub(point);
  ref.applyQuaternion(trim.quaternion.clone().invert());
  trim.rotateY(-Math.atan2(ref.z,ref.x));
  trim.userData.center=point.toArray();trim.userData.face=f.key;
  ring('Фланец','barrel',sign>0?0x545e5d:enamel,.019,.136,.021);
  ring('Внутренний кант','barrel',bronze,.032,.097,.012);
  ring('Посадочная втулка','barrel',ink,.047,.079,.026);
  for(const v of sign<0?f.lining:f.roof){
   const u=new T.Vector3(...v).sub(point);
   u.addScaledVector(dir,-u.dot(dir)).normalize();
   part('Заклёпка','floret',.006,.005,bronze,place(point,dir,.031).addScaledVector(u,.117),dir);
  }
 }
 if(!outsideOnly&&f.hole){
  const center=foot.clone().setY((deckTop+soffit)/2);
  solid('Проём в ярусе',component('stem',.27,deckTop-soffit,.27),ink,center);
  for(const y of [deckTop+.006,soffit-.006]){
   part('Обкладка прохода','barrel',.118,.014,enamel,foot.clone().setY(y));
   part('Обод','barrel',.084,.019,bronze,foot.clone().setY(y));
  }
 }
 if(!outsideOnly)for(const [d,r,h,color] of [[0,.078,.024,ink],[.024,.071,.016,bronze],[.065,.059,.009,enamel]]){
  part('Соединение с корпусом','barrel',r,h,color,place(base,up,d));
 }
 if(!outsideOnly&&wood){
  for(const at of [path[1],place(path[2],up,-.18)]){
   part('Обжим кожуха','barrel',.061,.026,ink,at);
   part('Кант обжима','rivet',.062,.004,bronze,place(at,up,.006));
  }
 }
 for(const [d,r,h,color] of [[-.20,.059,.012,ink],[-.128,.061,.012,bronze],[-.082,.064,.067,ink],[-.038,.082,.021,ink],[.014,.116,.017,ink],[.025,.11,.008,bronze]]){
  part('Оголовок','barrel',r,h,color,place(tip,up,d));
 }
 for(let i=0;i<6;i++){
  const a=Math.PI*i/3;
  const g=component('stem',.009,.05,.009);
  solid('Стойка оголовка',g,ink,tip.clone().add(new T.Vector3(Math.sin(a)*.061,-.012,Math.cos(a)*.061)));
 }
 group.userData.face=f.key;group.userData.kind=f.kind;
 group.updateMatrixWorld(true);
 return group;
}

// Generic dimensional placeholder. It is not a manufacturer's mounting
// template and it is never substituted for the electric case in its BOM.
export function gasCase(slot,depth){
 const body=new T.Group();body.name='Газовый котёл · эскиз';slot.add(body);
 body.position.set(0,1.005,-depth/2);
 const {solid,part}=pieces(body),at=(...v)=>new T.Vector3(...v),ahead=at(0,0,1);
 const plate=(name,color,x,y,z,w,h,d)=>solid(name,component('stock',w,h,d,.016),color,at(x,y,z),up,.13);
 plate('Корпус',0xa9aea2,0,.375,.138,.416,.75,.274);
 plate('Теневой кант',ink,0,.377,.274,.418,.742,.018);
 plate('Эмаль',paper,0,.377,.286,.422,.74,.018);
 plate('Выемка',ink,0,.136,.298,.306,.102,.016);
 plate('Индикатор',enamel,-.035,.138,.307,.106,.064,.003);
 for(const x of [-.116,.104]){
  part('Регулятор','barrel',.032,.021,bronze,at(x,.136,.316),ahead);
  part('Ручка','barrel',.027,.023,ink,at(x,.136,.317),ahead);
  plate('Риска',paper,x,.155,.33,.003,.012,.002);
 }
 for(let i=0;i<9;i++)plate('Шкала',i===4?vermillion:paper,-.075+.01*i,.136,.31,.003,i%2?.014:.024,.001);
 part('Знак','floret',.015,.003,vermillion,at(0,.655,.298),ahead);
}
