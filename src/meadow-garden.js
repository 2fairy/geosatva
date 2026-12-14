import * as T from 'three';
import {gardenStone} from './forest-layout.js';
import {rng} from './poslesvet.js';
import {REFERENCE_NATURE_SOLIDS} from './quality-nature-assets.js';

// KASANE pass 1 stone. Weld the UV seam before smoothing, and vary the
// moss line across the lower face so it follows the irregular surface.
function stone(){
 const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position;
 const vertices=[],indices=[],byPoint=new Map();
 const colors=[],tint=new T.Color(),moss=new T.Color(.48,.62,.34);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const key=[x,y,z].map(v=>Math.round(v*1e5)).join(',');
  if(byPoint.has(key)){indices.push(byPoint.get(key));continue}
  const index=vertices.length/3;
  byPoint.set(key,index);indices.push(index);
  const grain=Math.sin(x*13-z*8);
  const n=.95+Math.sin(x*5+y*3+z*4)*.08+grain*.025;
  vertices.push(x*n,y*n,z*n);
  const weight=1-T.MathUtils.smoothstep(y+.10*grain+.13*Math.sin(z*7+x*3),-.13,.46);
  tint.setScalar(.96+grain*.04).lerp(moss,weight*.87);
  colors.push(...tint);
 }
 const rounded=new T.BufferGeometry();
 rounded.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 rounded.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 rounded.setIndex(indices);rounded.computeVertexNormals();return rounded;
}

export function addGarden(batch,place,free,descriptors,dummy,color){
 const anchors=descriptors.filter(gardenStone);
 if(!anchors.length)return;
 const rocks=batch('stones',stone(),{color:0xa59f90,vertexColors:true},anchors.length*7);
 rocks.castShadow=true;
 const petals=batch('petals',new T.CircleGeometry(1,5).rotateX(-Math.PI/2),{color:0xebafa9,side:T.DoubleSide},anchors.length*55);
 const tau=Math.PI*2;
 for(const d of anchors){
  // Each anchor keeps its own scatter when a different rock moves.
  let seed=3737;
  for(const c of d.id??d.familyId)seed=Math.imul(seed^c.charCodeAt(0),16777619);
  const rand=rng(seed),shape=REFERENCE_NATURE_SOLIDS[d.familyId],scale=d.scale??1;
  const radius=shape.radius*scale,heading=d.rotation??0,drift=rand()*tau;
  dummy.rotation.set(0,heading,0);
  dummy.scale.set(shape.width*.48*scale,shape.height*1.12*scale,shape.depth*.48*scale);
  color.setHSL(.13+rand()*.07,.09,.58+rand()*.18);
  if(free(d.x,d.z,radius))place(rocks,d.x,d.z,-shape.height*.09*scale);
  for(let i=0;i<6;i++){
   const a=drift+(rand()-.5)*2.8+(i%3===0?Math.PI:0);
   const size=radius*(.07+.23*rand()**2),r=radius*(.86+.5*rand())+size*.5;
   const x=d.x+Math.cos(a)*r,z=d.z+Math.sin(a)*r;
   dummy.rotation.set(rand()*.35,rand()*tau,rand()*.28);
   dummy.scale.set(size*1.35,size*(.58+rand()*.36),size);
   color.setHSL(.13+rand()*.1,.12,.43+rand()*.31);
   if(free(x,z,size*1.55))place(rocks,x,z,-size*.17);
  }
  for(let i=0;i<55;i++){
   const a=drift+(rand()-.5)*(i%4?2.3:tau),r=radius+rand()**2*1.6;
   const x=d.x+Math.cos(a)*r,z=d.z+Math.sin(a)*r;
   dummy.rotation.set(rand()*.24,rand()*tau,rand()*.24);
   dummy.scale.set(.013,1,.023).multiplyScalar(.65+rand()*.75);
   color.setScalar(.6+rand()*.6);
   if(free(x,z,.04))place(petals,x,z,.007);
  }
 }
}
