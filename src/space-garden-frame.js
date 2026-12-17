import {props} from './site-props.js';
import {ash,reed,ink} from './space-capsule.js';

const spruce=0x284741,graphite=0x1d3432,patina=0x59756b,brass=0xc39c5e;
const point=(ring,i)=>[ring.points[i][0],ring.y,ring.points[i][1]];
const tau=2*Math.PI;

// Visual study of a freestanding plant rack. No part attaches to a dome
// panel, and these decorative sections are not a structural specification.
export function gardenFrame({rings,feet}){
 const {part,build}=props('Оранжерея · шестигранная шпалера');
 function boss(color,x,y,z,r,h,yaw=0,profile='floret'){
  part(profile,color,x,y,z,r,h,r,0,yaw,0,'metal');
 }
 // Sculta's six-sided tube runs along +Y. Rectangular sections run
 // along +Z and maintain a level transverse axis on the inclined spans.
 function rod([x,y,z],[u,v,w],radius,color){
  const a=u-x,b=v-y,c=w-z;
  part('floret',color,(x+u)/2,(y+v)/2,(z+w)/2,radius,Math.hypot(a,b,c),radius,
   Math.atan2(Math.hypot(a,c),b),Math.atan2(a,c),0,'metal');
 }
 function rail([x,y,z],[u,v,w],width,height,color,finish='metal'){
  const a=u-x,b=v-y,c=w-z;
  part('stem',color,(x+u)/2,(y+v)/2,(z+w)/2,width,height,Math.hypot(a,b,c),
   -Math.atan2(b,Math.hypot(a,c)),Math.atan2(a,c),0,finish);
 }
 function bridge([x,y,z],[u,v,w]){
  const dx=u-x,dy=v-y,dz=w-z,length=Math.hypot(dx,dy,dz);
  const yaw=Math.atan2(dx,dz),cs=Math.cos(yaw),sn=Math.sin(yaw);
  const at=(d,s,h)=>[x+dx*d/length+cs*s,y+dy*d/length+h,z+dz*d/length-sn*s];
  // The continuous centre rail is the datum for the tray hangers. The
  // odd number of bays puts a free opening above the middle of the rail.
  const trim=dy===0?.037:.004;
  rail(at(trim,0,.025),at(length-trim,0,.025),.038,.034,graphite);
  for(const s of [-.041,.041]){
   rail(at(trim,s,.148),at(length-trim,s,.148),.023,.026,ash,'matte');
  }
  const bays=Math.max(3,2*Math.round(((length-.16)/.38-1)/2)+1);
  const pitch=(length-.16)/bays;
  for(let i=0;i<=bays;i++){
   const d=.08+i*pitch,seat=at(d,0,.025);
   part('stock',i===0||i===bays?brass:patina,...seat,.049,.043,.026,
    -Math.atan2(dy,Math.hypot(dx,dz)),yaw,0,'metal');
   if(i===bays)break;
   const peak=d+pitch/2;
   for(const s of [-.041,.041]){
    const crown=at(peak,s,.148);
    rod(seat,crown,.006,spruce);
    rod(crown,at(d+pitch,0,.025),.006,spruce);
    part('stock',spruce,...crown,.031,.034,.029,0,yaw,0,'metal');
    boss(brass,...at(peak,s,.168),.006,.007,yaw);
   }
   rail(at(peak,-.041,.148),at(peak,.041,.148),.013,.014,patina);
  }
 }
 function junction([x,y,z],supported){
  const yaw=Math.atan2(x,z);
  boss(spruce,x,y+.024,z,.078,.037,yaw);
  boss(graphite,x,y+.087,z,.045,.099,yaw,'capsuleRim');
  // The sleeve's flats must clear the round core, not just its corners.
  for(const h of [.052,.123])boss(brass,x,y+h,z,.054,.012,yaw);
  boss(spruce,x,y+.148,z,.081,.037,yaw);
  boss(supported?brass:patina,x,y+.171,z,.031,.012,yaw);
  for(let i=0;i<6;i++){
   const a=yaw+i*tau/6,X=x+.057*Math.cos(a),Z=z-.057*Math.sin(a);
   boss(brass,X,y+.17,Z,.0065,.009,a);
  }
  if(supported)boss(ink,x,y-.006,z,.063,.034,yaw);
 }
 function mast([x,h,z]){
  const yaw=Math.atan2(x,z),bottom=.13,top=h-.087;
  const at=(i,y,r=.045)=>{
   const a=yaw+Math.PI+i*tau/3;
   return [x+r*Math.sin(a),y,z+r*Math.cos(a)];
  };
  // Low hexagonal shoe with a separate sole, adjustable ferrules and
  // three exposed fasteners between the uprights.
  boss(ink,x,.004,z,.084,.008,yaw);
  boss(spruce,x,.019,z,.093,.022,yaw);
  boss(brass,x,.035,z,.025,.01,yaw);
  boss(ink,x,.044,z,.015,.01,yaw);
  const count=2*Math.round((top-bottom)/.52),step=(top-bottom)/count;
  for(let i=0;i<3;i++){
   boss(ink,...at(i+.5,.033,.068),.012,.006,yaw,'capsuleRim');
   boss(brass,...at(i+.5,.042,.068),.0085,.013,yaw);
   const [u,,v]=at(i,0);
   // A warm ash inlay faces the open centre, with two painted uprights
   // outside. The three-dimensional zigzag stays inside the shoe.
   part('floret',i?graphite:reed,u,(h+.03)/2,v,.016,h-.03,.016,0,yaw,0,i?'metal':'matte');
   boss(spruce,u,.075,v,.023,.09,yaw);
   boss(brass,u,.124,v,.021,.015,yaw);
   boss(spruce,u,h-.059,v,.022,.088,yaw);
   for(let j=0;j<count;j++){
    const y=bottom+j*step,k=j%2;
    rod(at(i+k,y),at(i+1-k,y+step),.0046,patina);
    if(j&&!(j%2)){
     rod(at(i,y),at(i+1,y),.005,spruce);
     boss(j%4?spruce:brass,u,y,v,.019,.016,yaw);
    }
   }
  }
 }

 for(const [k,ring] of rings.entries())for(let i=0;i<6;i++){
  const p=point(ring,i),standing=k===0&&feet.includes(i);
  junction(p,standing);
  bridge(p,point(ring,(i+1)%6));
  if(standing)mast(p);
  if(k)bridge(point(rings[k-1],i),p);
 }
 const root=build();
 let triangles=0;
 for(const mesh of root.children){
  const metal=mesh.material.metalness>.4;
  mesh.name=metal?'Сталь и латунь':'Ясень';
  mesh.userData.role='frame';
  mesh.userData.finish=metal?'METAL':'WOOD';
  triangles+=mesh.count*mesh.geometry.attributes.position.count/3;
 }
 root.userData.triangles=triangles;
 return root;
}
