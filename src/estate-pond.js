import * as T from 'three';
import {component} from './model-details.js';

const tau=2*Math.PI;
const shore=a=>1+.083*Math.cos(3*a+.6)+.047*Math.sin(5*a-.7)+.018*Math.cos(9*a);
export function pondRadius(x,z){
 const u=x/10,v=z/6.5;
 return Math.hypot(u,v)/shore(Math.atan2(v,u));
}
function waterPoint(a,r){
 const d=shore(a)*r;
 return [10*Math.cos(a)*d,0,6.5*Math.sin(a)*d];
}

// A normal perturbation over the locally horizontal surface keeps the same
// PMREM used elsewhere in the scene. The pass needs no second scene render.
function ripples(shader){
 shader.vertexShader='varying vec2 lakeXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n lakeXZ=position.xz;');
 shader.fragmentShader=`
  varying vec2 lakeXZ;
  float pondSeed(vec2 uv) {
   vec3 q=fract(uv.xyx*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
  }
  float pondNoise(vec2 uv) {
   vec2 i=floor(uv), f=fract(uv);
   f=f*f*(3.-2.*f);
   return mix(mix(pondSeed(i),pondSeed(i+vec2(1.,0.)),f.x),
              mix(pondSeed(i+vec2(0.,1.)),pondSeed(i+vec2(1.,1.)),f.x),f.y)-.5;
  }
 `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
  #include <normal_fragment_maps>
  vec2 lakeP=mat2(.94,.342,-.342,.94)*lakeXZ;
  float lakeFine=1.-smoothstep(.03,.13,length(fwidth(lakeP)));
  float wind=pondNoise(lakeP*.64);
  vec2 fetchP=lakeP+vec2(wind*.54,.28*wind+.10*pondNoise(lakeP*2.15));
  float swell=pondNoise(fetchP*vec2(.93,3.7));
  float ripple=pondNoise(fetchP*vec2(2.4,9.3));
  vec2 lakeGrad=vec2(.019*wind+.016*swell,.035*swell+lakeFine*.038*ripple);
  lakeGrad+=lakeFine*.021*vec2(pondNoise(fetchP*12.7),pondNoise(fetchP.yx*19.1));
  normal=normalize(normal+mat3(viewMatrix)*vec3(lakeGrad.x,0.,lakeGrad.y));`);
}

export function estatePond(night=false){
 const pond=new T.Group();
 pond.name='Лесной пруд';
 let seed=976;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const positions=[],colors=[],tint=new T.Color();
 function push(point,color,light=1){
  positions.push(...point);tint.setHex(color);
  colors.push(tint.r*light,tint.g*light,tint.b*light);
 }
 function face(a,b,c,color,light=1){
  push(a,color,light);push(b,color,light);push(c,color,light);
 }
 function flush(name,options){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,...options}));
  mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=name!=='lagoon';pond.add(mesh);
  positions.length=colors.length=0;
  return mesh;
 }
 // Gradual colour shift from the shaded centre to the mineral shoreline.
 const rings=[0,.58,.82,.96,1.08],palette=[0x123734,0x184342,0x23504b,0x4b6853,0x6a7954];
 for(let i=0;i<96;i++){
  const a=i*tau/96,b=(i+1)*tau/96;
  for(let j=1;j<rings.length;j++){
   const p=waterPoint(a,rings[j-1]),q=waterPoint(b,rings[j-1]);
   const r=waterPoint(a,rings[j]),s=waterPoint(b,rings[j]);
   push(p,palette[j-1]);push(s,palette[j]);push(r,palette[j]);
   if(j>1){push(p,palette[j-1]);push(q,palette[j-1]);push(s,palette[j])}
  }
 }
 const lake=flush('lagoon',{roughness:.16,metalness:.29,envMapIntensity:night?.99:1.24});
 lake.material.onBeforeCompile=ripples;
 const bank=waterPoint(Math.PI/2,1)[2];
 function beam(x,y,z,w,h,d,color,brightness=1){
  const g=component('stock',w,h,d,.005),p=g.attributes.position;
  for(let i=0;i<p.count;i++)push([p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z],color,brightness);
  g.dispose();
 }
 for(let i=0;i<25;i++)beam(0,.334,bank+1.05-.16*i,1.66,.052,.152,0xb88b5d,.74+.32*random());
 for(const side of [-1,1]){
  beam(.62*side,.226,bank-.87,.113,.163,4,0x644333);
  for(const z of [-2.65,-1.06,.32]){
   beam(.76*side,-.23,bank+z,.117,1.45,.117,0x85604a);
   beam(.76*side,.5,bank+z,.13,.025,.13,0x433934);
  }
 }
 flush('jetty',{roughness:.79});
 // Irregular reed beds leave the dock and the middle of the pond open.
 for(const centre of [-2.8,-1.76,-.55,.18,.94,2.1,2.72]){
  for(let i=0;i<52;i++){
   const a=centre+(random()-.5)*.51,r=.872+random()*.19;
   const [x,,z]=waterPoint(a,r),y=Math.min(-.03,(r-1)*1.6-.06);
   const h=.41+.68*random(),tone=.56+.62*random();
   for(let j=0;j<4;j++){
    const phi=j*2.4+i,dx=Math.cos(phi),dz=Math.sin(phi),w=.018+.014*random();
    const length=h*(.55+.45*random()),reach=.1+random()*.29;
    const left=[x-w*dz,y,z+w*dx],right=[x+w*dz,y,z-w*dx];
    const mid=[x+reach*.22*dx,length*.62,z+reach*.22*dz];
    const tip=[x+reach*dx,length,z+reach*dz];
    const m1=[mid[0]-w*dz,mid[1],mid[2]+w*dx],m2=[mid[0]+w*dz,mid[1],mid[2]-w*dx];
    const reed=j===3?0x9b9342:0x66833c;
    face(left,right,m1,reed,tone);face(m1,right,m2,reed,tone);face(m1,m2,tip,reed,tone*1.14);
   }
   if(i%3===0){
    for(const [u,v] of [[.009,0],[0,.009]]){
     const ribbon=(base,top,w,color)=>{
      const p=[x-u*w,base,z-v*w],q=[x+u*w,base,z+v*w];
      const b=[x-u*w,top,z-v*w],c=[x+u*w,top,z+v*w];
      face(p,q,b,color);face(b,q,c,color);
     };
     ribbon(y,h,1,0x8c873b);ribbon(h,h+.145,2,0x69391e);
    }
   }
  }
 }
 for(const centre of [-2.47,-.4,.75,2.52]){
  for(let j=0;j<24;j++){
   const [x,,z]=waterPoint(centre+(random()-.5)*.46,.57+random()*.26);
   const r=.068+.087*random(),phi=random()*tau,y=.012+random()*.009;
   const p=a=>[x+r*Math.cos(a),y+.009,z+r*.88*Math.sin(a)];
   const brightness=.8+.42*random();
   for(let k=0;k<11;k++)face([x,y,z],p(phi+(k+1)*tau/12),p(phi+k*tau/12),0x6e933c,brightness);
   if(j%5===0)for(let k=0;k<9;k++){
    const a=phi+k*tau/9;
    face([x,y+.01,z],[x+.065*Math.cos(a),y+.064,z+.065*Math.sin(a)],
     [x+.037*Math.cos(a+.95),y+.035,z+.037*Math.sin(a+.95)],0xffebcc);
   }
  }
 }
 flush('reeds',{side:T.DoubleSide,roughness:.76});
 return pond;
}
