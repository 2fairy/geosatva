import * as T from './three-runtime.js';
import {component} from './model-details.js';

export const capsule=plan=>plan.settings?.style==='capsule';
export const paper=0xe5e1d6,ash=0xd4ac77,reed=0xb88e5b,ink=0x293535,
 enamel=0x647a76,vermillion=0xc65a36,light=0xffe6b6;

// Use the 48-station convex blank from components.sculta as the router
// template. Split a flat sheet into four exact tangent lengths and four
// arcs. The two sides of an opening share stations to close all returns.
const circle=(()=>{
 const g=component('capsuleRim'),p=g.attributes.position,angles=new Set();
 for(let i=0;i<p.count;i++)angles.add(Math.round(Math.atan2(p.getZ(i),p.getX(i))*24/Math.PI));
 g.dispose();
 const steps=new Set([...angles].map(j=>(j+48)%48));
 const out=[];
 for(let q=0;q<4;q++)for(let j=0;j<=12;j++){
  const k=12*q+j;
  if(!steps.has(k%48))continue;
  const angle=k*Math.PI/24;
  out.push([q===0||q===3?1:-1,q<2?1:-1,Math.cos(angle),Math.sin(angle)]);
 }
 return out;
})();

// A plywood reveal faces +Z. Positive 'rim' makes an open frame (no
// cover over a usable aperture). A solid face has no nested inner fan.
export function capsulePlate(name,color,w,h,r,d,rim=0,glow=false,openBase=false){
 const radius=Math.min(r,(Math.min(w,h)-.0002)/2);
 const inset=Math.min(rim,radius-.0001);
 if(!(radius>0&&d>0&&inset>=0))throw Error('Invalid plate '+name);
 const points=[],indices=[];
 // The kitchen reveal stops on the stone. No lip across the counter
 // and no trim in the path of a hinged fridge door.
 const shape=openBase?circle.filter(q=>q[1]>0):circle;
 const n=shape.length+(openBase?2:0);
 const ring=(cut,z)=>{
  for(const [sx,sy,ux,uy] of shape)points.push(
   sx*(w*.5-radius)+ux*(radius-cut),sy*(h*.5-radius)+uy*(radius-cut),z);
  if(openBase)points.push(-w/2+cut,-h/2,z,w/2-cut,-h/2,z);
 };
 ring(0,-d/2);ring(0,d/2);
 if(inset){ring(inset,d/2);ring(inset,-d/2)}
 else points.push(0,0,-d/2,0,0,d/2);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  if(openBase&&i===n-2){
   indices.push(i,i+3*n,i+2*n,i,i+2*n,i+n,j,j+n,j+2*n,j,j+2*n,j+3*n);
   continue;
  }
  for(let k=0;k<(inset?4:1);k++){
   const a=k*n,b=(k+1)%4*n;
   indices.push(a+i,a+j,b+j,a+i,b+j,b+i);
  }
  if(!inset)indices.push(2*n,j,i,2*n+1,i+n,j+n);
 }
 const blank=new T.BufferGeometry();
 blank.setAttribute('position',new T.Float32BufferAttribute(points,3));
 blank.setIndex(indices);
 const geometry=blank.toNonIndexed();blank.dispose();geometry.computeVertexNormals();
 geometry.name='Sculta · capsuleRim · '+name;
 const material=new T.MeshStandardMaterial({color,roughness:.65,emissive:glow?color:0,emissiveIntensity:glow?1.26:0});
 const mesh=new T.Mesh(geometry,material);
 mesh.name=name;mesh.castShadow=mesh.receiveShadow=!glow;mesh.userData.finish='LAMINATE';
 return mesh;
}
export function facePlate(root,name,color,x,y,z,w,h,r,d,rim=0,glow=false,openBase=false){
 const sheet=capsulePlate(name,color,w,h,r,d,rim,glow,openBase);
 sheet.position.set(x,y,z);
 root.add(sheet);
 return sheet;
}


// Separate frames can be cut flat with a template and stacked. The
// luminous reveal stays behind the front arris and outside the worktop.
export function galleyReveal(root,l,r,s,z){
 const x=s*(l+r)/2,w=r-l;
 const rim=(name,color,depth,width,height,radius,thickness,d,glow=false)=>{
  const top=1.406+height/2,base=.901;
  facePlate(root,name,color,x,(top+base)/2,z+depth,width,top-base,radius,d,thickness,glow,true);
 };
 rim('Обкладка кухни',ash,.583,w-.006,1.067,.181,.074,.008);
 rim('Свет в откосе',light,.588,w-.115,.958,.128,.009,.002,true);
 rim('Теневой шов',ink,.591,w-.015,1.06,.178,.055,.004);
 rim('Портал кухни',paper,.5965,w-.02,1.055,.176,.045,.006);
 const tx=x+s*(w/2-.157);
 facePlate(root,'Панель выключателей',ink,tx,2.008,z+.5985,.226,.069,.034,.001);
 for(const i of [-1,0,1])facePlate(root,'Выключатель',i===1?vermillion:paper,
  tx+i*.06,2.008,z+.5995,.029,.029,.014,.0008);
}

// No line of sight into the wet room. Ribbed diffuser, not glazing.
export function bathPanel(group,x,z,w,h){
 facePlate(group,'Шпон',ash,x,1.012,z+h/2+.0002,w-.011,1.939,.10,.0004);
 facePlate(group,'Фасад санузла',paper,x,1.012,z+h/2+.00065,w-.024,1.924,.094,.00048);
 const d=Math.min(w*.53,.356),p=z+h/2+.0013;
 facePlate(group,'Кольцо санузла',ink,x,1.47,p,d,d,d/2,.00065);
 facePlate(group,'Кромка плафона',ash,x,1.47,p+.0005,d-.023,d-.023,d/2,.00033);
 facePlate(group,'Матовый плафон',light,x,1.47,p+.00084,d-.049,d-.049,d/2,.0003,0,true);
 for(let i=-1;i<=1;i++)facePlate(group,'Паз',ink,x+i*.048,.214,p,.016,.112,.008,.00072);
}


export function sleepPanel({w,at,yaw},limit){
 const root=new T.Group();
 root.name='Спальная ниша';root.position.set(...at(0,0,0));root.rotation.y=yaw;
 const width=w-.012,top=Math.min(.91,limit-.036),h=top-.154,y=top-h/2;
 facePlate(root,'Основа изголовья',ash,0,y,-.985,width,h,.174,.022);
 facePlate(root,'Углубление',ink,0,y,-.97,width-.02,h-.02,.167,.008);
 facePlate(root,'Отражённый свет',light,0,y,-.960,width-.085,h-.085,.133,.008,.014,true);
 facePlate(root,'Рамка изголовья',paper,0,y,-.946,width-.012,h-.012,.166,.031,.042);
 facePlate(root,'Пробковая вставка',reed,0,y,-.955,width-.12,h-.12,.113,.015);
 // Switch and lamp are integrated in the head edge. No separate
 // cabinet or sockets take floor at the head of the bed.
 for(const s of [-1,1]){
  const x=s*(width/2-.155);
  facePlate(root,'Светильник',ink,x,top-.172,-.941,.108,.108,.054,.012);
  facePlate(root,'Рассеиватель',light,x,top-.172,-.931,.083,.083,.0415,.008,0,true);
  facePlate(root,'Клавиша',vermillion,x,top-.268,-.942,.048,.024,.012,.011);
  facePlate(root,'Мягкая панель',enamel,s*(width-.156)/4,.386,-.918,
   (width-.166)/2,.363,.087,.055).userData.finish='FABRIC';
 }
 return root;
}
