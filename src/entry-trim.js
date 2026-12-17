import * as T from './three-runtime.js';

// The outer cover bridges the seal from the upright box to the inclined
// window. Register the actual corner coordinates while fitting that window.
// The door stop and hinge still refer to the unmodified frame.
const profiles=new WeakMap();
export function retainTrim(node,ref,outer,normal,materials){
 const half=ref.frameWidth/2;
 const ring=outer.map((v,i)=>{
  const hand=i===0||i===3?-1:1;
  const front=v.clone().addScaledVector(normal,.026);
  front.x+=half*hand;
  return front;
 });
 profiles.set(node,{ring,normal,materials});
}

// Map one solid Sculta blank onto each run. Its cross sections share four
// coordinates at the turn, including the hidden edge against the rebate.
function folded(group,part,material,name,from,to){
 const geometry=part('stem');
 const {position,uv}=geometry.attributes;
 for(let i=0;i<position.count;i++){
  const u=position.getX(i)+.5,v=position.getY(i)+.5,w=position.getZ(i)+.5;
  const [a,b,c,d]=v>0?to:from;
  const q=a.clone().lerp(b,u).lerp(c.clone().lerp(d,u),w);
  position.setXYZ(i,q.x,q.y,q.z);
  uv.setXY(i,q.x+q.z,q.y);
 }
 geometry.computeVertexNormals();
 const piece=new T.Mesh(geometry,material);
 piece.name=name;
 piece.userData.visual=true;
 piece.castShadow=piece.receiveShadow=true;
 group.add(piece);
}

export function attachTrim(entry,part,steel){
 const {reference,fillings,thresholdSpan,dimensions,seat}=entry.userData;
 if(!reference||entry.getObjectByName('Обрамление проёма'))return;
 const glass=fillings.find(q=>q.name==='Фрамуга');
 const profile=profiles.get(glass?.node);
 if(!profile)return;
 const {ring,normal,materials:m}=profile,trim=m.trim??steel;
 const group=new T.Group();
 group.name='Обрамление проёма';
 entry.add(group);
 const span=thresholdSpan[1]-thresholdSpan[0],h=dimensions.height;
 const add=(name,x,y,z,w,height,d,mat=trim)=>{
  const bar=new T.Mesh(part('stock',w,height,d,.0018),mat);
  bar.position.set(x,y,z);
  bar.name=name;
  bar.userData.visual=true;
  bar.castShadow=bar.receiveShadow=true;
  group.add(bar);
 };
 const V=T.Vector3;
 const ends=[];
 for(let i=0;i<2;i++){
  const sign=i?1:-1,x=thresholdSpan[i],foot=ring[i],head=ring[3-i];
  const edge=(a,b)=>[a,b].flatMap(p=>[-.015,.015].map(dx=>new V(p.x+sign*.003+dx,p.y,p.z)));
  const upright=y=>edge(new V(x,y,seat-.004),new V(x,y,seat+.047));
  // Mitre at the projecting knee. Returning to the real transom axis
  // closes the triangular gap visible from a grazing angle.
  const knee=edge(new V(x,h+.002,seat),foot.clone().addScaledVector(normal,.01));
  const top=edge(head.clone().addScaledVector(normal,-.102),head.clone().addScaledVector(normal,.01));
  const courses=[upright(.002),upright(h-.016),knee,top];
  for(let j=1;j<courses.length;j++)folded(group,part,trim,'Наличник · '+j,courses[j-1],courses[j]);
  ends.push(top);
 }
 // Carry the cap across the head and return over its wall joint.
 const along=ring[3].clone().sub(ring[0]);along.x=0;along.normalize();
 const strip=sign=>{
  const [a,b]=[ends[0][0],ends[1][1]];
  return [a,b,ends[0][2],ends[1][3]].map(p=>p.clone().addScaledVector(along,sign));
 };
 folded(group,part,trim,'Верх фрамуги · отлив',strip(.0002),strip(.017));
 const cx=(thresholdSpan[0]+thresholdSpan[1])/2;
 add('Пояс под фрамугой',cx,h-.022,seat+.042,span-.024,.018,.010);
 if(dimensions.sidelightWidth>0){
  const w=dimensions.sidelightWidth;
  add('Водоотлив бокового окна',thresholdSpan[1]-w/2,.017,seat+.043,w-.026,.032,.012);
 }
}
