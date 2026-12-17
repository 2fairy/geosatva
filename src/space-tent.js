import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {add,sub,mul,dist,mag,cross,mean,unit,dot} from './geometry.js';

const states=new WeakMap();
const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const key=p=>p.map(x=>Math.round(x*1e6)).join('/');
const tau=2*Math.PI;
const canvas=0xf0e3c9,binding=0x9b8060,zip=0xe07734,metal=0x454e4a;

// Resolve T junctions before tessellation. The portal may stop halfway
// along an edge of a neighbouring polygon, even on the same roof face.
function patches(c){
 const all=c.panels.concat(c.door),points=new Map(),normals=new Map();
 for(const {p} of all)for(const v of p)points.set(key(v),v);
 function split({p,normal}){
  const poly=[];
  for(let i=0;i<p.length;i++){
   const a=p.at(i-1),b=p[i],d=sub(b,a),length=dot(d,d);
   if(length<1e-12)continue;
   const cuts=[];
   for(const v of points.values()){
    const t=((v[0]-a[0])*d[0]+(v[1]-a[1])*d[1]+(v[2]-a[2])*d[2])/length;
    if(t>1e-6&&t<1-1e-6&&dist(v,mix(a,b,t))<1e-6)cuts.push([t,v]);
   }
   poly.push(a,...cuts.sort((a,b)=>a[0]-b[0]).map(q=>q[1]));
  }
  const center=mean(poly);
  const n=dot(normal,sub(center,[0,c.peak*.3,0]))<0?mul(normal,-1):normal;
  if(dot(cross(sub(poly[0],center),sub(poly[1],center)),n)<0)poly.reverse();
  for(const a of poly)normals.set(key(a),add(normals.get(key(a))??[0,0,0],n));
  return {poly,center,n};
 }
 return {panels:c.panels.map(split),door:c.door.map(split),normals};
}

function membrane(patches,film,steps=8){
 const pos=[],uv=[],colors=[],index=[];
 for(const {center,poly,n} of patches){
  const start=pos.length/3,m=poly.length;
  const u=unit(cross(Math.abs(n[1])>.94?[0,0,1]:[0,1,0],n)),v=cross(n,u);
  const radius=Math.min(...poly.map((a,i)=>{
   const b=poly.at(i-1);
   return mag(cross(sub(a,center),sub(b,center)))/dist(a,b);
  }));
  const sag=Math.min(radius*.066,film?.021:.033),phase=dot(center,[3.2,4.7,2.1]);
  const tone=1+.022*Math.sin(phase);
  function vertex(q,t){
   const x=dot(q,u),y=dot(q,v);
   // Out by each corner the gullies converge on the tie. All displacement
   // vanishes on the hem, so unlike panels have exactly matching seams.
   const wave=Math.sin(x*28+y*9+phase)*Math.cos(y*31-x*8)+.53*Math.sin(31*x-13*y);
   const slack=(1-t*t)*(1+.47*t*t*wave);
   const p=t===1?q:sub(q,mul(n,sag*slack));
   pos.push(...p);
   uv.push(x/.074,y/.074);
   const shade=tone*(1-.12*t**9+.025*slack);
   colors.push(shade,shade,shade);
  }
  vertex(center,0);
  // Concentric rings have one more vertex along every side than the
  // preceding ring. Shared indices give smooth normals across fan joins.
  for(let j=1;j<=steps;j++){
   const outer=pos.length/3,inner=outer-m*(j-1);
   for(let i=0;i<m;i++)for(let k=0;k<j;k++){
    const edge=mix(poly[i],poly[(i+1)%m],k/j);
    vertex(j===steps?edge:mix(center,edge,j/steps),j/steps);
    const a=outer+i*j+k,b=outer+(i*j+k+1)%(m*j);
    const at=j===1?start:inner+(i*(j-1)+k)%(m*(j-1));
    index.push(at,a,b);
    if(k<j-1)index.push(at,b,inner+(i*(j-1)+k+1)%(m*(j-1)));
   }
  }
 }
 const g=new T.BufferGeometry();
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
  g.setAttribute(name,new T.Float32BufferAttribute(data,size));
 g.setIndex(index);g.computeVertexNormals();
 return g;
}

// A single ring still contains every hem vertex and every portal cut.
// The far neighbours have a closed flap, so both pieces share one buffer.
export function distantMembrane(c){
 const patch=patches(c),film=c.cover==='film';
 const geometry=membrane(patch.panels.concat(patch.door),film,1);
 // Fold the distant weave's average albedo into the vertex tints.
 const colors=geometry.attributes.color.array;
 for(let i=0;i<colors.length;i++)colors[i]=Math.min(1,colors[i]*(film?1:.86));
 geometry.deleteAttribute('uv');
 return {geometry,color:film?0xc2ded9:canvas,binding,metal,zip,
  normalAt:p=>patch.normals.get(key(p))??sub(p,[0,c.peak*.3,0])};
}

function fabric(film){
 const base={side:T.DoubleSide,vertexColors:true};
 if(film)return new T.MeshPhysicalMaterial({...base,color:0xc2ded9,transparent:true,opacity:.32,depthWrite:false,
  roughness:.125,clearcoat:.77,clearcoatRoughness:.17,ior:1.47,envMapIntensity:1.45});
 // A periodic plain weave. Normal mip filtering keeps fine threads from
 // aliasing into broad moire bands as the camera backs away.
 const size=128,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const warp=Math.cos(tau*x/4),weft=Math.cos(tau*y/4);
  const over=(Math.floor((x+2)/4)+Math.floor((y+2)/4))%2;
  const thread=over?warp:weft;
  const a=238+9*thread+3*(warp+weft)+2*Math.sin(x*1.9+y*4.1);
  data.set([a,a,a,255],(y*size+x)*4);
 }
 const map=new T.DataTexture(data,size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({...base,color:canvas,roughness:.88,map,bumpMap:map,bumpScale:.0018});
 const release=()=>{map.dispose();mat.removeEventListener('dispose',release)};
 mat.addEventListener('dispose',release);
 return mat;
}

// Clip just the moving lower edge, keeping all cloth above it in place.
// A triangle cut by a horizontal plane yields at most two triangles.
// Buffers are allocated once, including for repeated reversal mid-stroke.
function travellingFlap(source){
 const geometry=new T.BufferGeometry(),indices=source.index.array,attributes=[];
 for(const [name,input] of Object.entries(source.attributes)){
  const size=input.itemSize;
  const output=new T.BufferAttribute(new Float32Array(indices.length*2*size),size).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute(name,output);
  attributes.push({input:input.array,output,size});
 }
 const p=source.attributes.position.array;
 const from=[],to=[],weight=[];
 function move(y){
  let count=0;
  const emit=i=>{
   const a=from[i],b=to[i],t=weight[i];
   for(const {input,output,size} of attributes){
    for(let k=0;k<size;k++){
     const v=input[a*size+k];
     output.array[count*size+k]=v+t*(input[b*size+k]-v);
    }
   }
   count++;
  };
  for(let i=0;i<indices.length;i+=3){
   let n=0;
   for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3],h=p[a*3+1],k=p[b*3+1];
    if(h>=y){from[n]=to[n]=a;weight[n++]=0}
    if(h<y&&k>y||k<y&&h>y){
     from[n]=a;to[n]=b;weight[n++]=(y-h)/(k-h);
    }
   }
   for(let j=2;j<n;j++){emit(0);emit(j-1);emit(j)}
  }
  for(const {output,size} of attributes){
   output.count=count;
   output.clearUpdateRanges();
   if(count)output.addUpdateRange(0,count*size);
   output.needsUpdate=true;
  }
  geometry.setDrawRange(0,count);
  geometry.boundingSphere=null;geometry.boundingBox=null;
 }
 return {geometry,move};
}

// The opening is a projection onto XY, not a flat rectangle in space.
// Follow the creases in its horizontal section as the roll climbs.
function section(c,y){
 const cuts=[];
 for(const {p} of c.door)for(let i=0;i<p.length;i++){
  const a=p.at(i-1),b=p[i];
  if(Math.abs(a[1]-y)<1e-7)cuts.push(a);
  if((a[1]-y)*(b[1]-y)<0)cuts.push(mix(a,b,(y-a[1])/(b[1]-a[1])));
 }
 cuts.sort((p,q)=>p[0]-q[0]);
 return x=>{
  const j=cuts.findIndex(p=>p[0]>=x);
  if(j<=0)return cuts[j<0?cuts.length-1:0][2];
  const a=cuts[j-1],b=cuts[j];
  return a[2]+(x-a[0])/(b[0]-a[0])*(b[2]-a[2]);
 };
}

function roll(c){
 // Use the round Sculta blank for the end sections; insert intermediate
 // stations along X so the cloth can turn over the curved skirt.
 const stock=component('capsuleRim'),p=stock.attributes.position,steps=new Set();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  if(x*x+z*z>.9)steps.add((Math.round(Math.atan2(z,x)*48/tau)+48)%48);
 }
 stock.dispose();
 const angles=[...steps].sort((a,b)=>a-b).map(i=>i*tau/48);
 const rings=32,n=angles.length,index=[],colors=[];
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array((rings+1)*n*3),3);
 g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
 const color=new T.Color();
 for(let j=0;j<=rings;j++)for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n;
  if(j<rings)index.push(a,b,b+n,a,b+n,a+n);
  const end=Math.min(j,rings-j);
  colors.push(...color.setHex(end===0?zip:end===1||end===6?binding:canvas));
 }
 for(let i=2;i<n;i++){
  const k=n*rings;
  index.push(0,i,i-1,k,k+i-1,k+i);
 }
 g.setIndex(index);g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.name='Sculta · capsuleRim';
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.71}));
 mesh.name='Нижняя кромка в рулоне';mesh.userData.tent='roll';
 mesh.receiveShadow=mesh.castShadow=true;
 function move(t,y,z){
  const r=Math.sqrt(.016**2*(1-t)+.053**2*t);
  for(let j=0;j<=rings;j++){
   const x=c.lo+.012+(c.hi-c.lo-.024)*j/rings;
   // Feed the last turn out over the head rail, leaving the rigid
   // portal behind the roll when the passage is completely clear.
   const h=y+.016*(1-t),depth=z(x)+.008+.032*t**10;
   const radius=r*(1+.029*Math.sin(1.7*j)*t);
   for(let i=0;i<n;i++){
    const a=angles[i]+(r-.016)*880;
    pos.setXYZ(j*n+i,x,h+radius*Math.cos(a),depth+radius*Math.sin(a));
   }
  }
  pos.needsUpdate=true;g.computeVertexNormals();g.boundingSphere=null;g.boundingBox=null;
 }
 return {mesh,move};
}

function frame(c,normals){
 const kit=props('Рёбра и канты');
 const normal=p=>unit(normals.get(key(p))??sub(p,[0,c.peak*.3,0]));
 const seat=p=>{
  const q=sub(p,mul(normal(p),.022));
  return [q[0],Math.max(q[1],.023),q[2]];
 };
 function rod(a,b,r,color,finish='matte'){
  const [x,y,z]=sub(b,a);
  kit.part('floret',color,...mix(a,b,.5),r,dist(a,b),r,Math.atan2(Math.hypot(x,z),y),Math.atan2(x,z),0,finish);
 }
 for(const {a,b,length,edge} of c.bars){
  const A=seat(a),B=seat(b);
  rod(A,B,edge?.019:.014,metal,'metal');
  const foot=a[1]<.001&&b[1]<.001;
  const hem=p=>[p[0],Math.max(p[1],foot?.017:.008),p[2]];
  rod(hem(a),hem(b),foot?.016:.007,foot?binding:0xbba888);
  if(!edge)continue;
  const vertical=Math.abs(a[0]-b[0])<1e-5;
  const shift=vertical?(a[0]<(c.lo+c.hi)/2?-.023:.023):0;
  const offset=p=>[p[0]+shift,p[1]+(vertical?0:.023),p[2]+.004];
  const l=offset(a),r=offset(b);
  rod(hem(a),hem(b),.013,metal);
  rod(l,r,.014,binding);
  rod(add(l,[0,0,.013]),add(r,[0,0,.013]),.0045,zip);
  const count=Math.floor(length/.024);
  for(let i=0;i<count;i++){
   const [x,y,z]=mix(a,b,(i+.5)/count);
   kit.part('stem',0xd1ad79,x,y,z+.012,vertical?.014:.006,vertical?.006:.014,.006,0,0,0,'metal');
  }
 }
 for(const p of c.corners){
  const q=seat(p);
  if(p[1]<.001){
   kit.part('floret',metal,q[0],.014,q[2],.04,.028,.04,0,0,0,'metal');
   continue;
  }
  const n=normal(p);
  const hub=(a,b,r,color)=>rod(add(q,mul(n,a)),add(q,mul(n,b)),r,color,'metal');
  hub(-.023,.022,.031,metal);
  hub(.022,.031,.023,0xb19a74);
  hub(-.031,-.023,.012,0xb19a74);
 }
 const mesh=kit.build(),cut={value:false};
 // Culling only the two-sided membrane would leave a cage floating in
 // front of the orbit camera. Cull the near instances in that view too.
 for(const node of mesh.children){
  node.material.onBeforeCompile=shader=>{
   shader.uniforms.cutTent=cut;
   shader.uniforms.tentCentre={value:new T.Vector3(0,c.peak*.32,0)};
   shader.vertexShader='uniform bool cutTent;\nuniform vec3 tentCentre;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',
    '#include <project_vertex>\n'+
    'if(cutTent){\n'+
    ' vec3 local=instanceMatrix[3].xyz;\n'+
    ' vec3 outward=mat3(modelViewMatrix)*(local-tentCentre);\n'+
    ' vec3 eyeDir=projectionMatrix[3][3]>.5?vec3(0.,0.,1.0):-(modelViewMatrix*vec4(local,1.)).xyz;\n'+
    ' if(dot(outward,eyeDir)>0.)gl_Position=vec4(2.,2.,2.,1.);\n'+
    '}');
  };
 }
 return {mesh,cut};
}

function sliders(c){
 const pulls=[c.lo,c.hi].map(()=>{
  const kit=props('Бегунок молнии');
  kit.part('stock',metal,0,0,0,.029,.052,.017,0,0,0,'metal');
  kit.part('stock',zip,0,-.029,.017,.022,.063,.01,-.19);
  kit.part('stem',binding,0,-.045,.026,.014,.006,.003);
  return kit.build();
 });
 function move(y){
  const h=Math.min(c.top-.037,y+.081),z=section(c,h);
  pulls.forEach((pull,i)=>{
   const x=i?c.hi:c.lo;
   pull.position.set(x,h,z(x)+.028);
   pull.updateMatrixWorld(true);
  });
 }
 return {pulls,move};
}

export function tentModel(plan){
 const group=new T.Group(),source=plan.canopy;
 if(!source)return group;
 const top=Math.max(0,...source.door.flatMap(({p})=>p.map(q=>q[1])));
 const c=top<source.top?{...source,top}:source;
 const film=c.cover==='film',material=fabric(film),patch=patches(c);
 const frameKit=frame(c,patch.normals);
 const skin=new T.Mesh(membrane(patch.panels,film),material);
 const moving=travellingFlap(membrane(patch.door,film));
 const flap=new T.Mesh(moving.geometry,material),roller=roll(c),zipper=sliders(c);
 group.name=film?'Плёночный тент':'Тканевый тент';
 skin.name='Натяжная оболочка';skin.userData.tent='skin';
 flap.name='Сворачиваемый вход';flap.userData.tent='flap';
 for(const mesh of [skin,flap]){
  mesh.castShadow=!film;mesh.receiveShadow=!film;
 }
 frameKit.mesh.userData.tent='frame';
 group.add(skin,frameKit.mesh);
 if(top>0)group.add(flap,roller.mesh,...zipper.pulls);
 states.set(group,{c,material,frameKit,moving,flap,roller,zipper});
 setTentOpen(group,0);setTentCutaway(group,false);
 group.updateMatrixWorld(true);
 return group;
}

export function setTentOpen(group,t){
 const state=states.get(group);
 if(!state)return;
 const {c,moving,flap,roller,zipper}=state;
 if(!c.top)return;
 const amount=Number.isFinite(t)?Math.max(0,Math.min(1,t)):0;
 if(group.userData.open===amount)return;
 group.userData.open=amount;
 const y=c.top*amount;
 moving.move(y);flap.visible=amount<1;
 roller.move(amount,y,section(c,y));zipper.move(y);
}

export function setTentCutaway(group,cut){
 const state=states.get(group);
 if(!state||group.userData.cutaway===!!cut)return;
 const {material,frameKit,roller,zipper}=state;
 group.userData.cutaway=!!cut;
 material.side=cut?T.BackSide:T.DoubleSide;
 material.needsUpdate=true;
 frameKit.cut.value=!!cut;
 for(const mesh of frameKit.mesh.children)mesh.castShadow=!cut;
 roller.mesh.visible=!cut;
 for(const pull of zipper.pulls)pull.visible=!cut;
}
