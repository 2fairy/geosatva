import {pondRadius} from './estate-pond.js';
import {props} from './site-props.js';

// Pond-local metres, Y=0 at the waterline. The jetty approaches from +Z.
export function pondBoat(){
 const {part,at,build}=props('Лодка у причала');
 const bank=6.5/pondRadius(0,6.5);
 const stock=(...args)=>part('stock',...args);
 const brass=0xbd9054,rope=0xe0bd87,oak=0xd59757;
 function span(tint,[x,y,z],[u,v,w],width,height=width){
  const dx=u-x,dy=v-y,dz=w-z;
  stock(tint,(x+u)/2,(y+v)/2,(z+w)/2,width,height,Math.hypot(dx,dy,dz)+.006,
   -Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz));
 }
 // A fine bow, a broader stern, and a raised sheer at both ends.
 const length=1.86;
 const beam=t=>.71*(1-.82*t*t-.17*t);
 const sheer=t=>.375+.15*t*t+.04*t;
 const rail=(t,side,level)=>[t*length,sheer(t)-.082*level,side*beam(t)*(1-.075*level)];
 const boatZ=bank-3.88;
 at(.42,0,boatZ,0,()=>{
  const boards=[0xe9b56c,0x743c26,0xa05a32,0x844022,0x99512e,0x633225,0x39251d];
  for(let i=0;i<16;i++){
   const a=i/8-1,b=a+.125,t=(a+b)/2;
   for(const side of [-1,1]){
    boards.forEach((tone,k)=>span(tone,rail(a,side,k),rail(b,side,k),k?.057:.077,k?.096:.045));
    if(i%2===0)span(0x653923,rail(a,side,.35),rail(a,side,4),.072,.062);
   }
   // The floorboards sit above the opaque water surface.
   stock(i%2?0x93542e:0xa56539,t*length,.046+.057*t*t,.0,.239,.05,beam(t)*1.5);
  }
  for(const t of [-1,1]){
   const h=sheer(t);
   stock(0x70381f,t*length,h*.5,0,.066,h+.045,Math.max(.09,beam(t)*2));
   stock(oak,t*length,h,0,.09,.04,Math.max(.11,beam(t)*2+.04));
  }
  for(const t of [-.67,-.1,.52]){
   stock(0x573523,t*length,.23,0,.17,.054,beam(t)*1.76);
   stock(0xd89a5d,t*length,.28,0,.25,.055,beam(t)*1.83);
   for(const side of [-1,1]){
    stock(0x6a4328,t*length,.157,side*beam(t)*.67,.105,.17,.044);
    part('barrel',brass,t*length,.31,side*beam(t)*.72,.016,.009,.016,0,0,0,'metal');
   }
  }
  // Leather collars and flattened blades on a pair of oars laid across the thwarts.
  for(const side of [-1,1])at(-.08,.333,.18*side,.085*side,()=>{
   part('barrel',oak,.17,0,0,.025,1.96,.025,0,0,Math.PI/2);
   part('barrel',0x56352a,.32,0,0,.033,.24,.033,0,0,Math.PI/2);
   stock(0xe2ab61,-1.06,0,0,.58,.035,.126);
   stock(0x77412c,-1.28,0,0,.034,.038,.128);
  });
 });
 // Slack painter running from the bow through the forward mooring post.
 const line=t=>[.76+1.52*t,.46+.1*t-.74*t*(1-t),bank-2.65-1.23*t];
 for(let i=0;i<10;i++)span(rope,line(i/10),line((i+1)/10),.021);
 const coil=t=>[.37+(.08+.175*t)*Math.cos(10*Math.PI*t),.378,bank-2.35+(.08+.175*t)*Math.sin(10*Math.PI*t)];
 for(let i=0;i<72;i++)span(rope,coil(i/72),coil((i+1)/72),.032);
 span(rope,coil(1),line(0),.024);
 // A striped linen towel runs over the side facing the camera.
 for(let i=0;i<15;i++){
  const z=bank-2.2+i*.043,h=.377+.008*Math.sin(i*1.52);
  const tone=[1,3,11,13].includes(i)?0x516878:0xf3ebd7;
  stock(tone,.529,h,z,.658,.025,.047);
  stock(tone,.85+.009*Math.sin(i*1.52),h-.157,z,.027,.338,.047);
  stock(0xe4d8c0,.856,h-.345,z,.014,.049,.016);
 }
 return build();
}
