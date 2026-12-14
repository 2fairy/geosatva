import {props} from './site-props.js';
import {deckGround,deckTop,contains} from './deck.js';

function planter({part},scale,flower){
 const r=scale*.25;
 for(const [y,w,h,color] of [[.08,.75,.16,0xa48a67],[.29,.94,.33,0xc3aa86],[.48,1,.08,0xe2c69a],[.52,.88,.02,0x443423]])
  part('barrel',color,0,y*scale,0,w*r,h*scale,w*r);
 for(let i=0;i<22;i++){
  const a=i*2.4,v=.08+.15*(i%6)/5;
  part('stock',[0x536329,0x798735,0x3e5825][i%3],Math.sin(a)*v*scale,(.65+.07*Math.cos(i))*scale,Math.cos(a)*v*scale,
   .074*scale,.39*scale,.032*scale,.2+v*3,a);
  if(i%2===0)part('upholstery',flower,Math.sin(a)*v*scale*1.35,(.91+.1*Math.sin(i))*scale,Math.cos(a)*v*scale*1.35,
   .075*scale,.16*scale,.076*scale,.35,a);
 }
}

export function doorstep(plans,entry){
 const set=props('Керамика у двери');
 if(!entry?.userData.approach||entry.userData.vestibule)return set.build();
 const angle=entry.rotation.y;
 for(const [u,v,size,flower] of [[-1.52,.63,1.08,0xa072a4],[-1.02,.87,.7,0xc6b7cd]]){
  const x=entry.position.x+Math.cos(angle)*u+Math.sin(angle)*v,z=entry.position.z-Math.sin(angle)*u+Math.cos(angle)*v;
  const fits=plans.some(({rim,ring})=>[-.32,.32].every(dx=>[-.32,.32].every(dz=>{
   const p={x:x+dx,y:z+dz};
   return contains(rim,p)&&!contains(ring,p);
  })));
  if(fits&&Math.abs(u-entry.userData.approach.offset)>.85)
   set.at(x,deckTop-deckGround,z,angle,()=>planter(set,size,flower));
 }
 return set.build();
}

export function estateGarden(setting){
 const {house,pond,height}=setting;
 const set=props('Сад у воды'),{part,at}=set;
 const board=(...args)=>part('stock',...args),oak=0x9a6037,linen=0xeedaba;
 at(house.x,house.y,house.z,0,()=>{
  for(const [x,y,z] of [[-4,.43,4],[4.8,.43,4],[-4.2,3.804,2.7]])
   at(x,y,z,0,()=>planter(set,1.32,0xffedbe));
  at(-6.64,3.804,1.64,.18,()=>{
   part('barrel',0x684128,0,.4,0,.075,.8,.075);
   part('barrel',oak,0,.81,0,.69,.072,.69);
   for(const side of [-1,1])at(side*1.02,0,0,-side*1.57,()=>{
    for(const x of [-.24,.24])for(const z of [-.21,.21])board(oak,x,.24,z,.05,.48,.05);
    board(linen,0,.47,0,.58,.11,.5);
    for(let i=0;i<5;i++)board(oak,0,.56+i*.095,-.25,.57,.082,.055);
   });
  });
 });
 // A pair of recliners on the quiet bank, clear of the landing.
 const x=pond.x-4.4,z=pond.z+9.7;
 at(x,height(x,z),z,2.56,()=>{
  for(const side of [-1,1])at(side*.78,0,0,-side*.08,()=>{
   for(const u of [-.32,.32])for(const v of [-.66,.66])board(oak,u,.11,v,.067,.4,.067);
   board(oak,0,.29,0,.79,.095,1.96);
   part('upholstery',linen,0,.4,.35,.74,.14,1.23);
   part('upholstery',linen,0,.62,-.54,.74,.13,.78,.74);
   part('upholstery',0xfff6df,0,.78,-.56,.52,.2,.29,.74);
   for(let i=0;i<4;i++)board(i%2?0xa86644:0xeadaac,0,.49,.61+.07*i,.75,.024,.07);
  });
  part('barrel',0xb69773,0,.1,-.77,.32,.32,.32);
  part('barrel',oak,0,1.37,-.77,.038,2.68,.038);
  at(0,2.62,-.77,0,()=>{
   for(let i=0;i<48;i++)at(0,0,0,i*Math.PI/24,()=>{
    for(let j=0;j<4;j++){
     const v=.185+.37*j;
     board(i%6===0?0xc2a072:0xf0dcb5,0,-.32*v,v,(v+.19)*.139,.035,.42,.31);
    }
    if(i%6===0)board(oak,0,-.29,.7,.033,.036,1.46,.31);
   });
  });
 });
 for(const [dx,dz,size] of [[-1.5,11.4,.74],[.1,11.9,1.08],[1.3,11.3,.54],[5.5,9,.93],[7,4,.65],[6,-8,1.18],[-4,-11,.86]]){
  const x=pond.x+dx,z=pond.z+dz;
  for(let i=0;i<68;i++){
   const a=i*2.4,r=Math.sqrt(i/68)*size*(1+.18*Math.cos(3*a)),h=size*(.81-.44*r+.18*Math.sin(i));
   const u=x+r*Math.sin(a),v=z+r*Math.cos(a),y=height(u,v);
   board(i%2?0x58732b:0x405b29,u,y+h*.5,v,.095,h+.18,.135,.42,a);
   if(i%4===0)for(let k=0;k<6;k++){
    const b=k*2.4;
    part('floret',k%2?0xffe6bc:0xf3edc6,u+.076*Math.sin(b),y+h+.09+.045*Math.sin(i+b),v+.076*Math.cos(b),.071,.11,.07,.45,b);
   }
  }
 }
 return set.build();
}
