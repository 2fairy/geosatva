import * as T from 'three';
import {component} from './model-details.js';

const layouts=new WeakMap(),ground=()=>-.09;
const ease=t=>t*t*(3-2*t);
const cell=x=>Math.floor(x*3);
const bin=(i,j)=>i*65536+j;
const along=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// Use the two top facets of the Sculta blank as a patch. Map the first
// axis to distance out from the floor and the other to the next station.
// No underside, plinth or outer vertical wall survives in the earthwork.
function patch(){
 const g=component('stem'),{position,normal}=g.attributes,indices=[];
 for(let i=0;i<position.count;i++){
  if(normal.getY(i)>.99)indices.push(Number(position.getX(i)>0)+2*Number(position.getZ(i)>0));
 }
 g.dispose();
 return indices;
}
const facets=patch();

function layout(plan){
 const c=plan.canopy??plan.shell;
 if(!c?.floor?.length)return null;
 if(layouts.has(c))return layouts.get(c);
 const p=c.floor.filter(([x,z],i,a)=>Math.hypot(x-a.at(i-1)[0],z-a.at(i-1)[1])>1e-6);
 if(p.length<3)return null;
 if(p.reduce((sum,[x,z],i)=>sum+p.at(i-1)[0]*z-p.at(i-1)[1]*x,0)<0)p.reverse();
 const n=p.length,centre=p.reduce(([u,v],[x,z])=>[u+x/n,v+z/n],[0,0]);
 const normals=p.map(([x,z],i)=>{
  const [u,v]=p[(i+1)%n],d=Math.hypot(u-x,v-z);
  return [(v-z)/d,(x-u)/d];
 });
 // The planning polygon runs along the inner lining. The outside feet
 // and the bases of both jambs must still land entirely on level soil.
 let overhang=0;
 for(const [x,y,z] of c.corners??[])if(y<.001){
  for(let i=0;i<n;i++){
   const [u,v]=p[i],[a,b]=normals[i];
   overhang=Math.max(overhang,(x-u)*a+(z-v)*b);
  }
 }
 const pad=overhang+.105;
 const mitres=normals.map(([a,b],i)=>{
  const [u,v]=normals.at(i-1),d=1+a*u+b*v;
  return [(u+a)/d,(v+b)/d];
 });
 const stations=[];
 for(let i=0;i<n;i++){
  const j=(i+1)%n,l=p[i],r=p[j];
  const count=Math.ceil(Math.hypot(r[0]-l[0],r[1]-l[1])/.139);
  for(let k=0;k<count;k++){
   const [x,z]=along(l,r,k/count),[u,v]=along(mitres[i],mitres[j],k/count);
   const shoulder=.80+.08*Math.sin(2.8*x+1.4*z)+.045*Math.sin(4*z-3*x)+.016*Math.cos(8*x+5*z);
   stations.push([x+u*pad,z+v*pad,u*shoulder,v*shoulder]);
  }
 }
 const vertices=[],index=[],bins=new Map(),length=stations.length;
 function vertex(x,z,t){
  x=Math.fround(x);z=Math.fround(z);
  const a=ease(t),grain=.004*a*(1-a)*Math.sin(31*x+17*z)*Math.cos(23*z-53*x);
  vertices.push({x,z,t,a,grain});
 }
 vertex(...centre,0);
 const levels=[-.74,-.49,-.25,0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1];
 for(const t of levels)for(const [x,z,u,v] of stations){
  if(t<0)vertex(...along(centre,[x,z],1+t),0);
  else vertex(x+t*u,z+t*v,t);
 }
 for(let row=0;row<levels.length;row++)for(let i=0;i<length;i++){
  const j=(i+1)%length,b=1+row*length;
  const ids=[row?b+i-length:0,b+i,row?b+j-length:0,b+j];
  for(let k=0;k<facets.length;k+=3){
   const ia=ids[facets[k]],ib=ids[facets[k+1]],ic=ids[facets[k+2]];
   if(ia===ib||ia===ic||ib===ic)continue;
   const offset=index.length;
   index.push(ia,ib,ic);
   // Sparse bins let each footstep query only its local mesh triangles.
   const a=vertices[ia],q=vertices[ib],r=vertices[ic];
   for(let x=cell(Math.min(a.x,q.x,r.x));x<=cell(Math.max(a.x,q.x,r.x));x++){
    for(let z=cell(Math.min(a.z,q.z,r.z));z<=cell(Math.max(a.z,q.z,r.z));z++){
     const key=bin(x,z);
     if(!bins.has(key))bins.set(key,[]);
     bins.get(key).push(offset);
    }
   }
  }
 }
 const result={vertices,index,bins};
 layouts.set(c,result);
 return result;
}

const level=(v,terrain)=>v.t===0?0:Math.fround(v.a*terrain(v.x,v.z)+v.grain);
export function pitchHeight(plan,terrain=ground,x,z){
 const data=layout(plan);
 const nearby=data?.bins.get(bin(cell(x),cell(z)));
 if(!nearby)return terrain(x,z);
 const {vertices,index}=data;
 for(const i of nearby){
  const a=vertices[index[i]],b=vertices[index[i+1]],c=vertices[index[i+2]];
  const u=b.x-a.x,v=b.z-a.z,s=c.x-a.x,t=c.z-a.z,det=u*t-v*s;
  const q=((x-a.x)*t-(z-a.z)*s)/det,r=((z-a.z)*u-(x-a.x)*v)/det;
  if(q< -1e-8||r< -1e-8||q+r>1+1e-8)continue;
  if(!a.t&&!b.t&&!c.t)return 0;
  return (1-q-r)*level(a,terrain)+q*level(b,terrain)+r*level(c,terrain);
 }
 return terrain(x,z);
}

// Fine aggregate and flecks of crushed sandstone in one seamless tile.
// Mottling over several metres is added separately in vertex colours.
function soil(){
 const N=256,data=new Uint8Array(N*N*4);
 let state=937;
 function random(){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return state/4294967296;
 }
 const clamp=x=>Math.min(255,Math.max(0,x));
 // Periodic value noise gives wind-blown clumps without a pair of
 // intersecting sine waves reading as woven fabric at a grazing angle.
 function grain(n){
  const grid=Float32Array.from({length:n*n},()=>random()-.5);
  const get=(i,j)=>grid[(i%n)+(j%n)*n];
  return (x,z)=>{
   const a=x*n/N,b=z*n/N,i=Math.floor(a),j=Math.floor(b);
   const t=ease(a-i),s=ease(b-j);
   return (1-s)*((1-t)*get(i,j)+t*get(i+1,j))+s*((1-t)*get(i,j+1)+t*get(i+1,j+1));
  };
 }
 const gravel=grain(61),sand=grain(19),ochre=grain(6);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const v=(random()+random()-1)*38+13*gravel(x,z)+13*sand(x,z)+9*ochre(x,z);
  const i=4*(z*N+x);
  data[i]=158+v;data[i+1]=131+v;data[i+2]=98+v;data[i+3]=255;
 }
 for(let i=0;i<1650;i++){
  const x=random()*N,z=random()*N,r=.53+random()**4*1.73,hue=random()*69-27;
  for(let u=Math.floor(x-r);u<=x+r;u++)for(let v=Math.floor(z-r);v<=z+r;v++){
   const dx=(u-x)/r,dz=(v-z)/r;
   if(dx*dx+dz*dz*1.58>1)continue;
   const k=4*((v+N)%N*N+(u+N)%N);
   for(let j=0;j<3;j++)data[k+j]=clamp(data[k+j]+hue-17*dz+8*dx);
  }
 }
 const map=new T.DataTexture(data,N,N);
 map.colorSpace=T.SRGBColorSpace;
 map.generateMipmaps=true;map.anisotropy=4;
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 return map;
}

export function pitchModel(plan,terrain=ground){
 const group=new T.Group(),data=layout(plan);
 group.name='Грунт под тентом';
 if(!data)return group;
 const positions=[],colors=[],uv=[];
 for(const point of data.vertices){
  const {x,z,t}=point;
  positions.push(x,level(point,terrain),z);
  // A continuous low-frequency warp breaks up the tile repeats in orbit.
  uv.push((x+.067*Math.sin(1.7*z+x))/.96,(z+.082*Math.cos(1.4*x-z))/.96);
  const tone=.96+.084*Math.sin(2.1*x+1.4*z)+.051*Math.cos(2.7*z-1.6*x)-.24*t;
  const fade=ease(Math.max(0,(t-.67)/.33));
  colors.push(tone,tone+.024*t,tone-.058*t,1-fade);
 }
 const g=new T.BufferGeometry();
 g.name='Sculta · graded soil';
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 g.setIndex(data.index);g.computeVertexNormals();
 const map=soil();
 const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0012,roughness:.985,
  vertexColors:true,transparent:true,alphaTest:.001});
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec4 layerA=texture2D(map,vMapUv);
   vec2 angled=mat2(.8,.6,-.6,.8)*vMapUv;
   vec4 layerB=texture2D(map,angled*.618+vec2(.19,.62));
   vec4 layerC=texture2D(map,angled.yx*.187);
   diffuseColor.rgb*=(layerA.rgb*.68+layerB.rgb*.32)*(.64+layerC.r*1.04);
  `);
 };
 material.addEventListener('dispose',()=>map.dispose());
 const mesh=new T.Mesh(g,material);
 mesh.name='Уплотнённый грунт';mesh.receiveShadow=true;
 // Render the feathered soil before the transparent tent film.
 mesh.renderOrder=-1;
 group.add(mesh);
 return group;
}
