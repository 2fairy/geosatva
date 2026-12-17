import * as T from 'three';
import {component} from './model-details.js';
import {plantIsland,plantNursery} from './space-kasane.js';
import {ash,reed,paper,ink,enamel,vermillion,light} from './space-capsule.js';

const tau=Math.PI*2,golden=2.39996323;
const bark=0x735138,clay=0xac5737,brass=0xb99454,soil=0x453531;
const greens=[0x355737,0x557638,0x798c40,0x42673f,0x6d9346,0x405e2b];
const blue=[0x638d79,0x7f9b72,0xa0ad7b,0x59866a];
const bloom=[0xe09b40,0xe76431,0xc8482d,0xf2dda0];
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const offset=(p,x,y,z)=>vec(p.x+x,p.y+y,p.z+z);
const polar=(p,a,r,y)=>offset(p,r*Math.cos(a),y,r*Math.sin(a));
const up=vec(0,1,0);

function random(seed,index){
 let n=(seed^Math.imul(index+1,0x9e3779b9))>>>0;
 return (l=0,h=1)=>{
  n=(Math.imul(n,1664525)+1013904223)>>>0;
  return l+(h-l)*n/4294967296;
 };
}

// Use the bevel-free Sculta blanks for the lathe and the folded midrib
// template. No browser tessellator, downloaded mesh or texture atlas.
function perimeter(key,n){
 const g=component(key),a=g.attributes.position,steps=new Set();
 for(let i=0;i<a.count;i++){
  const j=Math.round(n*Math.atan2(a.getZ(i),a.getX(i))/tau);
  steps.add((j+n)%n);
 }
 g.dispose();
 return [...steps].sort((a,b)=>a-b).map(i=>[Math.cos(tau*i/n),Math.sin(tau*i/n)]);
}
const six=perimeter('floret',6),rim=perimeter('capsuleRim',48);
const eight=rim.filter((p,i)=>i%6===0),twelve=rim.filter((p,i)=>i%4===2);
const tray=twelve.map(([x,z])=>[.33*Math.sign(x)+.17*x,.275*Math.sign(z)+.225*z]);
function surface(name,points,index,colors){
 const g=new T.BufferGeometry();
 g.name='Sculta · '+name;
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(index);g.computeVertexNormals();
 return g;
}

// Rings are [elevation,radius]. Keep the coloured caps independent of
// the walls so the seam of a rolled pottery lip stays sharp.
function spun(name,profile,rings,fill=false){
 const n=profile.length,vertices=[],index=[],colors=[];
 const add=(x,y,z,value)=>{vertices.push(x,y,z);colors.push(value,value,value)};
 for(const [y,r] of rings)for(const [x,z] of profile)add(x*r,y,z*r,.84+.16*y);
 for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
  const a=k*n+i,b=k*n+(i+1)%n;
  index.push(a,a+n,b+n,a,b+n,b);
 }
 for(const end of [0,1]){
  const [y,r]=end?rings.at(-1):rings[0],base=vertices.length/3,shade=fill&&end?.088:1;
  add(0,y,0,shade);
  for(const [x,z] of profile)add(x*r,y,z*r,shade);
  for(let i=0;i<n;i++){
   const l=base+1+i,h=base+1+(i+1)%n;
   if(end)index.push(base,h,l);else index.push(base,l,h);
  }
 }
 return surface(name,vertices,index,colors);
}

// A leaf is a cambered sheet, +Z from petiole to tip. On the broad
// banana blades the split margin and raised central vein have separate
// stations. Narrow leaflets share the simpler folded Sculta profile.
function blade(kind){
 const broad=kind==='banana',fine=kind==='spear';
 const stations=broad?16:fine?4:7;
 const columns=broad?[-1,-.05,0,.05,1]:[-1,0,1];
 const points=[],index=[],colors=[],n=columns.length;
 const rib=six[1][1];
 for(let i=0;i<=stations;i++){
  const t=i/stations,f=Math.sin(Math.PI*t);
  const width=.016+Math.pow(f,broad?.55:fine?.81:.72)*(fine?1.18-.48*t:1);
  for(let j=0;j<n;j++){
   const u=columns[j],edge=Math.abs(u),cut=broad&&edge>.9&&(i+(u>0?1:0))%5===3;
   const x=u*width*(cut?.62:1)+f*.037*Math.sin(t*5);
   const keel=(1-edge)*rib*(fine?.044:.083);
   const y=f*(.15+keel+.017*u*Math.sin(i*.89))+(cut?.021:0);
   const z=t+edge*f*(broad?.046:.021);
   points.push(x,y,z);
   const shade=(.73+.26*t)*(j===(n-1)/2?1.19:1)*(broad&&i%2?.94:1);
   colors.push(shade,shade,shade*.94);
   if(i&&j){
    const b=points.length/3-1,a=b-n-1;
    index.push(a,a+n,b,a,b,a+1);
   }
  }
 }
 return surface('floret · '+kind,points,index,colors);
}

// Shallow heart-shaped foliage keeps its full silhouette even on the
// narrow outside lip. A short keel brightens the underside in the shade.
function ivy(){
 const points=[],colors=[],index=[];
 for(const [j,[z,r]] of [[0,.026],[.126,.90],[.364,1],[.689,.67],[1,.009]].entries()){
  for(const s of [-1,0,1]){
   const f=Math.sin(Math.PI*z);
   points.push(r*s,f*(s?.018:.069),z+(j===1&&s?-.076:0));
   const tone=(s?.87:1.25)*(.89+.2*z);
   colors.push(tone,tone,tone*.84);
   if(j&&s!==-1){
    const b=points.length/3-1,a=b-4;
    index.push(a,a+3,b,a,b,a+1);
   }
  }
 }
 return surface('floret · ivy',points,index,colors);
}

const profiles={
 ivy,vinePot:vinePlanter,
 cassette:item=>gutter(item,false),
 substrate:item=>gutter(item,true),
 frame:()=>component('stock'),
 trim:()=>component('stem'),
 lamp:()=>component('stem'),
 stems:()=>component('floret'),
 tray:()=>spun('capsuleRim · basin',tray,[[0,.982],[.93,1],[1,.987]]),
 earth:()=>spun('capsuleRim · soil',tray,[[0,.982],[1,.987]]),
 pot:()=>spun('capsuleRim · clay',twelve,[[0,.66],[.82,.9],[.85,1],[1,1],[1,.86],[.92,.86]],true),
 berry:()=>spun('capsuleRim · drupe',eight,[[0,.38],[.29,.94],[.64,1],[1,.44]]),
 banana:()=>blade('banana'),leaf:()=>blade('leaf'),spear:()=>blade('spear')
};
const names={earth:'Грунт',ivy:'Сердцевидная листва',vinePot:'Кольцевая цветочница',sunvine:'Золотистая лиана',coralvine:'Коралловая лиана',
 cassette:'Подвесная кассета',substrate:'Субстрат',strawberry:'Земляника',herbs:'Пряные травы',flowers:'Цветущие побеги',
 frame:'Ясеневая рама',trim:'Переплёты',lamp:'Свет под полками',stems:'Побеги и опоры',
 tray:'Грядка',pot:'Керамика',berry:'Плоды и галька',banana:'Банановые листья',leaf:'Листва',spear:'Перистые листья',
 musa:'Банановая куртина',citrus:'Мандариновое дерево',palm:'Перистая пальма',
 cordon:'Томаты на шпалере',alpine:'Суккуленты',orchids:'Орхидеи'};
const sheets=['banana','leaf','spear','ivy'];

// One instanced draw for a profile, including individual tints. The
// rectangular study volumes used by the planner remain unchanged.
function kit(item,minY=0){
 const {w,d,h,seed=0,index=0}=item;
 const rand=random(seed,index),choose=list=>list[Math.floor(rand()*list.length)];
 const bins=new Map(),tmp=new T.Box3(),axis=new T.Quaternion();
 const room=new T.Box3(vec(-w/2+.004,minY,-d/2+.004),vec(w/2-.004,h-.004,d/2-.004));
 function add(key,tint,m,anchor){
  if(!bins.has(key)){
   const g=profiles[key](item);g.computeBoundingBox();
   bins.set(key,{g,list:[]});
  }
  const bin=bins.get(key);
  // Shorten the individual blade from its root at a narrow end of a
  // bed. Never shear the tree or cut off the tip at the module bounds.
  if(anchor){
   tmp.copy(bin.g.boundingBox).applyMatrix4(m);
   let k=1;
   for(const a of ['x','y','z']){
    if(tmp.min[a]<room.min[a])k=Math.min(k,(room.min[a]-anchor[a])/(tmp.min[a]-anchor[a]));
    if(tmp.max[a]>room.max[a])k=Math.min(k,(room.max[a]-anchor[a])/(tmp.max[a]-anchor[a]));
   }
   if(k<.18)return;
   if(k<1)m.scale(vec(k,k,k));
  }
  bin.list.push({tint,m});
 }
 function piece(key,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  add(key,color,m.scale(vec(sx,sy,sz)).setPosition(x,y,z));
 }
 function stem(a,b,r,color=bark){
  const line=b.clone().sub(a),length=line.length();
  if(length<.0005)return;
  const m=new T.Matrix4().compose(a.clone().lerp(b,.5),axis.setFromUnitVectors(up,line.normalize()),vec(r,length,r));
  add('stems',color,m);
 }
 function leaf(a,b,r,color,shape='leaf',twist=rand(-.4,.4),reverse=false){
  const direction=b.clone().sub(a),length=direction.length();
  if(length<.005)return;
  direction.normalize();
  const normalHint=twist?.isVector3;
  const side=normalHint?twist.clone().cross(direction):twist===null?vec(-direction.y,direction.x,0):vec(direction.z,0,-direction.x);
  if(side.lengthSq()<1e-8)side.set(1,0,0);
  if(reverse)side.negate();
  side.normalize().applyAxisAngle(direction,normalHint?0:twist??0);
  const normal=direction.clone().cross(side);
  const m=new T.Matrix4().makeBasis(side.multiplyScalar(r),normal.multiplyScalar(length),direction.multiplyScalar(length));
  add(shape,color,m.setPosition(a),a);
 }
 function build(variant){
  const root=new T.Group();
  root.name=names[variant]??variant;
  root.userData={variant,triangles:0,seed,index};
  for(const [key,{g,list}] of bins){
   if(!list.length){g.dispose();continue}
   const sheet=sheets.includes(key),glow=key==='lamp';
   const mat=new T.MeshStandardMaterial({roughness:sheet?.57:.77,vertexColors:!!g.attributes.color,
    side:sheet?T.DoubleSide:T.FrontSide,emissive:glow?light:0,emissiveIntensity:glow?.81:0});
   const mesh=new T.InstancedMesh(g,mat,list.length);
   mesh.name=names[key];mesh.castShadow=mesh.receiveShadow=!glow;
   mesh.userData.role=sheet?'foliage':key;
   mesh.userData.finish=sheet?'LEAF':key==='earth'?'SOIL':['pot','berry'].includes(key)?'STONE':'WOOD';
   mesh.userData.skipDensity=sheet||key==='stems'||key==='berry';
   list.forEach(({m,tint},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(tint))});
   root.userData.triangles+=list.length*(g.index?.count??g.attributes.position.count)/3;
   root.add(mesh);
  }
  root.updateMatrixWorld(true);
  return root;
 }
 return {w,d,h,rand,choose,piece,leaf,stem,build};
}

function marker(k,p,size){
 const {piece}=k,s=size;
 piece('trim',reed,p.x,p.y+.5*s,p.z,.061*s,s,.048*s);
 piece('trim',paper,p.x,p.y+s,p.z,.62*s,.32*s,.046*s,-.18);
 for(let j=0;j<2;j++)piece('trim',j?ink:enamel,p.x-.044*s,p.y+s*(1.056-.104*j),
  p.z+(.016+.018*j)*s,(.31-.105*j)*s,.027*s,.008*s,-.18);
 piece('trim',vermillion,p.x+.21*s,p.y+s,p.z+.024*s,.08*s,.162*s,.009*s,-.18);
}
function stone(k,p,r,color,ratio=1){
 k.piece('berry',color,p.x,p.y,p.z,r,2*r*ratio,r);
}
function flower(k,p,r,color){
 const {leaf,rand}=k,phase=rand(0,tau);
 for(let j=0;j<5;j++){
  const a=phase+j*tau/5,x=Math.cos(a),y=Math.sin(a);
  leaf(p,offset(p,x*r,y*r,.29*r),.39*r,color,'spear',null);
 }
 stone(k,offset(p,0,-.24*r,.23*r),.25*r,0xf6af31);
}
function rosette(k,p,r,n,spiky=false){
 const {leaf,rand,choose}=k,a=rand(0,tau),shades=spiky?blue:greens;
 for(let i=0;i<n;i++){
  const f=i/n,u=a+i*golden;
  const tip=polar(p,u,r*(1-f*.71)*rand(.89,1.05),r*(.15+f*(spiky?1:1.55)));
  leaf(p,tip,r*(spiky?.14:.24)*(1-f*.35),choose(shades),spiky?'spear':'leaf');
 }
}
function hanging(k,start,len,count=8){
 const {stem,leaf,rand,choose}=k;
 let a=start;
 for(let i=1;i<=count;i++){
  const f=i/count,s=i%2?1:-1;
  const p=offset(start,.03*Math.sin(f*5),-len*f,.032*Math.sin(f*3));
  stem(a,p,.002,0x596237);
  leaf(p,offset(p,s*rand(.038,.076),-.025,.022),.025,choose(greens));
  a=p;
 }
}

function fern(k,p,a,len){
 const {stem,leaf,choose}=k;
 let prev=p;
 for(let j=1;j<=6;j++){
  const t=j/6,q=polar(p,a,len*t,len*(2.15-1.6*t)*t);
  stem(prev,q,.0027,0x859645);
  for(const s of [-1,1]){
   const end=polar(q,a+s*1.18,len*(.50-.30*t),-.016);
   leaf(q,end,.014,choose(greens),'spear',s*.29);
  }
  prev=q;
 }
}

function banana(k,origin,rise){
 const {w,d,stem,leaf,rand,choose}=k;
 for(let j=0;j<2;j++){
  const base=offset(origin,j?-.173*w:.07*w,0,j?-.015*d:0),scale=j?.65:1;
  const neck=offset(base,j?-.035:.012,rise*.52*scale,j?-.032:.018);
  const n=j?6:10;
  stem(base,neck,j?.033:.048,0x64713b);
  for(let i=0;i<n;i++){
   const f=(i+.5)/n,a=i*golden+j*1.35+rand(-.15,.15);
   const node=base.clone().lerp(neck,.68+f*.32);
   const rad=(j?.23:.356)*(1-.68*f**3),x=rad*w*Math.cos(a),z=rad*d*Math.sin(a);
   const start=offset(node,.24*x,rise*scale*(.065+.032*f),.24*z);
   const end=offset(base,x,scale*rise*(.35+.63*f),z);
   stem(node,start,.007+f*.007,i%2?0x95a255:0x68843b);
   leaf(start,end,rand(.084,.137)*scale,choose(greens),'banana',rand(-.34,.34));
  }
  // The pseudostem sheds overlapping husks rather than bark.
  for(let i=0;i<6;i++)leaf(polar(base,i*tau/6,j?.035:.051,.002),
   polar(neck,i*tau/6,.035,-rise*rand(.09,.24)*scale),.026,
   [0x9d8e50,0x79843e,0x6a7442][i%3],'spear',1.22);
  if(j===0){
   const hook=offset(neck,.084,.013,.141);
   stem(neck,hook,.01,greens[1]);stem(hook,offset(hook,0,-.17,0),.007,greens[1]);
   for(let i=0;i<4;i++){
    const bud=offset(hook,0,-.035-i*.035,0);
    for(let b=0;b<3;b++)leaf(bud,polar(bud,b*tau/3+i,.047-i*.009,-.092),.022,
     i<2?0xa73d39:0x7d3144,'leaf');
   }
  }
 }
}

function citrus(k,base,rise){
 const {w,d,rand,choose,leaf,stem}=k;
 const bend=offset(base,-w*.049,rise*.315,.036);
 const top=offset(base,w*.051,rise*.79,-.025);
 stem(base,bend,.036);stem(bend,top,.022);
 for(let i=0;i<8;i++){
  const f=i/8,a=golden*i+rand(-.25,.25),r=.305-.08*f;
  const start=bend.clone().lerp(top,f);
  const elbow=offset(start,.135*w*Math.cos(a),.131*rise,.091*d*Math.sin(a));
  const tip=offset(base,w*r*Math.cos(a),rise*(.49+.43*f),d*r*Math.sin(a));
  stem(start,elbow,.014);stem(elbow,tip,.01);
  for(let j=0;j<3;j++){
   const twig=elbow.clone().lerp(tip,(j+.75)/3);
   const end=polar(twig,a+(j-1)*1.44,.079,rand(.04,.113));
   stem(twig,end,.0047,0x78623c);
   for(let b=0;b<6;b++){
    const root=twig.clone().lerp(end,(b+1)/6),dir=a+b*golden+2*j;
    leaf(root,polar(root,dir,rand(.094,.16),rand(-.065,.093)),rand(.028,.053),choose(greens));
   }
   if(j===1||j===2&&i%2){
    const fruit=offset(end,0,-.118,0),radius=rand(.029,.044);
    stem(end,offset(fruit,0,radius*1.5,0),.003,0x5d7127);
    stone(k,fruit,radius,choose([0xeb8012,0xf6b324,0xcc680e]),.94);
    leaf(offset(fruit,0,radius*1.86,0),offset(fruit,.037,radius*1.94,.008),.013,greens[1],'spear');
   }
  }
 }
}

function palm(k,base,rise){
 const {w,d,leaf,stem,choose,rand}=k;
 const top=offset(base,.049*w,rise*.69,-.02*d);
 stem(base,top,.041,0x826842);
 for(let i=0;i<15;i++){
  const p=base.clone().lerp(top,(i+1)/16);
  stem(p,offset(p,0,.022,0),.043,i%2?0x604932:0xa08c60);
 }
 for(let j=0;j<9;j++){
  const a=j*golden+rand(-.13,.13),f=j/9;
  const rx=Math.cos(a)*w*(.38-f*.114),rz=Math.sin(a)*d*(.38-f*.099);
  let prev=top;
  for(let i=1;i<=7;i++){
   const u=i/7;
   const b=offset(top,rx*u,rise*(u*(.57+f*.27)-u*u*.70),rz*u);
   stem(prev,b,(1-.72*u)*.008,0x85924b);
   if(i>1)for(const sign of [-1,1]){
    const length=(1.34-u)*rand(.17,.22);
    const tip=polar(b,a+sign*1.15,length*(1-.38*f),-length*rand(.56,1.07));
    leaf(b,tip,rand(.012,.025),choose(greens),'spear',sign*.54);
   }
   prev=b;
  }
  leaf(prev,polar(prev,a,.079,-.139),.016,greens[2],'spear');
 }
 for(let i=0;i<4;i++)leaf(top,polar(top,i*golden,.094,rise*(.21+.023*i)),.032,greens[2]);
}

function station(k,variant,kasane){
 const {w,d,h,piece,rand,choose,stem}=k;
 const level=h*.171,root=vec(0,level,-.04*d);
 for(const [color,y,t,x,z] of [[ink,0,.045,.88,.86],[reed,.044,.036,.98,.98],
  [paper,.079,level-.12,.97,.97],[ash,level-.042,.036,.995,.995],
  [ink,level-.007,.005,.915,.9],[soil,level-.003,.003,.878,.854]]){
  piece(kasane&&color===soil?'earth':'tray',kasane&&color===soil?0x735342:color,0,y,0,x*w,t,z*d);
 }
 for(let i=-6;i<=6;i++){
  const x=i*.042*w;
  piece('trim',i%3?ash:reed,x,.08+(level-.122)/2,d*.474,.018,level-.122,.012);
 }
 // The watering valve and brass ferrule sit on the visitor side.
 piece('frame',enamel,w*.198,.139,d*.476,.138,.07,.026);
 piece('trim',brass,w*.198,.145,d*.493,.076,.011,.009);
 piece('frame',vermillion,w*.182,.145,d*.495,.035,.034,.007);
 for(let j=0;j<12;j++){
  const at=t=>offset(root,.34*w*Math.cos(t),.007,.295*d*Math.sin(t));
  stem(at(j*tau/12),at((j+1)*tau/12),.006,ink);
 }
 for(let j=0;j<19;j++){
  const a=j*golden,r=rand(.05,.32);
  stone(k,offset(root,w*r*Math.cos(a),-.004,d*r*Math.sin(a)),rand(.014,.046),
   choose([0x776451,0x584e42,0xbaaa91]),.34);
 }
 if(kasane){
  // Mulch follows the inside edge. Keep low rounded aggregate partly
  // embedded in the substrate with clear space at the label.
  for(let j=0;j<35;j++){
   const a=j*golden,r=rand(.013,.034);
   const x=w*rand(.32,.392)*Math.cos(a),z=d*rand(.31,.377)*Math.sin(a);
   if(Math.hypot(x+.206*w,z-.31*d)<.05)continue;
   piece('berry',choose([0x846349,0x92755e,0x605144,0xb6a08b,0x574336]),
    x,level-r*.24,z,r,r*.49,r*.63,0,a);
  }
  marker(k,vec(-.206*w,level,.31*d),.138);
  return;
 }
 for(let j=0;j<8;j++){
  const a=j*golden+.24,u=offset(root,.29*w*Math.cos(a),0,.26*d*Math.sin(a));
  rosette(k,u,rand(.113,.195),9,j%3===0);
  if(j%2===0){
   const tip=polar(u,a,.033,rand(.229,.346));
   stem(u,tip,.004,greens[1]);flower(k,tip,.049,choose(bloom));
  }
 }
 marker(k,vec(-.206*w,level,.31*d),.138);
 for(const s of [-1,1])fern(k,vec(.197*w*s,level,.126*d),s<0?2.54:.7,rand(.19,.236));
 [banana,citrus,palm][variant](k,root,h-level);
}

function planter(k,x,y,z,r,color){
 const t=r*1.29;
 k.piece('pot',color,x,y,z,r,t,r);
 return vec(x,y+t*.925,z);
}

// Each cordon climbs its own cane. The ties, side shoots and short
// trusses meet the same stem, even when the height or seed changes.
function tomatoes(k,x,y,z){
 const {rand,choose,stem,leaf,h}=k,height=h*rand(.86,.939)-y;
 const stake=vec(x,y,z);
 stem(stake,offset(stake,0,height,0),.007,reed);
 let prev=stake;
 for(let i=1;i<=7;i++){
  const u=i/7,phi=u*11;
  const p=offset(stake,.024*Math.sin(phi),height*u,.02*Math.cos(phi));
  stem(prev,p,.006,greens[1]);
  if(i===2||i===5)stem(p,offset(stake,0,height*u,0),.004,vermillion);
  if(i===6){
   const tip=offset(p,.07,.031,.067);
   stem(p,tip,.0027,greens[0]);flower(k,tip,.027,0xffcf4f);
  }
  for(const s of [-1,1]){
   const end=offset(p,s*rand(.083,.138),rand(.013,.083),rand(-.048,.084));
   leaf(p,end,.038,choose(greens));
   if(i%2)leaf(p,offset(end,0,-.091,.028),.03,choose(greens),'spear');
  }
  if(i===3||i===5){
   const q=offset(p,i===3?.048:-.045,.016,.051);
   stem(p,q,.003,greens[0]);
   for(let j=0;j<3;j++){
    const b=offset(q,(j-1)*.036,-.074-j*.022,.022*(j%2));
    stem(q,offset(b,0,.033,0),.0025,greens[1]);
    stone(k,b,.022,choose([0xbf3c23,0xdf5b27,0xeb871f,0x93a542]));
   }
  }
  prev=p;
 }
}

function orchid(k,root,side){
 const {stem,rand,choose,h}=k;
 const rise=(h-root.y)*rand(.73,.88);
 rosette(k,root,.118,6);
 const top=offset(root,0,rise*.71,-.009);
 stem(root,top,.0035,ink);
 let prev=root;
 const color=choose([0xf0dcbb,0xe68e5c,0xcf6852,0xdfaf8c]);
 for(let j=1;j<=9;j++){
  const t=j/9;
  const next=offset(root,side*.116*t**3,rise*Math.sin(t*1.89),.061*t*t);
  stem(prev,next,.0034,greens[0]);
  if(j===2||j===3)stem(next,offset(root,0,next.y-root.y,-.009),.0042,reed);
  if(j>=6){
   const p=offset(next,side*(j%2?-.032:.038),.003,.027);
   stem(next,p,.002,greens[0]);
   flower(k,p,.036+.003*(9-j),color);
  }
  prev=next;
 }
}

function waterCan(k,p,r){
 const {stem,piece}=k;
 piece('pot',enamel,p.x,p.y,p.z,r,1.42*r,r);
 const lip=offset(p,0,1.37*r,0);
 const tip=offset(p,1.51*r,1.96*r,0);
 stem(offset(p,.57*r,.29*r,0),tip,r*.131,brass);
 stem(tip,offset(tip,.148*r,.23*r,0),r*.21,brass);
 let prev=offset(p,-.88*r,.47*r,0);
 for(let j=1;j<=10;j++){
  const t=j*Math.PI/10;
  const v=offset(lip,-r*(.8+.77*Math.sin(t)),r*(-.214-.679*Math.cos(t)),0);
  stem(prev,v,.005,brass);prev=v;
 }
}
function basket(k,x,y,z){
 const {stem,d,h}=k;
 const hub=vec(x,y-.029,z),base=offset(hub,0,-.213*h,.164*d);
 const p=planter(k,base.x,base.y,base.z,.061,clay);
 for(let i=0;i<3;i++)stem(hub,polar(p,tau*i/3,.056,.003),.0025,reed);
 stem(offset(hub,0,.03,0),hub,.004,brass);
 rosette(k,p,.105,9);
 for(const s of [-1,1]){
  const end=offset(p,.035*s,.012,.074);
  stem(p,end,.003,greens[0]);hanging(k,end,.18*h,s===1?7:5);
 }
}

function wall(k,variant,pots){
 const {w,d,h,rand,choose,piece,stem}=k;
 const full=.949*w,back=-.237*d,front=.222*d,lower=.152*h;
 const rail=variant===1?.753*h:.94*h;
 function shelf(x,y,z,width,depth){
  piece('frame',ash,x,y-.016,z,width,.032,depth);
  for(const side of [-1,1]){
   piece('trim',enamel,x,y-.034,z+side*(depth/2-.022),width-.009,.024,.022);
   piece('trim',reed,x,y+.012,z+side*(depth/2-.005),width,.024,.01);
   piece('trim',reed,side*.405*w,y-.044,z,.03,.024,depth-.044);
  }
  if(y!==lower)for(const s of [-1,1]){
   piece('frame',ash,s*.424*w,y-.046,-d*.397,.098,.029,.045);
   stem(vec(s*.449*w,y-.18,-d*.397),vec(s*.409*w,y-.05,z+depth*.37),.009,reed);
  }
  piece('lamp',light,x,y-.041,z+depth*.26,width-.094,.005,.014);
 }
 for(const s of [-1,1]){
  const x=s*w*.449;
  piece('frame',ink,x,.019,0,.059,.038,d*.925);
  piece('frame',ash,x,rail/2+.011,-d*.397,.039,rail-.022,.04);
  piece('frame',ash,x,(lower+.006)/2,front,.039,lower-.07,.039);
  for(let i=1;i<9;i++)piece('trim',ink,x,rail*i/10,-d*.397+.0205,.009,.009,.002);
  stem(vec(x,.05,d*.36),vec(x,.28*h,-d*.398),.012,reed);
 }
 if(variant!==1)piece('frame',reed,0,rail,-d*.397,full,.037,.048);
 shelf(0,lower,front,full,d*.46);
 const upper=(variant===0?.282:variant===1?.438:.39)*h;
 shelf(0,upper,back,.852*w,d*.463);
 const row=variant===2?4:5;
 for(let i=0;i<row;i++){
  const x=(i-(row-1)/2)*(variant===2?.18:.17)*w-(variant===2?.129*w:0);
  const r=Math.min(w*.073,d*.135)*rand(.81,1);
  const p=planter(k,x,lower,front,r,choose([clay,reed,paper,enamel]));
  if(pots)pots.push({point:offset(p,0,-r*1.29*.005,0),r});
  else rosette(k,p,rand(.084,.114),9,i%2===0);
  if(i===0||i===3)marker(k,offset(p,.018,0,.024),.096);
 }
 if(variant===0){
  const y=upper+.089;
  piece('tray',enamel,0,upper,back,w*.84,.085,d*.338);
  piece('tray',soil,0,y-.004,back,w*.796,.004,d*.293);
  for(let j=0;j<3;j++){
   const level=upper+(rail-upper)*(.23+.299*j);
   piece('trim',brass,0,level,-d*.397,w*.898,.004,.004);
  }
  for(let i=-1;i<=1;i++)tomatoes(k,i*w*.277,y,back);
  marker(k,vec(-.349*w,y,back+.028),.118);
 }else if(variant===1){
  shelf(0,rail,back,.852*w,d*.42);
  for(const y of [upper,rail])for(let i=-2;i<=2;i++){
   const r=Math.min(w*.076,d*.139)*rand(.82,.99);
   const root=planter(k,.17*w*i,y,back,r,choose([clay,paper,reed,enamel]));
   if(y===rail&&Math.abs(i)===2){
    const end=offset(root,0,.033,d*.248);
    stem(root,end,.004,greens[0]);hanging(k,end,h*.414,9);
   }else if(y===rail&&i===0){
    for(let j=-1;j<=1;j++){
     const a=offset(root,j*.037,0,0),b=offset(a,j*.019,h*(j?.085:.124),0);
     stem(a,b,.022,0x58774f);
     stone(k,b,.021,0xb48449,.52);
    }
   }else{
    rosette(k,root,y===rail?.122:.101,11,true);
    if(y===upper&&i%2){
     const sprig=offset(root,.025,.165,.035);
     stem(root,sprig,.003,0x82985a);
     flower(k,sprig,.027,i>0?0xf08c45:0xffcb74);
    }
   }
  }
 }else{
  waterCan(k,vec(.306*w,lower,front),Math.min(w*.073,d*.139));
  for(const s of [-1,1]){
   const x=s*.357*w;
   stem(vec(x,rail,-d*.397),vec(x,rail,-d*.126),.006,brass);
  }
  piece('frame',ink,0,rail,-d*.127,.767*w,.032,.064);
  piece('lamp',light,0,rail-.019,-d*.127,.744*w,.007,.049);
  basket(k,-.362*w,rail,-d*.127);
  for(let i=-1;i<=1;i++){
   const r=Math.min(.102*w,.159*d);
   const a=planter(k,.277*w*i,upper,back,r,i===0?enamel:paper);
   orchid(k,a,i>0?-1:1);
  }
 }
}

export function botanyModule(item,planting='tropical'){
 const {kind,w,d,h,seed=0,index=0}=item;
 if(!['station','wall'].includes(kind)||![w,d,h].every(n=>Number.isFinite(n)&&n>0)){
  throw new RangeError('Invalid botanic module dimensions or kind');
 }
 const v=(((seed>>>0)+(index>>>0))%3),k=kit(item);
 if(kind==='station'&&planting!=='tropical'){
  station(k,v,true);
  const group=k.build('KASANE');
  plantIsland(group,item,planting);
  return group;
 }
 const pots=kind==='wall'&&planting!=='tropical'?[]:null;
 if(kind==='station')station(k,v);else wall(k,v,pots);
 const group=k.build((kind==='station'?['musa','citrus','palm']:['cordon','alpine','orchids'])[v]);
 if(pots)plantNursery(group,item,pots,planting);
 return group;
}

// Constant corner radii leave the hanging contacts on a straight face at
// both extremes of the span. All section dimensions here are in metres.
// The outside bead, returned inner wall and underside are separate from
// the soil. All four side faces are continuous at the strap height.
function gutter({w,d},earth){
 const path=[];
 for(let q=0;q<4;q++)for(let i=0;i<=4;i++){
  const [u,v]=rim[(12*q+i*3)%48];
  path.push([(q===0||q===3?1:-1)*(w/2-.047),(q<2?1:-1)*(d/2-.047),u,v]);
 }
 const n=path.length,vertices=[],index=[],colors=[];
 const levels=earth?[[.204,.021,.5],[.208,.017,.5],[.305,.017,.84],[.31,.024,1.08]]:
  [[.194,.021,.78],[.19,.018,.82],[.19,.013,.88],[.196,.006,1],[.308,.006,1],
   [.311,.003,.68],[.314,0,.94],[.328,0,1.12],[.33,.003,1.15],[.33,.014,1.04],
   [.326,.017,.78],[.208,.017,.6],[.204,.021,.5]];
 for(const [y,inset,value] of levels){
  const r=.027-inset;
  for(const [x,z,u,v] of path){
   vertices.push(x+u*r,y,z+v*r);colors.push(value,value,value);
  }
 }
 for(let row=1;row<levels.length;row++)for(let j=0;j<n;j++){
  const a=(row-1)*n+j,b=(row-1)*n+(j+1)%n;
  index.push(a,a+n,b+n,a,b+n,b);
 }
 for(const top of [false,true]){
  const [y,inset,value]=top?levels.at(-1):levels[0];
  const base=vertices.length/3,r=.027-inset;
  vertices.push(0,y+(top&&earth?.004:0),0);colors.push(value,value,value);
  for(const [x,z,u,v] of path){
   vertices.push(x+u*r,y,z+v*r);colors.push(value,value,value);
  }
  for(let i=0;i<n;i++){
   const j=base+1+i,l=base+1+(i+1)%n;
   if(top)index.push(base,l,j);else index.push(base,j,l);
  }
 }
 return surface(earth?'capsuleRim · substrate':'capsuleRim · hanging gutter',vertices,index,colors);
}


// The mast shoe rises to 30 mm and the bolt heads reach 49 mm. A ring
// on four feet outside the 93 mm shoe leaves that hardware accessible.
// The 71 mm inner radius also clears the 68 mm lower column ferrules.
function vinePlanter(){
 const section=[[.058,.096,enamel],[.067,.10,enamel],[.197,.10,enamel],
  [.199,.101,brass],[.215,.101,brass],[.217,.094,paper],[.209,.094,soil],
  [.209,.075,soil],[.215,.075,paper],[.215,.071,enamel],[.058,.071,enamel]];
 const loop=rim.filter((_,i)=>i%2===0),n=loop.length;
 const points=[],colors=[],index=[];
 for(let j=0;j<section.length;j++){
  const [y,r,color]=section[j];
  for(let i=0;i<n;i++){
   const [x,z]=loop[i],k=(i+1)%n,row=j*n,next=(j+1)%section.length*n;
   points.push(x*r,y,z*r);colors.push(...new T.Color(color));
   index.push(row+i,next+i,next+k,row+i,next+k,row+k);
  }
 }
 return surface('capsuleRim · planter collar',points,index,colors);
}

const lime=[0x658449,0xacc156,0x7d9d36,0x427342,0x8eaa57];
const meadow=[0x42805a,0x628f49,0x9dae4d,0x81a967,0x728f49];
function conservatoryLight(root){
 for(const m of root.children){
  // A small diffuse fill represents light passing through a thin blade.
  // Leave the coat, the metal supports and the earth opaque and unlit.
  if(m.userData.role==='foliage')m.material.emissive.setHex(0x192408);
  if(m.userData.role==='berry')m.material.emissive.setHex(0x531805);
 }
 return root;
}

export function climbingGardenVine({h,seed=0,index=0}){
 const k=kit({w:.204,d:.204,h,seed,index},.0005),{piece,stem,leaf,choose,rand}=k;
 const coral=((seed^index)&1)!==0,palette=coral?meadow:lime;
 const color=choose(coral?[0xff704a,0xfc8550,0xec6a46]:[0xffc749,0xf4db7f,0xffdb53]);
 const count=Math.ceil((h-.37)/.073),base=.208,turns=rand(2.42,3.02)*(coral?1:-1);
 const phase=rand(0,tau);
 const place=(a,y,r)=>vec(Math.cos(a)*r,y,Math.sin(a)*r);
 piece('vinePot',0xffffff,0,0,0,1,1,1);
 for(let i=0;i<4;i++){
  const a=i*tau/4+tau/8;
  stem(place(a,0,.0975),place(a,.062,.0975),.0032,ink);
 }
 let prev=place(phase,base,.085);
 for(let j=1;j<=count;j++){
  const t=j/count,y=base+t*(h-base-.158),a=phase+turns*t*tau;
  const normal=place(a,0,1),tangent=vec(-normal.z,0,normal.x);
  const p=place(a,y,.076+.002*Math.sin(t*21));
  stem(prev,p,j<6?.0038:.0028,j<5?bark:0x5c7738);
  if(j%10===4){
   // Slim raffia ties touch the vine on the outside of the lattice.
   const knot=i=>place(a+i*tau/8,y,i%8?.074:.079);
   for(let i=0;i<8;i++)stem(knot(i),knot(i+1),.002,reed);
  }
  if(j%7!==3){
   for(const side of [-1,1]){
    const tip=p.clone().addScaledVector(tangent,side*rand(.022,.049));
    tip.y+=rand(.057,.124)*(side===1||j%3?1:-.72);
    leaf(p,tip,rand(.018,.034),choose(palette),coral&&j%3===0?'spear':'ivy',normal);
   }
  }
  if(j%6===(coral?1:4)){
   const centre=place(a,y+.024,.081);
   stem(p,centre,.0018,greens[1]);
   for(let i=0;i<5;i++){
    const theta=i*tau/5+a,r=rand(.018,.026);
    const tip=centre.clone().addScaledVector(tangent,r*Math.cos(theta));
    tip.y+=r*Math.sin(theta);
    leaf(centre,tip,r*.49,color,'ivy',normal);
   }
   stem(centre,place(a,centre.y,.09),.005,coral?0xffbe47:0xf88431);
  }
  prev=p;
 }
 // A few shorter shoots show where the climber is rooted in the collar.
 for(let i=0;i<14;i++){
  const a=phase+i*tau/14,p=place(a,base,.085);
  leaf(p,place(a+.29,base+rand(.051,.124),.086),.014,choose(palette),'spear',place(a,0,1));
 }
 const root=k.build(coral?'coralvine':'sunvine');
 root.children.find(m=>m.userData.role==='vinePot').userData.finish='STONE';
 return conservatoryLight(root);
}

function strawberry(k,node,side){
 const {d,rand,choose,stem,leaf,piece}=k;
 const r=rand(.020,.025);
 const cap=vec(node.x+rand(-.03,.03),node.y-.028,side*(d/2-.037));
 stem(node,cap,.0014,0x61703e);
 piece('berry',choose([0xe53a1a,0xff6532,0xf33d20,0xff5029,0xee8d34]),
  cap.x,cap.y-2.25*r,cap.z,r,2.25*r,r);
 for(let j=0;j<3;j++)leaf(cap,polar(cap,j*tau/3,r*1.12,-.008),.006,greens[0],'spear');
}

function runner(k,x,side,end,accent,corolla,palette){
 const {d,rand,choose,stem,leaf}=k;
 const root=vec(x,.311,side*(d/2-.070));
 const shoulder=offset(root,rand(-.032,.032),.058,side*.032);
 const lip=vec(x,.328,side*(d/2-.011));
 const phase=rand(0,tau),drift=rand(-.069,.069),hue=choose(palette);
 const bow=rand(.028,.057)*(drift<0?-1:1),reach=d*rand(.22,.40);
 stem(root,shoulder,.0036,hue);stem(shoulder,lip,.0034,hue);
 for(const sign of [-1,1])leaf(shoulder,offset(shoulder,sign*.096,.042,side*.026),.043,choose(palette),'ivy');
 let prev=lip;
 for(let i=1;i<=6;i++){
  const t=i/6,u=Math.max(0,(i-2)/4);
  // Two nodes descend past the vertical wall before the arch turns
  // underneath. Its underside is a second, downward-facing leaf layer.
  const y=i===1?.252:.177+(end-.177)*u;
  const curl=reach*Math.sin(u*2.15);
  const a=vec(x+drift*t+bow*Math.sin(t*5+phase),y,side*(d/2-.011-curl));
  stem(prev,a,.0033-.0014*t,0x708344);
  for(const sign of [-1,1]){
   const point=prev.clone().lerp(a,sign>0?.29:.68);
   const tip=offset(point,sign*rand(.058,.096),-rand(.048,.093),-side*rand(.002,i>2?.048:.009));
   leaf(point,tip,rand(.03,.051),choose(palette),'ivy',null,side<0);
  }
  if(i===2){
   const heart=offset(a,-drift*.71,-.052,-side*d*.218);
   stem(a,heart,.0028,hue);
   for(let j=0;j<4;j++){
    const tip=polar(heart,phase+j*golden,rand(.084,.141),-rand(.009,.065));
    leaf(heart,tip,rand(.039,.056),choose(palette),'ivy',rand(-.65,.65),true);
   }
  }
  if(accent&&i===2){
   if(accent==='fruit')strawberry(k,a,side);
   else{
    const bud=vec(a.x+rand(-.04,.04),y-.058,side*(d/2-.036));
    stem(a,bud,.0021,hue);
    flower(k,bud,rand(.045,.054),corolla);
   }
  }
  prev=a;
 }
}

export function hangingGardenTray(item){
 const k=kit(item,.0005),{w,d,h,rand,choose,leaf,stem,piece}=k;
 const variety=((item.seed>>>0)+(item.index>>>0))%3;
 const palette=variety===1?meadow:lime;
 const finish=choose([[0xf0d1a2,0xdca072],[0xaec4a5,0x91b3a5],[paper,0xe9c9ae]][variety]);
 piece('cassette',finish,0,0,0,1,1,1);
 piece('substrate',soil,0,0,0,1,1,1);
 // Contrasting folded returns, with a different rhythm for each crop.
 const rail=[enamel,reed,clay][variety];
 for(const sign of [-1,1]){
  piece('trim',rail,0,.192,sign*d*(.207+.027*variety),w-.151,.004,.012);
  piece('trim',rail,0,.217,sign*(d/2-.025),w-.117,.009,.003);
 }
 if(variety!==2)piece('trim',variety===0?reed:paper,0,.192,0,w-.166,.004,.033);
 const pots=Math.max(3,Math.min(8,Math.round(w/.20))),spacing=(w-.08)/pots;
 const cascades=Math.max(2,Math.min(5,Math.round(w/.32)));
 const lead=Math.floor(rand(0,pots)),shades=variety===1?blue:greens;
 const corolla=choose(variety===0?[0xfff2c0,0xffdf8c]:[0xffaf39,0xffde6b,0xff5d2f,0xff956b]);
 for(let i=0;i<pots;i++){
  const x=(i+.5-pots/2)*spacing+rand(-.011,.011),z=rand(.018,.047);
  const root=vec(x,.312,z),rise=h-.315;
  const tip=offset(root,rand(-.033,.033),rise*(i===lead?.81:rand(.46,.79)),rand(-.033,.033));
  rosette(k,root,Math.min(spacing*.79,.165)*rand(.83,1.04),6,variety===1&&i%2===0);
  stem(root,tip,.0032,choose(shades));
  const phase=rand(0,tau);
  for(let j=0;j<4;j++){
   const at=root.clone().lerp(tip,.28+j*.21);
   const p=polar(at,phase+j*golden,rand(.072,.127),rise*rand(.12,.29));
   leaf(at,p,rand(.021,.044),choose(shades),j%2?'spear':'leaf');
  }
  if(variety===1){
   // Clusters on the tips of the flowering herb spikes.
   const color=choose([0xa296ba,0xb8a5b8,0xe3d5c6]);
   stem(tip,offset(tip,0,.033,0),.0035,color);
   for(let j=0;j<4;j++){
    const node=offset(tip,0,j*.006,0);
    leaf(node,polar(node,phase+j*golden,.014,.013),.007,color,'spear');
   }
  }else if(i%(variety===2?2:3)===0)flower(k,tip,rand(.036,.054),corolla);
  for(const sign of [-1,1])piece('trim',choose([0x846151,0x977153,0x5e493a]),
   x+rand(-.042,.042),.313,sign*rand(.038,.076),.019,.008,.012,0,rand(0,tau));
 }
 for(const s of [-1,1]){
  const long=Math.floor(rand(0,cascades));
  for(let i=0;i<cascades;i++){
   const x=(i+.5-cascades/2)*(w-.133)/cascades+rand(-.018,.018);
   const end=long===i?(s===1?.003:rand(.011,.045)):rand(.034,.106);
   const fruit=variety===0&&i!==(long+1)%cascades;
   const flower=variety===2&&i===long;
   runner(k,x,s,end,fruit?'fruit':flower?'flower':null,corolla,palette);
  }
 }
 const group=k.build(['strawberry','herbs','flowers'][variety]);
 for(const mesh of group.children){
  if(mesh.userData.role==='cassette')mesh.userData.finish='METAL';
  if(mesh.userData.role==='substrate')mesh.userData.finish='STONE';
 }
 return conservatoryLight(group);
}
