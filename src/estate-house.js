import * as T from 'three';
import {component} from './model-details.js';

// Two recessed garden galleries, an offset upper storey and a masonry spine.
// Dimensions in metres, origin at the centre of the foundation, +Z to water.
export function estateHouse(night=false){
 const house=new T.Group();
 house.name='Лесная резиденция';
 const finishes={
  masonry:{roughness:.88},
  bronze:{roughness:.36,metalness:.58},
  glazing:{roughness:.135,metalness:.5,envMapIntensity:1.55,transparent:true,opacity:night?.24:.74,depthWrite:false},
  lantern:{roughness:.72,emissive:0xffaf54,emissiveIntensity:night?1.75:.065}
 };
 const batches=new Map(),stone=0xbcb29f,oak=0x9a6541,metal=0x323535,glass=0x426064;
 const palette=[0xb4a995,0xc0b9a7,0xa39a8b,0xc7bda7,0xb6aea1];
 function box(color,x,y,z,w,h,d,kind='masonry',bevel=0){
  const g=bevel?component('stock',w,h,d,bevel):new T.BoxGeometry(w,h,d);
  if(!batches.has(kind))batches.set(kind,{p:[],n:[],c:[]});
  const {p,n,c}=batches.get(kind),tint=new T.Color(color);
  const {position:p0,normal:n0}=g.attributes;
  for(let i=0;i<(g.index?.count??p0.count);i++){
   const j=g.index?g.index.getX(i):i;
   p.push(p0.getX(j)+x,p0.getY(j)+y,p0.getZ(j)+z);
   n.push(n0.getX(j),n0.getY(j),n0.getZ(j));
   c.push(tint.r,tint.g,tint.b);
  }
  g.dispose();
 }
 const frame=(...args)=>box(metal,...args,'bronze');
 const lamp=(...args)=>box(0xffdfae,...args,'lantern');
 const pane=(...args)=>box(glass,...args,'glazing');
 // Deep eaves have a warm soffit, a recessed brass light line and a metal cap.
 function roof(x,y,z,w,d){
  box(oak,x,y+.055,z,w-.22,.11,d-.2);
  box(0x363938,x,y+.225,z,w,.23,d,'bronze',.025);
  box(0x737573,x,y+.357,z,w+.04,.034,d+.04,'bronze');
  lamp(x,y+.008,z+d/2-.45,w-.85,.022,.035);
  for(const sign of [-1,1])frame(x+sign*(w/2-.56),y-1.49,z+d/2-.51,.145,3,.145);
 }
 // Slabs, floating lower steps and the sheltered terrace.
 box(0x655f58,0,.135,-.6,18.3,.27,9.12);
 box(stone,0,.35,-.3,18.8,.16,10.2,'masonry',.025);
 for(let i=0;i<2;i++)box(stone,1,.072+i*.143,5.1-i*.15,6,.144,.6-i*.3);
 // Timber galleries wrap the sides. Recessed rooms give glass real depth.
 function storey(x,floor,z,w,d,bays){
  const y=floor+1.5,front=z+d/2,back=z-d/2;
  box(0x4e4236,x,y,z-.18,w-.7,3,d-1.6);
  for(const side of [-1,1]){
   const edge=x+side*w/2;
   pane(edge,y,z,.025,2.97,d);
   for(let i=0;i<=5;i++)frame(edge,y,back+i*d/5,.115,3,.074);
   for(let i=0;i<3;i++)lamp(edge-side*.315,y,back+1.25+i*1.7,.035,2.55,1.48);
  }
  for(const sign of [-1,1]){
   const plane=sign===1?front:back;
   pane(x,y,plane,w,2.98,.026);
   for(let i=0;i<bays;i++){
    const step=w/bays,cx=x-w/2+(i+.5)*step;
    const lit=i%4!==1;
    box(lit?0xeed4b6:0x544333,cx,y,plane-sign*(sign===1?.93:.55),step-.035,2.95,.055,lit?'lantern':'masonry');
    frame(cx-step/2,y,plane,.068,3,.12);
    if(i%3===0)box(0xb7a58d,cx-.29*step,y,plane-sign*.24,step*.24,2.95,.05);
   }
   for(const dy of [-1.46,1.15,1.46])frame(x,y+dy,plane,w,.065,.09);
  }
  for(const sign of [-1,1])for(let i=0;i<12;i++){
   const tint=[0xa0724d,0x95623d,0x895b3e][i%3];
   box(tint,x+sign*(w/2-.09-.145*i),y,front+.16,.084,3,.21);
   box(tint,x+sign*(w/2+.1),y,back+.12+i*.145,.18,3,.088);
  }
 }
 storey(0,.43,-.38,16.9,7.24,12);
 roof(0,3.43,-.25,18.65,9.5);
 storey(1.42,3.804,-.89,12.85,5.8,9);
 roof(1.42,6.804,-.66,14.48,7.99);
 // Slim balustrade on the roof terrace, posts behind the cap.
 pane(-5.83,4.32,3.4,5.7,.95,.023);
 frame(-5.83,4.81,3.4,5.7,.052,.054);
 for(let i=0;i<5;i++)frame(-8.66+i*1.41,4.3,3.4,.046,1,.05);
 pane(-8.65,4.32,-.24,.023,.95,7.25);
 frame(-8.65,4.81,-.24,.05,.052,7.25);
 // Staggered split stone courses form two asymmetrical anchor piers.
 function pier(x,z,w,h,rows){
  const y=.43+h/2;
  box(0x716b60,x,y,z,w,h,1.12);
  for(let i=0;i<rows;i++){
   const seam=w*(i%2?.28:.65),step=h/rows;
   for(const [offset,width] of [[0,seam],[seam,w-seam]])
    box(palette[(i+(offset?3:0))%5],x-w/2+offset+width/2,.43+(i+.5)*step,z+.59,width-.015,step-.013,.066);
  }
  frame(x,.46+h,z,w+.12,.077,1.39);
  lamp(x,.43+1.63,z+.65,.072,.77,.07);
 }
 pier(-2.44,3.32,2.1,7.68,22);
 pier(6.11,3.49,1.08,3.04,9);
 // Double leaf entrance and vertical bronze pulls.
 for(const side of [-1,1]){
  box(oak,-.37+.49*side,1.70,3.39,.96,2.54,.12);
  frame(-.37+.1*side,1.67,3.51,.036,1.18,.052);
 }
 for(const [name,{p,n,c}] of batches){
  const g=new T.BufferGeometry();
  for(const [key,a] of [['position',p],['normal',n],['color',c]])g.setAttribute(key,new T.Float32BufferAttribute(a,3));
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,...finishes[name]}));
  mesh.name=name;mesh.castShadow=name!=='glazing';mesh.receiveShadow=true;
  house.add(mesh);
 }
 return house;
}
