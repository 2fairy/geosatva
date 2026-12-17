import {Color,Float32BufferAttribute} from 'three';
import {props} from './site-props.js';
import {deckGround,deckTop,contains} from './deck.js';
import {outdoorPlants} from './space-kasane.js';

function planter({part},scale){
 // Soil at .530 × scale buries the original .527 root just below it.
 // The rolled rim is 10.5–19.8 mm higher across the three pot sizes.
 const r=scale*.25,h=scale*.545;
 part('planter',0xffffff,0,h/2,0,r,h,r);
}

function planted(set,spots){
 const root=set.build(),pot=root.children.find(o=>o.geometry.name==='Sculta · planter');
 if(pot){
  const {geometry,material}=pot,{position:p,normal:n}=geometry.attributes;
  const colors=new Float32BufferAttribute(new Float32Array(p.count*3),3);
  const clay=new Color(0xc8ab87),foot=new Color(0x986947),lip=new Color(0xe4cda6),soil=new Color(0x443024);
  // The Sculta recess closes at the growing surface. Its triangles
  // take the soil colour without a second, overlapping cylinder.
  for(let i=0;i<p.count;i+=3){
   const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
   const color=Math.abs(y-.4725)<1e-5?soil:y>.387?lip:y<-.44||y>.365?foot:clay;
   for(let j=i;j<i+3;j++){
    const x=p.getX(j),z=p.getZ(j),r=Math.hypot(x,z);
    const shade=color===soil?1-.38*r:1;
    colors.setXYZ(j,color.r*shade,color.g*shade,color.b*shade);
    // Smooth only around the lathe, keeping the lip's hard edges and
    // the inward normal on the return below the rim.
    const nx=n.getX(j),nz=n.getZ(j),radial=Math.hypot(nx,nz);
    if(radial>0&&r>0){
     const k=Math.sign(x*nx+z*nz)*radial/r;
     n.setXYZ(j,x*k,n.getY(j),z*k);
    }
   }
  }
  geometry.setAttribute('color',colors);
  material.vertexColors=true;material.roughness=.69;
 }
 return outdoorPlants(root,spots);
}

export function doorstep(plans,entry){
 const set=props('Керамика у двери'),spots=[];
 if(!entry?.userData.approach||entry.userData.vestibule)return set.build();
 const angle=entry.rotation.y,{width,offset}=entry.userData.approach;
 for(const [u,v,size,type] of [[-1.52,.63,1.08,'flower'],[-1.11,1.08,.7,'frond']]){
  const x=entry.position.x+Math.cos(angle)*u+Math.sin(angle)*v,z=entry.position.z-Math.sin(angle)*u+Math.cos(angle)*v;
  const fits=plans.some(({rim,ring})=>[-.32,.32].every(dx=>[-.32,.32].every(dz=>{
   const p={x:x+dx,y:z+dz};
   return contains(rim,p)&&!contains(ring,p);
  })));
  const r=.27*size;
  if(!fits||Math.abs(u-offset)<=Math.max(.85,width/2+r+.065))continue;
  set.at(x,deckTop-deckGround,z,angle,()=>planter(set,size));
  spots.push({type,x,y:deckTop-deckGround+.527*size,z,r,h:.58*size,yaw:angle});
 }
 return planted(set,spots);
}

export function estateGarden(setting){
 const {house,pond,height}=setting;
 const set=props('Сад у воды'),{part,at}=set,spots=[];
 const board=(...args)=>part('stock',...args),oak=0x9a6037,linen=0xeedaba;
 at(house.x,house.y,house.z,0,()=>{
  for(const [x,y,z] of [[-4,.43,4],[4.8,.43,4],[-4.2,3.804,2.7]]){
   at(x,y,z,0,()=>planter(set,1.32));
   spots.push({type:'terrace',x:house.x+x,y:house.y+y+.527*1.32,z:house.z+z,r:.38,h:.74,yaw:x+z});
  }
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
  // Keep the existing seven groups, with woody growth inside, rushes
  // on the wet side and a low, irregular edge following the terrain.
  for(let i=0;i<11;i++){
   const a=Math.atan2(-dx,-dz)+2.4*i,r=Math.sqrt(i/11)*size*(1+.15*Math.cos(3*a));
   const u=x+r*Math.sin(a),v=z+r*Math.cos(a),k=size*(.9+.16*Math.cos(i+dx));
   const wet=i>0&&i<=6&&Math.hypot(u-pond.x,v-pond.z)<Math.hypot(dx,dz);
   const [type,span,h]=i===0?['bank',.66,.86]:wet?['rush',.34,.88]:['tuft',.36,.41];
   if(setting.distance(u,v)<=span*k||setting.deck(u,v)!=null)continue;
   spots.push({type,x:u,y:height(u,v)-.025,z:v,r:span*k,h:h*k,yaw:a});
  }
 }
 return planted(set,spots);
}
