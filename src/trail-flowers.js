import {props} from './site-props.js';
import {rng} from './poslesvet.js';

// Patch centres follow the actual, edited paths. Only grow on unoccupied ground.
export function trailFlowers(site,free,height,compact){
 const {part,build}=props('Цветы вдоль тропы');
 const random=rng(5841),limit=compact?24:48;
 let patches=0;
 for(let i=0;i<1400&&patches<limit;i++){
  const x=random()*36-18,z=random()*29-11;
  const edge=site.distance(x,z);
  if(edge<.4||edge>2.7||!free(x,z,.24))continue;
  const violet=patches%4===0,angle=random()*6.28;
  patches++;
  for(let j=0;j<16;j++){
   const a=random()*6.28,t=random()**.5;
   const u=x+t*Math.sin(a)+Math.sin(angle)*t,v=z+t*Math.cos(a)+Math.cos(angle)*t;
   if(!free(u,v,.16)||site.distance(u,v)<.12)continue;
   const y=height(u,v),h=.22+random()*.23+(violet?.15:0),lean=.13*Math.sin(a);
   part('stem',0x768232,u,y+h*.49,v,.01,h+.04,.01,0,0,lean);
   const tip=u-h*.5*Math.sin(lean);
   if(violet){
    for(let k=0;k<4;k++){
     const r=.042-.006*k;
     part('floret',k%2?0xa38bcc:0x805abc,tip,y+h+k*.05,v,r,.065,r,0,a);
    }
   }else{
    part('floret',j%3?0xfff3cf:0xffbd3f,tip,y+h,v,.05,.019,.05,.33*Math.cos(a),a,-.25);
    part('floret',0xc68a29,tip,y+h+.012,v,.02,.018,.02);
   }
  }
 }
 const group=build();
 for(const mesh of group.children){mesh.castShadow=false;mesh.userData.groundDetail=true}
 return group;
}
