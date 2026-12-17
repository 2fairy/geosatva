import * as T from './three-runtime.js';
import {classicLayout} from './space-classic-layout.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {pillow} from './space-fabric.js';
import {sofaReturn,foldingBack} from './space-sofa-return.js';

// The HD6 lounge's split olive seat, slim bronze feet and 846 mm back.
// The origin here is the front edge of the fitted run. Depth goes into
// the wall along -Z. The two loose cushions need not match the box count.
const olive=0x505432,arm=0x64663d,seat=0x727249,back=0x74764a;
const bronze=0x43372b,cap=0xaf8353;

function pad(group,name,color,l,r,lo,hi,profile){
 const g=component('upholstery'),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=l+(p.getX(i)+.5)*(r-l),t=p.getY(i)+.5;
  p.setXYZ(i,x,lo+t*(hi-lo),profile(x,t,p.getZ(i)+.5));
 }
 g.deleteAttribute('uv');g.computeVertexNormals();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.92}));
 mesh.name=name;mesh.userData.finish='FABRIC';
 mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
 return mesh;
}

// Follow the individual rear facets behind the straight seat cushions.
// The infill ends on the fixed shelf and never covers a lifting lid.
function fillReturn(day,sections){
 const blank=component('stem'),p=blank.attributes.position,vertices=[];
 for(const {knots,line,depth} of sections)for(let k=1;k<knots.length;k++){
  const l=knots[k-1],r=knots[k];
  if(r-l<.0001)continue;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)<0?l:r;
   vertices.push(x,p.getY(i)<0?.27:.429,p.getZ(i)>0?-line(x):-.005-depth(x));
  }
 }
 blank.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 blank.deleteAttribute('uv');blank.deleteAttribute('normal');blank.computeVertexNormals();
 const filler=new T.Mesh(blank,new T.MeshStandardMaterial({color:olive,roughness:.86}));
 filler.name='Полка за подушками';filler.userData.finish='FABRIC';
 filler.castShadow=filler.receiveShadow=true;day.add(filler);
}

function frame(group,sofa,bed){
 const w=sofa.width;
 const body=props('Основание дивана');
 body.part('upholstery',olive,0,.207,-.27,w-.014,.126,.52);
 for(const side of [-1,1])for(const z of [-.08,-.465]){
  const x=side*(w/2-.078);
  body.part('stock',bronze,x,.084,z,.025,.12,.025,0,0,0,'metal');
  body.part('stock',cap,x,.012,z,.027,.024,.027,0,0,0,'metal');
 }
 const fixed=body.build();
 for(const mesh of fixed.children)mesh.userData.finish=mesh.material.metalness>.4?'METAL':'FABRIC';
 group.add(fixed);
 if(!bed)return;
 // Match the existing guest mattress datum, including its narrower
 // crosswise variant. The arms lift off with the seat before extension.
 const rail=props('Опора спального места');
 const width=(sofa.facing==='kitchen'?bed[1]-bed[0]:bed[3]-bed[2])-.008;
 rail.part('stock',olive,0,.256,.154,width,.028,.328);
 for(const side of [-1,1]){
  const x=side*(width/2-.061);
  rail.part('stock',bronze,x,.121,.281,.032,.242,.032,0,0,0,'metal');
  rail.part('stem',bronze,x,.223,.1345,.031,.038,.261,0,0,0,'metal');
 }
 const night=rail.build();
 night.visible=false;night.userData.sofaNight=true;
 night.traverse(o=>{o.userData.skipDensity=true});
 group.add(night);
}

export function classicSofa(group,plan){
 const {sofa,sofaBed}=plan.best,{side}=sofa;
 const day=new T.Group();day.name='Оливковый диван';day.userData.sofaDay=true;
 const study=sofaReturn(group,plan,{podium:false});
 frame(group,sofa,sofaBed);
 const {seats,arms,inside}=classicLayout(sofa);
 const sections=[...seats,...arms],welt=props('Кант сидений');
 for(const m of arms){
  const stop=m.back[0];
  pad(day,'Подлокотник',arm,m.l,m.r,.27,.616,(x,t,u)=>-.005-(stop-.005)*(1-u));
 }
 for(const m of seats){
  const {l,r,line}=m;
  pad(day,'Сиденье дивана',seat,l,r,.27,.432,(x,t,u)=>-.008-(line(x)-.008)*(1-u));
  welt.part('rivet',olive,(l+r)/2,.348,-.0079,.0019,m.width*.70,.0019,0,0,Math.PI/2);
  const cushion=pad(day,'Спинка дивана',back,l+.001,r-.001,.432,.846,
   (x,t,u)=>-line(x)+.048-.044*t+.150*u);
  if(study?.boxes.some(q=>q.l<r&&q.r>l))foldingBack(group.parent??group,m,cushion);
 }
 for(const s of seats.length>1?[-1,1]:[side]){
  const m=s<0?seats[0]:seats.at(-1);
  const size=Math.min(.348,m.width*.63),x=s*(inside-size*.62);
  const depth=Math.min(m.line(x-size*.60),m.line(x+size*.60));
  const soft=pillow(size,.138,size,s===1?0xc6ae91:0xe6d4bb,(plan.seed??0)%17+s);
  soft.rotation.set(Math.PI/2-.24,s*.27,-s*.13,'YXZ');
  soft.position.set(x,.432+.497*size,-Math.max(.166,depth-.354));
  soft.userData.classicPillow=true;day.add(soft);
 }
 fillReturn(day,sections);
 const seams=welt.build();
 for(const mesh of seams.children)mesh.userData.finish='FABRIC';
 day.add(seams);day.traverse(o=>{o.userData.skipDensity=true});
 group.add(day);
 return day;
}
