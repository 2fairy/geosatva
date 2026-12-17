import * as T from 'three';
import {rng} from './poslesvet.js';

// KASANE pass 1, environment.js. Seven of the original four-vertex blades
// share each placement matrix. Dark roots stay below the bright tips.
function tuft(first=0,blades=7){
 const geometry=new T.BufferGeometry(),positions=[],indices=[],colors=[],random=rng(413);
 const blade=[[-.015,0,0],[.015,0,0],[.025,.17,.01],[.01,.32,.045]];
 for(let i=0;i<7;i++){
  const angle=random()*2*Math.PI,r=Math.sqrt(random())*.135;
  const rotation=new T.Euler(0,random()*2*Math.PI,(random()-.5)*.8);
  const size=.3+random()*.9;
  if(i<first||i>=first+blades)continue;
  for(const [x,y,z] of blade){
   const q=new T.Vector3(x,y,z).applyEuler(rotation).multiplyScalar(size);
   positions.push(q.x+r*Math.cos(angle),q.y,q.z+r*Math.sin(angle));
   const value=.32+3.65*y;
   colors.push(value,value,value*.92);
  }
  const k=(i-first)*4;indices.push(k,k+1,k+2,k,k+2,k+3);
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

// Keep both roots and the tip of every blade, omitting only the bend beyond
// the distance at which it is legible. Share positions, normals and tints.
export function distantTuft(source){
 const g=new T.BufferGeometry(),indices=[];
 for(const [name,attribute] of Object.entries(source.attributes))g.setAttribute(name,attribute);
 for(let i=0;i<source.attributes.position.count;i+=4)indices.push(i,i+1,i+3);
 g.setIndex(indices);
 return g;
}

// Each layer owns its random sequence, independent of how many frames it
// takes to grow. Draw a prefix of the cache when loading or reducing detail.
function layer(mesh,attemptLimit,scatter){
 let attempts=0,generated=0;
 return (target,budget)=>{
  const previous=mesh.count,from=generated;
  mesh.count=generated;
  while(mesh.count<target&&attempts<attemptLimit&&budget.left>0){
   budget.left--;attempts++;scatter();
  }
  generated=mesh.count;
  if(generated>from){
   for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
    attr.addUpdateRange(from*attr.itemSize,(generated-from)*attr.itemSize);
    attr.needsUpdate=true;
   }
  }
  mesh.count=Math.min(generated,target);
  return previous!==mesh.count||generated<target&&attempts<attemptLimit;
 };
}

const patchAt=(x,z)=>.5+.24*Math.sin(x*1.53+Math.sin(z*1.7))+.22*Math.sin(z*2.15+x*.47);
const tau=Math.PI*2;
const tint=(color,random)=>color.setHSL(.18+random()*.08,.26,.25+random()*.3);

export function addGrass(batch,place,free,compact,dummy,color){
 const count=compact?10500:24000;
 const width=compact?1.8:1.42;
 const material={color:0xacb771,vertexColors:true,side:T.DoubleSide};
 const grass=batch('grass',tuft().scale(width,1,width),material,count);
 grass.boundingSphere=new T.Sphere(new T.Vector3(),23);
 const random=rng(19031);
 // Retain the original seven-blade placements in the first 21 metres.
 const near=layer(grass,count*3,()=>{
  const a=random()*tau,r=22*random()**.68,x=Math.cos(a)*r,z=Math.sin(a)*r;
  const patch=patchAt(x,z),fade=1-T.MathUtils.smoothstep(r,10,21);
  if(random()>fade*(.55+.65*patch))return;
  const size=(.43+random()*.32)*(.76+.56*patch)*(.5+.5*fade);
  dummy.rotation.set(0,random()*tau,0);
  dummy.scale.setScalar(size);
  tint(color,random);
  if(free(x,z,.24))place(grass,x,z,-.009);
 });
 const rings=[
  [12,30,13500,0],
  [23,45,11500,.25],
  [37,64,10000,.53]
 ].map(([inner,outer,capacity,delay],i)=>{
  // Reuse three of the longer KASANE blades. Widen their footprint as
  // sampling gets sparser, and blend both density and height at each seam.
  const limit=compact?Math.round(capacity*.45):capacity,span=2.1+i*.56;
  const g=tuft(3,3).scale(span,1,span);
  const mesh=batch('grass '+outer+'m',g,material,limit,grass);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),outer+2);
  const scatter=rng(3173+i*721),edge=i===2?10:6;
  const grow=layer(mesh,limit*4,()=>{
   const a=tau*scatter(),r=inner+(outer-inner)*scatter(),x=r*Math.cos(a),z=r*Math.sin(a);
   const fade=T.MathUtils.smoothstep(r,inner,inner+6)*(1-T.MathUtils.smoothstep(r,outer-edge,outer));
   const patch=patchAt(x,z);
   if(scatter()>fade*(.54+.65*patch))return;
   const size=(.56+.42*scatter())*(.78+.48*patch)*(.55+.45*fade);
   dummy.rotation.set(0,tau*scatter(),0);
   dummy.scale.setScalar(size);
   tint(color,scatter);
   if(free(x,z,.22*span*size))place(mesh,x,z,-.018);
  });
  return (progress,density,budget)=>{
   const coverage=Math.max(i===0?.04:0,T.MathUtils.smoothstep(progress,delay,delay+.47));
   const changed=grow(Math.round(limit*coverage*density),budget);
   mesh.visible=mesh.count>0;
   return changed;
  };
 });
 const update=(progress,quality,attempts=4096)=>{
  const budget={left:attempts};
  const density=T.MathUtils.lerp(.18,.48+.52*quality,T.MathUtils.smoothstep(progress,0,.36));
  let changed=near(Math.round(count*density),budget);
  for(const grow of rings)changed=grow(progress,.39+.61*quality,budget)||changed;
  return changed;
 };
 // Seed enough cover for the first paint, even before the auto tier is known.
 update(0,1,compact?5200:12000);
 return update;
}
