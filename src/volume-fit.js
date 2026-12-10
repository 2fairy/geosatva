import {referenceShell} from './house-shell.js';
import {systemMesh} from './system-mesh.js';
import {sub,cross} from './geometry.js';

// Integrate the projected roof triangles clipped at standing height.
// A prism of standingHeight plus the room above it contributes its entire
// height. Exclude low perimeter storage. No allowance for beams or finishes.
export function standingVolume(faces,standingHeight=2.2){
 let area=0,volume=0;
 for(const {p,bottom} of faces){
  if(bottom)continue;
  const ring=[];
  for(const [i,a] of p.entries()){
   const b=p[(i+1)%p.length];
   if(a[1]>=standingHeight)ring.push(a);
   if((a[1]>=standingHeight)!==(b[1]>=standingHeight)){
    const t=(standingHeight-a[1])/(b[1]-a[1]);
    ring.push(a.map((x,j)=>x+t*(b[j]-x)));
   }
  }
  for(let i=2;i<ring.length;i++){
   const a=ring[0],b=ring[i-1],c=ring[i];
   const projected=cross(sub(b,a),sub(c,a))[1]/2;
   area+=projected;
   volume+=projected*(a[1]+b[1]+c[1])/3;
  }
 }
 return {area,volume};
}
const cache=new Map();
export function compensatedDimensions(system,{w,l,h},skirt=.403,maxCellArea,frontBay){
 if(system==='hexa'||h<=2.2)return {w,l,h};
 if(!Number.isFinite(skirt)||skirt<0||skirt>=h)throw new RangeError('Invalid skirt height');
 const key=[system,w,l,h,skirt,maxCellArea,frontBay].join('/');
 if(cache.has(key))return {...cache.get(key)};
 const evaluate=(kind,size)=>{
  const part={...size,h:size.h-skirt,frontBay};
  const source=kind==='hexa'?referenceShell(part):systemMesh(kind,part,maxCellArea);
  return standingVolume(source.faces.map(f=>({p:f.p.map(([x,y,z])=>[x,y+skirt,z])})));
 };
 const target=evaluate('hexa',{w,l,h}).volume*1.003;
 let best=Infinity,choice=null;
 const mm=x=>Math.round(x*1000)/1000;
 let factor=1;
 for(let i=0;i<12;i++){
  const size={w:mm(w*factor),l:mm(l*factor),h:mm(h*factor)};
  const {volume}=evaluate(system,size);
  const error=Math.abs(volume/target-1);
  if(volume>=target/1.003&&error<best){best=error;choice=size}
  const next=Math.max(1,Math.min(1.30,factor*(target/volume)**.25));
  if(error<.001||Math.abs(next-factor)<.0001)break;
  factor=next;
 }
 if(!choice)throw new RangeError('Не удалось сохранить полезный объём в пределах 30%');
 if(cache.size>=128)cache.clear();
 cache.set(key,choice);
 return {...choice};
}
