import {forestBreakfast} from './forest-breakfast.js';
import {BufferAttribute,MathUtils} from 'three';
import {gardenCar} from './garden-car.js';
import {gardenSeats} from './garden-seats.js';

const original=new WeakMap();
export function setGardenGround(g,site){
 const pos=g.attributes.position;
 if(!original.has(g))original.set(g,pos.array.slice());
 pos.array.set(original.get(g));
 const wear=new Float32Array(pos.count).fill(-1);
 if(site)for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i);
  wear[i]=Math.max(-1,Math.min(1,-site.distance(x,z)));
  for(const [p,r] of [[site.car,2.1],[site.seats,1.65]]){
   const t=MathUtils.smoothstep(Math.hypot(x-p.x,z-p.z),r,r+1.1);
   if(t<1)pos.setY(i,MathUtils.lerp(p.y,pos.getY(i),t));
  }
 }
 pos.needsUpdate=true;
 if(!g.attributes.wear)g.setAttribute('wear',new BufferAttribute(wear,1));
 else{g.attributes.wear.array.set(wear);g.attributes.wear.needsUpdate=true}
 g.computeVertexNormals();
}
export function furnish(group,site,height){
 if(!site)return;
 group.add(forestBreakfast(site,height));
 const car=gardenCar(),chairs=gardenSeats();
 for(const [o,p,yaw] of [[car,site.car,1.96],[chairs,site.seats,2.18]]){
  o.position.set(p.x,p.y-.008,p.z);o.rotation.y=site.angle+yaw;
  o.traverse(m=>{if(m.isMesh){m.receiveShadow=true;m.castShadow=!m.material.transparent}});
  group.add(o);
 }
}
