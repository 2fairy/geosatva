import * as T from 'three';
import {generate,rng} from './poslesvet.js';

// Shared seeds for the two variants of each species in the viewport and GLB.
export function treeTemplate(key){
 return {familyId:key<2?'T11':'T13',x:8.88+key*2.7,z:-2.72+key*3.1,rotation:0,scale:1};
}

// Use the original skeleton but reduce twig rings, omit hidden end caps,
// and batch all leaves and branches into two draws per near tree.
export function portraitTree(d,distant=false){
 const pine=['T11','T12','T01'].includes(d.familyId),seed=Math.round(1000*d.x+314*d.z);
 const {branches}=generate(seed,pine?'pine':'birch'),random=rng(seed^73);
 const group=new T.Group();
 const wood=[],leaves=[],colors=[],bark=[],uv=[],leafUV=[];
 const vertex=(arr,p)=>arr.push(p.x,p.y,p.z);
 const color=new T.Color();
 for(const b of branches){
  // The source's seven long decorative roots float on a sloping site.
  // Continue the trunk through the ground with a fluted, buried collar.
  if(b.depth===8)continue;
  const trunk=b.depth===0,showWood=!distant||b.depth<2;
  const steps=trunk?(distant?7:13):distant?2:b.depth===1?6:2;
  const sides=trunk?(distant?8:18):distant?3:b.depth===1?6:3;
  const curve=showWood?new T.CatmullRomCurve3(b.points):null;
  const frames=curve?.computeFrenetFrames(steps,false);
  let prev,lastV;
  if(showWood)for(let i=trunk?-2:0;i<=steps;i++){
   const t=Math.max(i,0)/steps,p=curve.getPointAt(t),r=b.radius*(1-.76*t)*.64;
   const flare=i===-2?1:i===-1?.79:i===0&&trunk?.36:0;
   if(i<0)p.y=i===-2?-.21:.015;
   if(trunk&&i===0)p.copy(curve.getPointAt(.16/curve.getLength()));
   const ring=Array.from({length:sides},(_,j)=>{
    const a=2*Math.PI*j/sides,k=Math.max(0,i);
    const radius=r*(1+flare*(.53+.22*Math.cos(5*a)+.14*Math.sin(3*a)));
    const q=p.clone().addScaledVector(frames.normals[k],radius*Math.cos(a)).addScaledVector(frames.binormals[k],radius*Math.sin(a));
    if(trunk&&i<=0)q.y=p.y;
    return q;
   });
   const texV=trunk?p.y/3.5:t;
   if(prev)for(let j=0;j<sides;j++){
    const k=(j+1)%sides;

    color.setHex(pine?0x624737:b.depth>1?0x554435:0xbfb9a4).multiplyScalar(.78+.21*random());
    const u=j/sides,v=(j+1)/sides,h=lastV;
    uv.push(u,h,v,h,u,texV,u,texV,v,h,v,texV);
    for(const q of [prev[j],prev[k],ring[j],ring[j],prev[k],ring[k]]){vertex(wood,q);bark.push(...color)}
   }
   prev=ring;lastV=texV;
  }
  // The drooping secondary sprays bridge the gap between the white limbs
  // and birch crown. Keep the angular sequence identical across LODs.
  const secondary=!pine&&b.depth===2;
  if(b.depth<3&&!secondary)continue;
  const count=secondary?(distant?2:6):distant?3:pine?9:16;
  const leafRandom=rng(seed^Math.imul(2917,b.id));
  for(let j=0;j<count;j++){
   const t=distant?[.18,.56,.91][j]:.04+.95*leafRandom();
   const p=distant?b.points[Math.round(6*t)]:curve.getPoint(t);
   const a=2.399963*j+b.id*1.83;
   const length=(pine?(distant?.95:.64):(distant?.8:.43))*(.78+.46*leafRandom());
   const width=length*(distant?.43:.34);
   const drop=secondary?-1.35:pine?-.23:-.54;
   const direction=new T.Vector3(Math.cos(a),drop+1.6*leafRandom()-.64,Math.sin(a)).normalize();
   const side=new T.Vector3(-Math.sin(a),0,Math.cos(a)).applyAxisAngle(direction,(leafRandom()-.5)*2.65).multiplyScalar(width);
   const tip=p.clone().addScaledVector(direction,length);
   const tilt=length*(leafRandom()-.5)*.28;
   const left=tip.clone().add(side),right=tip.clone().sub(side);
   left.y+=tilt;right.y-=tilt;
   const rootL=p.clone().addScaledVector(side,.80),rootR=p.clone().addScaledVector(side,-.80);
   color.setHex(pine?0x536e3c:0x91aa52).multiplyScalar((.67+leafRandom()*.5)*(.6+p.y*.075));
   const mirror=leafRandom()<.5?1:0;
   leafUV.push(mirror,0,1-mirror,0,mirror,1,mirror,1,1-mirror,0,1-mirror,1);
   for(const q of [rootL,rootR,left,left,rootR,right]){
    vertex(leaves,q);
    const light=q===rootL||q===rootR?.72:1.26;
    colors.push(color.r*light,color.g*light,color.b*light);
   }
  }
 }
 for(const [array,tint] of [[wood,bark],[leaves,colors]]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(array,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}));
  if(array===wood){
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   if(!distant)mesh.material.map=barkMap(pine);
  }else{
   g.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2));
   mesh.material.map=sprigMap(pine,seed);
   mesh.material.alphaTest=distant?.29:.43;
  }
  mesh.userData.nature=true;mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);
 }
 group.position.set(d.x,d.y??0,d.z);group.rotation.y=d.rotation;
 group.scale.setScalar(d.scale*1.35);
 return group;
}

// Fine horizontal lenticels on birch, broken vertical furrows on pine.
// Cylinder UVs keep marks attached through tree rotation and scaling.
function barkMap(pine){
 const w=128,h=512,data=new Uint8Array(w*h*4),random=rng(913);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x);
  const groove=Math.sin(x*.98+Math.sin(y*.08)+.6*Math.sin(x*2.7+y*.052));
  const value=220+random()*30-(pine?Math.pow(.5+.5*groove,5)*85:16*Math.sin(.82*y));
  data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
 }
 if(!pine)for(let n=0;n<380;n++){
  const x=random()*w|0,y=random()*(h-5)|0,len=2+random()**3*23;
  for(let j=0;j<len;j++){
   const k=y+Math.round(1+Math.sin(j*.19));
   for(let dy=0;dy<(len>15?2:1);dy++){
    const i=4*((k+dy)*w+(x+j)%w);
    data[i]=data[i+1]=data[i+2]=35+random()*90;
   }
  }
 }
 const map=new T.DataTexture(data,w,h);
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;return map;
}

// A small local cutout replaces each oversized diamond with a stem, ribs
// and multiple blades. Transparent pixels retain colour to avoid black
// fringes when the texture is minified or sampled in the shadow pass.
function sprigMap(pine,seed){
 const n=128,random=rng(seed^63451),data=new Uint8Array(n*n*4);
 for(let i=0;i<data.length;i+=4){data[i]=190;data[i+1]=204;data[i+2]=171}
 function blade(x,y,dx,dy,width,tone){
  const length=Math.hypot(dx,dy),u=dx/length,v=dy/length;
  const x0=Math.max(0,Math.floor(Math.min(x,x+dx)-width)),x1=Math.min(n,Math.ceil(Math.max(x,x+dx)+width));
  const y0=Math.max(0,Math.floor(Math.min(y,y+dy)-width)),y1=Math.min(n,Math.ceil(Math.max(y,y+dy)+width));
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
   const t=((i-x)*u+(j-y)*v)/length,s=((i-x)*v-(j-y)*u)/width;
   if(t<0||t>1||s*s>4*t*(1-t))continue;
   const k=4*(j*n+i),light=tone*(.84+.24*t+(s>0?.06:-.04)+(Math.abs(s)<.07?.12:0));
   data[k]=Math.min(255,light*1.03);data[k+1]=Math.min(255,light);data[k+2]=light*.85;data[k+3]=255;
  }
 }
 blade(64,-2,0,119,1.8,130);
 for(let j=0;j<17;j++){
  const y=4+j*6,sign=j%2?1:-1;
  const dx=sign*(26+22*Math.sin((j+2)*.17))*(.84+.25*random()),dy=9+13*random();
  blade(64,y,dx,dy,1.2,158);
  for(let k=0;k<(pine?26:6);k++){
   const t=(k+random())/(pine?26:6);
   const length=11+random()*11,angle=Math.atan2(dy,dx)+(k%2?1:-1)*(.40+.93*random());
   blade(64+t*dx,y+t*dy,length*Math.cos(angle),length*Math.sin(angle),pine?.9:4+random()*2,162+random()*89);
  }
 }
 const map=new T.DataTexture(data,n,n);
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}
