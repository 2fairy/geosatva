import {props} from './site-props.js';

// Metres, facing +Z. The seat centre is the placement origin.
export function lounge(){
 const {at,part,build}=props('Гостиная HD6');
 const soft=(...args)=>part('upholstery',...args);
 const board=(...args)=>part('stock',...args);
 const disc=(color,x,y,z,r,h,finish)=>part('barrel',color,x,y,z,r,h,r,0,0,0,finish);
 const bronze=0x43372b,oak=0xb68252,linen=0xe6d4bb;
 // Slim legs, upholstered apron and a split seat.
 for(const x of [-.805,.805])for(const z of [-.355,.35]){
  board(bronze,x,.079,z,.029,.158,.029,0,0,0,'metal');
  board(0xaf8353,x,.014,z,.031,.028,.031,0,0,0,'metal');
 }
 soft(0x505432,0,.205,0,1.77,.122,.87);
 soft(0x525732,0,.487,-.395,1.66,.541,.11);
 for(const side of [-1,1]){
  soft(0x64663d,.823*side,.386,0,.154,.453,.896);
  soft(0x727249,.374*side,.347,.044,.744,.176,.812);
  soft(0x74764a,.374*side,.618,-.205,.749,.458,.207,-.187);
  soft(side===1?0xc6ae91:linen,.568*side,.599,.002,.354,.354,.149,-.245,-side*.37,-side*.129);
 }
 // Overlapping folded strips carry the same weave over the edge of the seat.
 for(let i=0;i<18;i++){
  const u=.272+i*.021,fold=.011*Math.cos(i*1.6),tone=[1,3,14,16].includes(i)?0x675a50:0xbbaa95;
  soft(tone,u,.445+fold,.292,.027,.027,.319);
  soft(tone,u,.412+fold,.453,.027,.029,.091,.93);
  soft(tone,u,.262+fold,.494+fold,.027,.268,.024,-.069);
  board(tone,u,.106+fold,.505+fold,.007,.062,.007,-.08);
 }
 // Round, tightly bound rug. Its rear edge stops short of the front legs.
 const rugZ=1.38,r=.94;
 part('table',0x604e40,0,.005,rugZ,r,.01,r);
 part('table',0xa28b73,0,.011,rugZ,r-.009,.004,r-.009);
 part('table',0x756052,0,.014,rugZ,r-.038,.004,r-.038);
 part('table',0xb5a089,0,.017,rugZ,r-.044,.004,r-.044);
 // Tapered fabric shade with an exposed lower diffuser and curved stem.
 const x=-1.47,z=.89;
 disc(bronze,x,.015,z,.14,.03,'metal');
 board(bronze,x,.81,z,.018,1.58,.018,0,0,0,'metal');
 for(let i=0;i<8;i++){
  const a=Math.PI*(i+.5)/8;
  board(bronze,x+.138*(1-Math.cos(a)),1.6+.138*Math.sin(a),z,.057,.014,.014,0,0,Math.PI/2-a,'metal');
 }
 const sx=x+.276;
 board(bronze,sx,1.54,z,.016,.133,.016,0,0,0,'metal');
 for(let i=0;i<32;i++)at(sx,1.321,z,i*Math.PI/16,()=>{
  board(i%4?0xddb889:0xcfa97a,0,0,.199,.044,.342,.006,-.119);
 });
 disc(0xffe6ae,sx,1.158,z,.212,.009,'glow');
 disc(0xb28956,sx,1.489,z,.18,.009);
 return build();
}
