import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {capsule,paper,ash,ink,enamel,vermillion} from './space-capsule.js';
import {cinemaPlan,slot,edge} from './space-cinema-plan.js';
export {cinemaPlan};
const clamp=T.MathUtils.clamp;

const screens=new WeakMap();
function fixture(group,q,modern){
 const casing=props('Кассета экрана'),finish=modern?paper:0x68422c;
 const {width:w,projector,center:[x,,z]}=q;
 const metal=(color,x,y,z,w,h,d)=>casing.part('stock',color,x,y,z,w,h,d,0,0,0,'metal');
 casing.part('stock',finish,0,slot+.032,.01,w+.115,.064,.054);
 metal(ink,0,slot+.0004,0,w+.062,.002,.009);
 metal(modern?enamel:ash,0,slot+.009,.037,w+.096,.002,.002);
 for(const side of [-1,1]){
  metal(ink,side*(w/2+.055),slot+.032,.01,.004,.061,.052);
  metal(ink,side*(w/2+.028),slot+.028,-.018,.043,.039,.002);
 }
 metal(vermillion,w/2+.026,slot+.034,.037,.014,.006,.003);
 if(projector){
  const [px,py,pz]=projector,u=px-x,v=pz-z;
  metal(ink,u,py+.042,v,.173,.016,.105);
  casing.part('stock',paper,u,py,v,.292,.068,.19);
  metal(ink,u,py,v-.095,.257,.052,.003);
  for(let i=0;i<11;i++)metal(enamel,u+.115-i*.009,py,v-.097,.005,.029,.001);
  for(let i=0;i<9;i++)metal(enamel,u-.087+i*.021,py-.034,v+.049,.014,.001,.038);
  // The lens faces the screen (-Z). The observer sees the exhaust grille.
  for(const [color,d,r] of [[enamel,.1,.026],[ink,.107,.022],[0x749eb1,.11,.015]]){
   casing.part('barrel',color,u,py,v-d,r,.006,r,Math.PI/2,0,0,'metal');
  }
  metal(ink,u,py,v+.095,.206,.024,.002);
  for(let i=0;i<4;i++)metal(paper,u,py+.009-i*.006,v+.096,.20,.002,.002);
  metal(vermillion,u+.119,py,v+.095,.008,.005,.002);
 }
 const body=casing.build();
 for(const item of body.children)if(item.material.metalness<.4)item.userData.finish=modern?'LAMINATE':'WOOD';
 group.add(body);
}

export function spaceCinema(plan){
 const root=new T.Group(),q=plan.best?.cinema;
 root.name='Проекционный экран';
 if(!q)return root;
 const {center:[x,,z],width:w,height:h}=q;
 root.position.set(x,0,z);
 fixture(root,q,capsule(plan));
 // Only the cloth extends. The lower rail keeps its actual cross-section.
 const cloth=new T.Group(),rail=props('Утяжелитель');
 const backing=new T.Mesh(component('stem',w+edge*2,q.drop,.0016),
  new T.MeshStandardMaterial({color:0x232820,roughness:.92}));
 backing.name='Рамка полотна';backing.position.set(0,-q.drop/2,-.0017);
 backing.castShadow=backing.receiveShadow=true;
 const g=component('stem',w,h,.0008);
 const {position,uv}=g.attributes;
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+position.getX(i)/w,.5-position.getY(i)/h);
 const mat=new T.MeshStandardMaterial({color:paper,roughness:1,emissive:0xffffff,
  emissiveIntensity:0,toneMapped:false});
 const picture=new T.Mesh(g,mat);
 picture.position.set(0,q.center[1]-slot,-.0004);
 picture.name='Лунная бухта';
 cloth.position.y=slot;cloth.add(backing,picture);
 rail.part('stock',ink,0,-.009,0,w+.054,.018,.008,0,0,0,'metal');
 rail.part('stock',ash,0,-.008,.00425,w+.034,.005,.0015);
 const rod=rail.build();
 root.add(cloth,rod);
 for(const layer of [cloth,rod])layer.traverse(o=>{o.userData.skipDensity=true});
 screens.set(root,{mat,cloth,rod,drop:q.drop});
 return setCinema(root);
}

export function setCinema(group,amount=0){
 const movable=screens.get(group);
 if(!movable)return group;
 const {mat,cloth,rod,drop}=movable;
 const t=Number.isFinite(amount)?clamp(amount,0,1):0;
 group.userData.amount=t;
 // Raycaster also visits invisible nodes. Keep the raised canvas at the
 // slot instead of leaving an invisible full-size surface over the doors.
 cloth.visible=t>0;cloth.scale.y=t||1e-6;
 rod.position.y=slot-drop*t;
 const power=T.MathUtils.smoothstep(t,.96,1);
 if(power&&!mat.emissiveMap){
  const map=moonlitBay();
  mat.emissiveMap=map;mat.needsUpdate=true;
  const release=()=>{
   map.dispose();mat.emissiveMap=null;mat.removeEventListener('dispose',release);
  };
  mat.addEventListener('dispose',release);
 }
 mat.emissiveIntensity=power;
 mat.color.setHex(paper).multiplyScalar(1-.995*power);
 group.updateMatrixWorld(true);
 return group;
}

// Original landscape in print layers. Draw directly into the projector's
// sRGB surface so the same scene is available in Node, workers and WebGL.
function moonlitBay(){
 const w=1024,h=576,shore=372,moon=722;
 const pixels=new Uint8ClampedArray(w*h*4);
 let seed=312;
 const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
 const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
 function span(y,a,b,rgb,opacity=1){
  y=Math.round(y);
  if(y<0||y>=h)return;
  const end=(w*y+Math.min(w,Math.ceil(b)))*4;
  const start=(w*y+Math.max(0,Math.floor(a)))*4;
  const r=rgb[0]*opacity,g=rgb[1]*opacity,blue=rgb[2]*opacity,k=1-opacity;
  for(let i=start;i<end;i+=4){
   pixels[i]=r+pixels[i]*k;pixels[i+1]=g+pixels[i+1]*k;
   pixels[i+2]=blue+pixels[i+2]*k;pixels[i+3]=255;
  }
 }
 function shape(points,color,alpha=1){
  const ys=points.map(p=>p[1]),end=Math.max(...ys);
  for(let y=Math.ceil(Math.min(...ys));y<end;y++){
   const cuts=[];
   for(let i=0;i<points.length;i++){
    const [x0,y0]=points.at(i-1),[x1,y1]=points[i];
    if((y1>y)!==(y0>y))cuts.push(x0+(x1-x0)*(y-y0)/(y1-y0));
   }
   cuts.sort((a,b)=>a-b);
   for(let i=0;i<cuts.length;i+=2)span(y,cuts[i],cuts[i+1],color,alpha);
  }
 }
 const mist=[255,215,166],snow=[255,228,195],blue=[44,76,92],black=[19,40,52];
 for(let y=0;y<shore;y++){
  const t=y/shore;
  const color=t<.69?mix([44,68,99],[246,158,121],t/.69):mix([246,158,121],mist,(t-.69)/.31);
  span(y,0,w,color);
  const d=76**2-(y-159)**2;
  if(d>0)span(y,moon-Math.sqrt(d),moon+Math.sqrt(d),mix(snow,[255,180,112],y/330));
 }
 for(let i=0;i<56;i++){
  const x=random()*w,y=105+random()*183,length=24+random()*187;
  shape([[x-length,y],[x,y-1-random()*4],[x+length*.62,y],[x-length*.35,y+1]],snow,.06+random()*.2);
 }
 // The shoulders of the summit fan out below the broken snow line.
 shape([[0,371],[0,316],[158,276],[273,226],[375,136],[415,134],[478,195],
  [584,257],[767,324],[877,372]],blue);
 shape([[394,147],[415,134],[478,195],[584,257],[767,324],[635,298],
  [485,234],[557,279],[424,181],[457,231]], [171,111,105]);
 shape([[375,136],[388,138],[404,134],[415,134],[478,195],[536,231],[447,190],
  [485,232],[410,158],[432,196],[402,165],[397,203],[380,178],[336,218],
  [367,167],[307,215],[338,178],[294,207]],snow);
 shape([[375,136],[392,139],[361,182],[376,154],[346,179]], [124,150,159]);
 for(let i=0;i<33;i++){
  const x=312+random()*188;
  const y=178+Math.abs(x-393)*.69+random()*42;
  shape([[x,y],[x+(x-398)*1.3,y+79],[x+random()*6,y+14]],mist,.18);
 }
 function ridge(index){
  const points=[[0,shore]],base=239+index*33;
  for(let x=0;x<w+6;x+=5){
   const y=base+Math.sin(x*.021+index*3)*11+Math.cos(x*.007+index)*9+
    86*Math.sin(x*.0031)+random()*5;
   points.push([x,Math.min(shore,y)]);
  }
  points.push([w,shore]);
  shape(points,[[144,123,128],[93,103,124],[56,84,102],[26,61,73]][index]);
 }
 for(let i=0;i<4;i++){
  ridge(i);
  for(let y=292+i*16;y<shore;y++)span(y,0,w,mist,(shore-y<6?.55:.35)*(y-292-i*16)/(shore-292-i*16));
 }
 for(let i=0;i<130;i++){
  const x=random()*w,y=259+random()*111;
  span(y,x,x+random()*200,snow,random()*.29);
 }
 for(let i=0;i<5;i++){
  const x=472+32*i,y=116-6*i+random()*22,d=7+random()*7;
  shape([[x-d,y-5],[x-3,y-3],[x,y],[x+d*.5,y-7],[x+d,y-7],[x,y+3]],black);
 }
 // Compress the far shore and break the reflected moon into short streaks.
 for(let y=shore;y<h;y++){
  const t=(y-shore)/(h-shore),v=(shore-1-Math.floor(t*282+random()*13))*w;
  const water=mix([118,149,155],blue,t);
  let dx=0;
  for(let x=0;x<w;x++){
   if(random()<.12)dx=(random()-.5)*(17+t*78);
   const at=4*(y*w+x),source=4*(v+clamp(Math.round(x+dx),0,w-1));
   for(let k=0;k<3;k++)pixels[at+k]=.63*water[k]+.37*pixels[source+k];
   pixels[at+3]=255;
  }
  for(let j=0;j<9;j++){
   const x=random()*w;
   span(y,x,x+random()*(9+t*42),j%2?snow:black,random()*.24);
  }
  if(random()<.69){
   const x=moon+(random()-.5)*(56+t*134);
   span(y,x,x+random()*66,mist,.26+random()*.65);
  }
 }
 // Pines on two headlands, then a vermilion gate on the near tidal shelf.
 function pine(x,y,size,color){
  const lean=(random()-.54)*size*.15;
  shape([[x-size*.023,y],[x+lean,y-size],[x+size*.023,y]],color);
  for(let i=0;i<10;i++){
   const k=i*.081,tx=x+lean*(1-k),ty=y-size*(1-k),branch=(.024+.134*k)*size;
   for(const s of [-1,1]){
    const tip=tx+s*branch*(.78+random()*.42),rise=(.10+random()*.054)*size;
    shape([[tx,ty],[tip,ty+rise],[tx+s*branch*.47,ty+rise*.91],[tx,ty+.17*size]],color);
   }
  }
 }
 for(const side of [0,1]){
  const x0=side?w:0,n=side?-1:1,base=side?441:411,length=side?240:347;
  const coast=u=>base-74*(1-u)**1.22;
  for(let i=0;i<82;i++){
   const u=random();
   pine(x0+n*length*u,Math.min(base,coast(u)+4),(1.06-u)*(.26+random())*84,side?black:blue);
  }
  shape([[x0,coast(0)],[x0+n*length*.62,coast(.62)],[x0+n*length,base],[x0,base]],side?black:blue);
  for(let i=0;i<23;i++){
   const x=x0+n*length*random()*.95;
   span(base+random()*25,x,x+(side?40:32),side?black:blue,random()*.58);
  }
 }
 const red=[180,56,36];
 for(const s of [-1,1]){
  const u=611+s*33;
  shape([[u-5,457],[u-5-s*6,371],[u+5-s*6,371],[u+5,457]],red);
  for(let y=446;y<458;y++)span(y,u-6,u+6,black);
 }
 shape([[552,364],[611,369],[670,364],[658,377],[564,377]],red);
 shape([[549,360],[611,365],[673,360],[666,367],[611,371],[556,367]],black);
 for(let y=389;y<394;y++)span(y,563,659,red);
 for(let y=377;y<389;y++)span(y,608,614,red);
 for(let y=458;y<527;y++){
  for(const s of [-1,1]){
   const x=611+s*33+random()*17;
   span(y,x-15,x+2,red,random()*.52);
  }
 }
 shape([[0,452],[80,486],[129,525],[285,576],[0,576]],black);
 for(const x of [198,136,68,15])pine(x,554-x*.028,374-x*1.48,black);
 // A small sheet of paper grain, offset anew in each row.
 const noise=Int8Array.from({length:2048},()=>random()*13-6);
 for(let y=0;y<h;y++){
  const phase=Math.floor(random()*w);
  for(let x=0,i=y*w*4;x<w;x++,i+=4){
   const grain=noise[x+phase];
   pixels[i]+=grain;pixels[i+1]+=grain;pixels[i+2]+=grain;
  }
 }
 const map=new T.DataTexture(new Uint8Array(pixels.buffer),w,h);
 map.colorSpace=T.SRGBColorSpace;
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}
