import * as T from 'three';
import {sofaPanel} from './space-sofa-storage.js';
import {classicSofa} from './space-classic-sofa.js';
import {sectional} from './space-sectional.js';
import {podium} from './space-podium.js';
import {facePlate} from './space-capsule.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {clip} from './room-envelope.js';
import {fittedSolid} from './space-model.js';
import {mirror} from './space-zones.js';

const bronze=0x392e27,brass=0xb08a5b,linen=0xe6d6bc,oak=0xb88454,walnut=0x59392a;
const pi=Math.PI;

// Wrap a Sculta blank over the front edge of the seat. The warp, woven
// borders and individual tassels follow the same folds around the bend.
function throwBlanket(group,width,side){
 const blank=component('stem'),p=blank.attributes.position,vertices=[],colors=[];
 const nx=36,nz=24,w=Math.min(.31,width*.25),middle=side*(width/2-.155-w/2);
 function mapped(i,j,thickness){
  const u=i/nx,fold=.007*Math.sin(31*u)+.0036*Math.sin(67*u+1.6)+.003*Math.cos(88*u);
  const r=.047+thickness*.008+fold,angle=Math.max(0,Math.min(pi/2,(j-7)*pi/12));
  const x=middle+w*(u-.5)+.004*Math.sin(j*.47);
  const y=.393+r*Math.cos(angle)-Math.max(0,j-13)*.026+.004*Math.sin(16*u+j*.17);
  const z=-.035+r*Math.sin(angle)+Math.min(0,j-7)*.026+Math.max(0,j-13)**2*.00014;
  return [x,y,z];
 }
 for(let k=0;k<p.count;k+=3){
  const xs=[0,1,2].map(n=>p.getX(k+n)),zs=[0,1,2].map(n=>p.getZ(k+n));
  const fx=xs.every(x=>x===xs[0]),fz=zs.every(z=>z===zs[0]);
  for(let i=0;i<(fx?1:nx);i++)for(let j=0;j<(fz?1:nz);j++){
   for(let n=0;n<3;n++){
    const col=(xs[n]+.5)*(fx?nx:1)+i,row=(zs[n]+.5)*(fz?nz:1)+j;
    vertices.push(...mapped(col,row,p.getY(k+n)));
    colors.push(...new T.Color([2,4,32,34].includes(col)||row===22?0x635246:0xbba990));
   }
  }
 }
 blank.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 blank.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 blank.deleteAttribute('uv');blank.deleteAttribute('normal');blank.computeVertexNormals();
 const mesh=new T.Mesh(blank,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}));
 mesh.name='Плед';mesh.userData.finish='FABRIC';mesh.castShadow=mesh.receiveShadow=true;
 group.add(mesh);
 const fringe=props('Плед');
 for(let i=0;i<=nx;i++){
  const [x,y,z]=mapped(i,nz,0),length=.041+.013*Math.cos(i*.9);
  fringe.part('stem',i%3?0xb7a58f:0x90785f,x,y-length/2,z+.006,.004,length+.004,.004,-.22,0,.05*Math.cos(i));
 }
 batch(group,fringe,'FABRIC');
}

function batch(group,parts,finish){
 const source=parts.build();
 for(const mesh of [...source.children]){
  mesh.name=source.name;
  if(finish)mesh.userData.finish=finish;
  else if(source.name==='Чайный стол'&&mesh.geometry.name==='Sculta · barrel')mesh.userData.finish='STONE';
  group.add(mesh);
 }
}

function carpet(group,width,gap){
 const carpet=props('Ковёр'),rx=width/2-.022,rz=gap/2-.003,center=gap/2-.022;
 for(const [color,inset,y] of [[0x554237,0,.005],[0xb39678,.013,.011],[0x705b50,.036,.013],[0xa18b77,.046,.015]]){
  carpet.part('table',color,0,y,center,rx-inset,y===.005?.01:.002,rz-inset);
 }
 for(let i=0;i<148;i++){
  const u=i*pi/74,x=rx*Math.cos(u),z=rz*Math.sin(u);
  carpet.part('stem',i%3?0x9a8069:0xcfb695,x,.006,center+z,.006,.006,.024+.009*Math.sin(i),0,pi/2-u);
 }
 batch(group,carpet,'FABRIC');
}

// Read the actual six-sided rim of the Sculta blank. The same profile
// drives the table, the open shelf and the relief between them.
const hexagon=(()=>{
 const g=component('floret'),p=g.attributes.position,ring=[];
 for(let i=0;i<p.count;i++){
  if(p.getY(i)<0)continue;
  const v=new T.Vector2(p.getX(i),p.getZ(i));
  if(!ring.some(q=>q.equals(v)))ring.push(v);
 }
 g.dispose();
 return ring.sort((a,b)=>a.angle()-b.angle());
})();

function tabletop(w,d){
 // Lengthen the middle of a large slab, while preserving usable end
 // facets. Both the corner rounding and edge radii are in metres.
 const rise=Math.max(...hexagon.map(v=>v.y));
 const run=Math.min(w*.246,d*.35),corner=.024;
 const contour=hexagon.map(({x,y})=>new T.Vector2(
  Math.sign(x)*(w/2-(1-Math.abs(x))*2*run),y*d/(2*rise)));
 const arc=[];
 contour.forEach((v,i)=>{
  const a=contour.at(i-1).clone().sub(v).normalize();
  const b=contour[(i+1)%6].clone().sub(v).normalize();
  const direction=a.add(b).normalize(),u=direction.angle()+pi;
  const turn=Math.acos(-direction.dot(new T.Vector2(b.y,-b.x)));
  const origin=v.clone().addScaledVector(direction,corner/Math.cos(turn));
  for(let j=0;j<=4;j++){
   const t=u+turn*(j/2-1);
   arc.push({origin,dx:Math.cos(t),dz:Math.sin(t)});
  }
 });
 const points=[],normals=[],index=[],n=arc.length,h=.017;
 // A soft 5 mm top edge, a deeper undercut and a flat central band.
 for(const sign of [-1,1])for(let i=0;i<=3;i++){
  const r=sign>0?.005:.011,t=pi/6*(sign>0?i:i-3),c=Math.cos(t);
  const y=sign*(h-r)+r*Math.sin(t),distance=corner-r*(1-c);
  for(const {origin,dx,dz} of arc){
   points.push(origin.x+dx*distance,y,origin.y+dz*distance);
   normals.push(dx*c,Math.sin(t),dz*c);
  }
 }
 const last=points.length/3-n;
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  for(let k=0;k<last;k+=n){
   const a=k+i,b=k+j;
   index.push(a,a+n,b+n,a,b+n,b);
  }
  index.push(last+n,i,j,last+n+1,last+j,last+i);
 }
 points.push(0,-h,0,0,h,0);normals.push(0,-1,0,0,1,0);
 const g=new T.BufferGeometry();
 g.name='Sculta · шестигранная столешница';
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setIndex(index);
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xc38e5e,roughness:.58}));
 mesh.name='Чайный стол';mesh.userData.finish='WOOD';
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}

function teaTable(group,box,side,line,center){
 const [near,far,a,b]=mirror(side,box),w=b-a-.012,d=far-near-.012;
 const tea=props('Чайный стол'),{part,at}=tea,top=.493;
 const metal=(...args)=>part('stock',...args,0,0,0,'metal');
 const ceramic=(color,x,y,z,r,h)=>part('barrel',color,x,top+y,z,r,h,r);
 const cx=side*((a+b)/2-center),cz=line-(near+far)/2;
 const slab=tabletop(w,d);slab.position.set(cx,top-.017,cz);group.add(slab);
 at(cx,0,cz,0,()=>{
  const legs=Math.min(w*.29,.232);
  for(const x of [-legs,legs]){
   for(const z of [-d*.26,d*.26])metal(bronze,x,.231,z,.022,.458,.022);
   metal(bronze,x,.021,0,.022,.021,d*.52+.022);
   metal(bronze,x,.45,0,.022,.02,d*.52+.022);
  }
  // Unglazed foot, dark drink recessed below the lip, swept handle.
  const u=-w*.235,z=d*.019;
  ceramic(0xb19471,u,.003,z,.036,.006);
  ceramic(linen,u,.057,z,.043,.104);
  ceramic(0x5d3925,u,.1087,z,.036,.002);
  for(let i=0;i<10;i++){
   const a=(i+.5)*pi/10;
   part('stock',linen,u+.04+.034*Math.sin(a),top+.057+.035*Math.cos(a),z,.009,.0125,.011,0,0,pi/2-a);
  }
  const x=w*.16,v=-d*.19;
  ceramic(0xceae8d,x,.012,v,.038,.024);
  ceramic(0xe4c6a5,x,.049,v,.052,.065);
  ceramic(0xdaba92,x,.084,v,.039,.037);
  ceramic(0x664635,x,.1026,v,.03,.002);
  if(w>.7)for(let i=-2;i<=2;i++){
   const h=.125+.019*(i+2);
   part('stem',0xa58950,x+i*.017,top+.092+h/2,v,.0027,h,.0027,.057*i,0,-.17*i);
   for(let j=0;j<4;j++)part('floret',j%2?0xc2a064:0xb29969,
    x+i*(.016+h*.083)+.012*Math.cos(j*2),top+.087+h-j*.013,v+.011*Math.sin(j),.009,.017,.007);
  }
  for(let i=0;i<3;i++)part('upholstery',i===1?0xab906e:linen,w*.11,top+.0045+.006*i,d*.205,
   Math.min(.164,w*.32),.008,Math.min(.103,d*.28),0,.126-i*.039);
 });
 batch(group,tea);
}

function readingLamp(group,width,depth,side){
 const metal=props('Бра'),shade=props('Абажур');
 const rod=(x,y,z,w,h,d,angle=0)=>metal.part('stock',bronze,x,y,z,w,h,d,angle,0,0,'metal');
 const x=side*(width/2-.145),z=-.132,back=-depth-.011,reach=z-back;
 const post=side*(width/2-.048);
 rod(post,.282,back,.035,.024,.047);
 rod(post,.568,back,.014,.571,.014);
 rod((post+x)/2,.853,back,Math.abs(post-x)+.012,.014,.014);
 rod(x,1.12,back,.012,.59,.012);
 for(let i=0;i<16;i++){
  const point=j=>[1.415+.113*Math.sin(j*pi/16),back+reach*(1-Math.cos(j*pi/16))/2];
  const [a,b]=point(i),[u,v]=point(i+1);
  rod(x,(a+u)/2,(b+v)/2,.012,Math.hypot(u-a,v-b)+.002,.012,Math.atan2(v-b,u-a));
 }
 rod(x,1.388,z,.012,.058,.012);
 for(let i=0;i<32;i++)shade.at(x,1.279,z,i*pi/16,()=>{
  shade.part('stem',i%4?0xecbd83:0xd9a975,0,0,.113,.024,.166,.003,-.122);
 });
 shade.part('barrel',0xffe6bd,x,1.198,z,.121,.005,.121,0,0,0,'glow');
 metal.part('barrel',brass,x,1.362,z,.105,.004,.105,0,0,0,'metal');
 batch(group,metal);batch(group,shade,'FABRIC');
 return [x,1.166,z];
}

function relief(group,width,depth,side,seed=0){
 const panel=props('Торцевое панно'),tones=[0x9d6943,0xa57048,0xad7750,0xb27c53];
 const strip=width<.57?width:.269,w=width-.066-strip,x0=-side*strip/2;
 const columns=Math.max(6,Math.round((w/.057-.5)/1.5)),rows=6;
 const r=w/(1.5*columns+.5),pitch=.566/rows,phase=(seed%113)/18;
 panel.part('stock',walnut,0,1.213,-depth+.017,width-.01,.618,.034);
 if(w>0)panel.part('stock',0x5a3d2c,x0,1.214,-depth+.035,w+.011,.593,.012);
 // One wood family. Only the cut depth changes in a broad undulation.
 for(let i=0;w>0&&i<columns;i++)for(let j=0;j<rows-(i%2);j++){
  const y=j+.5*(i%2),wave=.5+.3*Math.sin(i*.68+y*.34+phase)+.2*Math.cos(y*.96-i*.19);
  const thick=.013+.043*wave;
  panel.part('floret',tones[Math.min(3,Math.floor(wave*4))],x0+(i-(columns-1)/2)*1.5*r,
   .931+(y+.5)*pitch,-depth+.041+thick/2,r-.0015,thick,pitch/Math.sqrt(3)-.0015,pi/2);
 }
 const x=w>0?side*(width/2-strip/2-.014):0;
 facePlate(group,'Обод вставки',brass,x,1.213,-depth+.039,.226,.568,.109,.011);
 const mirror=facePlate(group,'Зеркальная вставка',0xc8d7d2,x,1.213,-depth+.047,.206,.548,.101,.006);
 mirror.userData.finish='METAL';
 Object.assign(mirror.material,{metalness:.93,roughness:.105,envMapIntensity:1.04});
 batch(group,panel);
}

// Local +Z points into the room. Keep free-standing items inside the
// guaranteed bay, and scribe the joinery across the residual wedge only.
export function spaceLiving(plan){
 const {shell,best:c}=plan,run=c.sofa,across=run.facing==='kitchen';
 const {line,width,center,side}=run;
 const [,,a,b]=across?[0,c.seatBox[3],c.seatBox[0],c.seatBox[1]]:mirror(side,c.seatBox);
 const inner=across?c.lounge[2]:mirror(side,c.lounge)[0];
 const root=new T.Group(),group=new T.Group();
 root.name='Гостиная';group.position.set(across?center:side*line,0,across?line:center);
 group.rotation.y=across?pi:-side*pi/2;
 root.add(group);
 if(c.podium){
  const [x,y,z]=podium(group,plan);
  root.userData.lamp=across?[center-x,y,line-z]:[side*(line-z),y,center+side*x];
  root.updateMatrixWorld(true);
  return root;
 }
 const day=c.classic?classicSofa(group,plan):sectional(group,plan);
 const exposed=across||shell.triangles.some(t=>{
  if(!plan.glass.has(t.key)&&!plan.entryCells.has(t.key))return false;
  const strip=clip(clip(clip(t.p,2,a,1),2,b,-1),0,line*side,side);
  const visible=clip(clip(strip,1,.45,1),1,1.55,-1);
  if(plan.glass.has(t.key)||!plan.opening)return visible.length>0;
  // The portal set also includes opaque infills, skirt and canopy cells.
  // Project only the door and sidelight to determine actual obstruction.
  const {width,side:light}=plan.opening,[tx,tz]=plan.threshold;
  const angle=plan.rotation*Math.PI/180;
  const lateral=visible.map(([x,,z])=>(x-tx)*Math.cos(angle)+(z-tz)*Math.sin(angle));
  return Math.min(...lateral)<width/2+light+.075&&Math.max(...lateral)>-width/2-.075;
 });
 const panel=!exposed&&sofaPanel(plan,root.userData.chest);
 if(panel){
  const {l,r,depth,end}=panel;
  const A=center+side*l,B=center+side*r,back=Math.min(A,B),front=Math.max(A,B);
  function scribe(name,start,lo,hi,color,from=back,to=front){
   if(end-depth+start<1e-5)return;
   const shape=fittedSolid(plan,mirror(side,[line+depth-start,line+end,from,to]),lo,hi);
   if(!shape.attributes.position.count){shape.dispose();return}
   const piece=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.72}));
   piece.name=name;piece.castShadow=piece.receiveShadow=true;root.add(piece);
  }
  scribe('Щека ниши',0,.904,1.524,walnut,front-.022,front);
  scribe('Карниз',.06,1.524,1.55,oak);
  const mount=new T.Group();mount.position.x=(l+r)/2;group.add(mount);
  relief(mount,panel.width,depth,side,plan.seed);
 }
 if(!c.classic)throwBlanket(day,width,side);
 carpet(group,width,line-inner);
 if(c.coffeeBox){
  const [l,r,a,b]=c.coffeeBox;
  if(across)teaTable(group,[a,b,-r,-l],1,line,-center);
  else teaTable(group,c.coffeeBox,side,line,center);
 }
 const support=side===1?run.modules[0].back[0]:run.modules.at(-1).back[1];
 const [x,y,z]=readingLamp(group,width,support,-side);
 root.userData.lamp=across?[center-x,y,line-z]:[side*(line-z),y,center+side*x];
 root.updateMatrixWorld(true);
 return root;
}
