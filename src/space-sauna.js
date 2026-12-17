import {saunaLinen} from './space-sauna-linen.js';
import * as T from './three-runtime.js';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {saunaLocal,saunaOpening,saunaView} from './space-sauna-plan.js';
import {builtSauna} from './space-sauna-built.js';
import {bronzeGlass} from './space-sauna-mill.js';

const pi=Math.PI,dark=0x433934,deep=0x594639,ash=0xd6ac78,oak=0xb38555,
 brass=0xb49b73,iron=0x383c3c,light=0xffdca7;
const boards=[0xe0ba88,0xd7b181,0xe4c294,0xd9b486,0xcca370];
const cladding=[0x936a49,0x986c49,0x815b3f,0x906749];
const slides=new WeakMap();
const board=(k,...args)=>k.part('stem',...args);
function bar(k,a,b,y,h,d,tint){
 const [x,z]=a,[u,v]=b;
 board(k,tint,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,d,0,-Math.atan2(v-z,u-x));
}
function finish(kit){
 const group=kit.build();
 for(const mesh of group.children){
  const shape=mesh.geometry.name;
  mesh.userData.finish=mesh.material.metalness>.4?'METAL':shape.endsWith('seatPad')?'STONE':
   shape.endsWith('upholstery')?'FABRIC':shape.endsWith('floret')?'LEAF':'WOOD';
 }
 return group;
}

// Scribe a Sculta blank at each change of slope. The polygon used by
// the walk and the plan is also the outside edge of the slatted top.
function mill(name,finish){
 const g=component('stem'),p=g.attributes.position,points=[],colors=[];
 function plank(shape,a,b,lo,hi,tint){
  const l=shape[0][0],r=shape[1][0],turn=shape[2][1],color=new T.Color(tint);
  if(a<turn&&b>turn){
   plank(shape,a,turn,lo,hi,tint);plank(shape,turn,b,lo,hi,tint);return;
  }
  if(b-a<1e-6)return;
  for(let i=0;i<p.count;i++){
   const z=p.getZ(i)<0?a:b,cut=Math.max(0,z-turn);
   points.push(p.getX(i)<0?l+cut:r-cut,p.getY(i)<0?lo:hi,z);
   colors.push(color.r,color.g,color.b);
  }
 }
 return {plank,build(){
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.deleteAttribute('uv');g.deleteAttribute('normal');g.computeVertexNormals();
  g.name='Sculta · stem · '+name;
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,
   roughness:finish==='METAL'?.47:.73,metalness:finish==='METAL'?.5:0}));
  mesh.name=name;mesh.userData.finish=finish;mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
 }};
}

function envelope(k,q){
 const {x,z,w,d,h,inner,rear,front,head,half}=q,H=h-.056;
 // Three continuous cores with a deep outer shadow joint and a lighter
 // interior lining. Front jambs return behind the sliding glass.
 function wall(length){
  const n=Math.ceil(length/.094),step=length/n;
  // The room density field uses one axis-aligned box per instance.
  // Segment the backing too, so a rotated wall leaves the room empty.
  for(let i=0;i<n;i++){
   const u=(i+.5)*step-length/2;
   board(k,deep,u,H/2,.037,step,H,.04);
   board(k,cladding[(i*3)%4],u,H/2,.0085,step-.0036,H,.017);
   board(k,boards[(i*7)%5],u,H/2,.0655,step-.0023,H,.017);
  }
 }
 k.at(0,0,-z,0,()=>wall(inner*2));
 for(const s of [-1,1]){
  k.at(s*x,0,0,-s*pi/2,()=>wall(d));
  const width=inner-half,c=s*(inner+half)/2;
  board(k,deep,c,head/2,front+.011,width,head,.022);
  const n=14,step=(width-.028)/n;
  for(let i=0;i<n;i++)board(k,cladding[(i+2)%4],s*(half+.028+(i+.5)*step),head/2,front+.029,
   step-.006,head,.014);
  board(k,oak,s*(.858+inner)/2,head/2,(front+.036+z)/2,inner-.858,head,z-front-.036);
  board(k,ash,s*(half+.014),head/2,front+.029,.028,head,.014);
 }
 board(k,dark,0,(H+head)/2,z-.081,2*inner,H-head,.122);
 board(k,oak,0,H-.047,z-.01,2*inner,.094,.02);
 board(k,iron,0,head-.004,q.track,1.688,.008,.031,0,0,0,'metal');
 // A flush entry. The dark channels stay between the small floor slats.
 board(k,dark,0,.002,(front+rear)/2,2*inner,.004,front-rear);
 const n=19,step=2*inner/n;
 for(let i=0;i<n;i++)board(k,cladding[(i*3)%4],(i+.5)*step-inner,.008,(front+rear)/2,step-.004,.008,front-rear);
 board(k,oak,0,.006,(front+z)/2,half*2,.012,z-front);
 const lid=props('Потолок парной');
 board(lid,deep,0,h-.028,0,w,.056,d);
 for(let i=0;i<18;i++){
  const u=2*inner*((i+.5)/18-.5);
  board(lid,boards[(i*3)%5],u,H-.007,(front+rear)/2,2*inner/18-.004,.014,front-rear);
 }
 for(const side of [-1,1])board(lid,light,side*(inner-.08),H-.017,(rear+front)/2,.016,.006,
  front-rear-.184,0,0,0,'glow');
 return finish(lid);
}

function seating(k,q){
 const top=mill('Полки со скошенными торцами','WOOD');
 for(const [i,p] of q.benches.entries()){
  const [[l,a],[r],,[,b]]=p,y=q.tops[i],w=r-l;
  const count=i?11:6,pitch=(b-a)/count;
  for(let j=0;j<count;j++)top.plank(p,a+j*pitch+(j?.002:0),
   a+(j+1)*pitch-(j===count-1?0:.002),y-.036,y,boards[(j*3+i)%5]);
  // The light sits in a reveal beneath each overhang. Rails turn
  // around the same two chamfers as the boards.
  const rim=p.map(([x,z])=>[x+Math.sign((l+r)/2-x)*.025,z+Math.sign((a+b)/2-z)*.025]);
  for(let j=1;j<rim.length;j++)bar(k,rim[j],rim[(j+1)%rim.length],y-.084,.096,.026,oak);
  board(k,light,(l+r)/2,y-.101,b-.009,w-.253,.009,.006,0,0,0,'glow');
  for(const x of [l+.066,r-.066])for(const z of [a+.065,b-.119])
   board(k,deep,x,(y-.036+.012)/2,z,.046,y-.048,.046);
  for(const z of [a+.065,b-.119])board(k,dark,(l+r)/2,y-.058,z,w-.178,.044,.036);
  if(!i)for(let j=0;j<5;j++)board(k,boards[j],0,.22+j*.1,b-.112,w-.179,.085,.02);
 }
 // Rear headrest with a recessed wash of light over the slats.
 const H=q.tops[0],z=q.rear;
 for(const x of [-.79,0,.79])board(k,deep,x,H+.305,z+.012,.039,.461,.024);
 for(let j=0;j<4;j++)board(k,boards[j],0,H+.158+j*.111,z+.036,1.835,.094,.024);
 board(k,light,0,H+.534,z+.029,1.79,.009,.01,0,0,0,'glow');
 for(const side of [-1,1]){
  const x=side*.796;
  for(const u of [-.066,.066])board(k,oak,x+u,H+.027,-.553,.018,.054,.352);
  for(let j=0;j<6;j++)board(k,boards[(j+2)%5],x,H+.061,-.703+j*.059,.197,.014,.052);
 }
 const mesh=top.build();
 // The L and the two seat heights share one draw call. Its combined
 // bounds span the aisle, so only the individual rails contribute AO.
 mesh.userData.skipDensity=true;
 return mesh;
}

// A visual placeholder with a dark stone tray. No combustion, services
// or performance assumptions are part of the assembly.
function appliance(k,q){
 const m=mill('Условный прибор','METAL'),p=q.heater;
 const [[l,a],[r],,[,b]]=p,x=(l+r)/2,z=(a+b)/2;
 board(k,dark,x,.063,z,.232,.102,.246);
 m.plank(p,a,b,.114,.589,iron);
 m.plank(p,a,b,.589,.615,0x70685c);
 for(let j=0;j<11;j++)board(k,0x262b2c,l-.004,.356,a+.018+j*(p[2][1]-a-.036)/10,.008,.446,.01,0,0,0,'metal');
 for(let j=0;j<9;j++)board(k,0x56595a,x+(j-4)*(p[3][0]-x-.011)/4,.356,b+.003,.007,.446,.006,0,0,0,'metal');
 const stone=[0x666762,0x494945,0x7d7a71,0x56564f];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const h=.065+.018*Math.sin(i+3*j+.4);
  k.part('seatPad',stone[(i*3+j+4)%4],x+i*(r-l)*.288,.615+h/2,z+j*(b-a)*.276,
   (r-l)*.14,h,(b-a)*.123,0,(i+j)*.11);
 }
 const ring=q.guard.map(([u,v])=>[x+(u-x)*.9,z+(v-z)*.9]);
 for(let j=0;j<ring.length;j++){
  const [u,v]=ring[j];
  board(k,oak,u,.385,v,.028,.746,.028);
  for(const h of [.367,.572,.778])bar(k,ring[j],ring[(j+1)%ring.length],h,.04,.021,ash);
 }
 return m.build();
}

function details(k,q){
 // Folded towels, bound birch twigs and a stave bucket with a scoop.
 const level=q.tops[1];
 const folded=q.rows?q.rows[1][0].a[1]+.157:.002;
 for(let i=0;i<3;i++){
  k.part('upholstery',[0x948f82,0x687a72,0xe2d6c3][i],-.682,level+.029+i*.058,folded,.327,.058,.222,0,(i-1)*.025);
  board(k,0xd3c5aa,-.745,level+.028+i*.058,folded+.113,.008,.043,.004);
 }
 k.at(-.682,level,q.rows?q.rows[1].at(-1).b[1]-.156:.394,0,()=>{
  k.part('tumbler',oak,0,.089,0,.118,.178,.118);
  k.part('rivet',0x526e70,0,.158,0,.106,.007,.106);
  for(let i=0;i<14;i++)k.at(0,0,0,pi*2*i/14,()=>board(k,boards[i%5],0,.085,.105,.044,.163,.012,.147));
  for(const y of [.04,.134]){
   for(let i=0;i<14;i++)k.at(0,0,0,pi*2*i/14,()=>board(k,brass,0,y,.115+(y-.085)*.15,.053,.013,.004,0,0,0,'metal'));
  }
  k.part('stock',ash,.032,.288,.016,.025,.27,.019,-.128,0,-.34);
  k.part('rivet',oak,-.016,.177,.039,.047,.034,.045);
 });
 if(q.section){
  // Lay the tied branches across the folded towels.
  k.at(-.68,level+.183,folded,.22,()=>{
   for(let i=0;i<7;i++){
    const a=.087*(i-3),y=.005+.004*Math.cos(i);
    board(k,0x947347,-.016,y,.144*Math.sin(a),.288,.004,.004,0,-a);
    for(let j=0;j<4;j++)k.part('floret',[0x496044,0x768451,0x768c5c][(i+j)%3],
     .036+j*.031,y+.003,.195*Math.sin(a)+.03*j*Math.sin(a),.039,.005,.024,.089*i,-a,.14*i);
   }
   board(k,0xb9975f,-.127,.004,0,.033,.019,.027);
  });
  return;
 }
 for(let i=0;i<7;i++){
  const a=(i-3)*.146;
  board(k,0x85663e,-q.inner+.056,1.335,.258+Math.sin(a)*.151,.005,.327,.005,-a);
  for(let j=0;j<5;j++){
   const y=1.254-j*.02,z=.258+Math.sin(a)*.151+Math.tan(a)*(1.335-y);
   const stem=.023+.017*Math.sin(j+i*2);
   board(k,0x687049,-q.inner+.056+stem/2,y,z,stem,.003,.003);
   k.part('floret',[0x526144,0x7a804d,0x697149][(i+j)%3],-q.inner+.056+stem,
    y,z,.034,.004,.026,.29*i,.72*j,pi/2);
  }
 }
 board(k,brass,-q.inner+.026,1.489,.258,.052,.019,.019,0,0,0,'metal');
 k.part('rivet',0xc2a06b,-q.inner+.056,1.469,.258,.027,.039,.027);
 // A small analogue dial on the opposite wall.
 const x=q.inner-.027;
 k.part('rivet',oak,x,1.407,-.18,.098,.054,.098,0,0,pi/2);
 k.part('rivet',dark,x-.029,1.407,-.18,.082,.004,.082,0,0,pi/2);
 for(let i=-5;i<=5;i++){
  const a=i*.419;
  board(k,ash,x-.032,1.407+.065*Math.cos(a),-.18+.065*Math.sin(a),.002,.013,.003,a);
 }
 board(k,brass,x-.034,1.429,-.166,.002,.069,.004,.57);
}

function leaf(q,{l,r,handle}){
 const k=props('Стеклянная створка'),{head}=q,w=r-l,center=(r+l)/2;
 const foot=.019,top=head-.009,h=top-foot,y=(top+foot)/2;
 const metal=(...args)=>board(k,...args,0,0,0,'metal');
 const lip=q.section?1/256:.01;
 for(const u of [l+lip/2,r-lip/2])metal(iron,u,y,0,lip,h,.02);
 for(const edge of [foot+.012,top-.012])metal(iron,center,edge,0,w-2*lip,.024,.02);
 for(const face of [-1,1]){
  const x=handle;
  for(const t of [.876,1.17])metal(brass,x,t,face*.023,.022,.021,.032);
  if(q.section)k.part('stock',brass,x,1.023,face*.04,.028,.366,.012,0,0,0,'metal');
  else k.part('stock',oak,x,1.023,face*.04,.028,.366,.012);
  for(const t of [.767,1.386])metal(0xe8ddc8,center,t,face*.007,q.section?.126:w-.046,.006,.001);
 }
 const root=finish(k);
 const pane=new T.Mesh(component('stem',w-2*lip,h-.048,.012),q.section?bronzeGlass():new T.MeshStandardMaterial({
  color:0x91a9a4,transparent:true,opacity:.32,depthWrite:false,roughness:.13,envMapIntensity:1.55
 }));
 pane.material.side=T.FrontSide;
 pane.name='Тонированное стекло';pane.position.set(center,y,0);pane.renderOrder=2;
 root.add(pane);root.position.z=q.track;
 root.traverse(o=>{o.userData.skipDensity=true});
 return root;
}

export function setSaunaOpen(group,amount=1){
 const pair=slides.get(group);
 if(!pair)return;
 const open=saunaOpening(amount);
 group.userData.open=open;
 for(const [run,panel] of pair)panel.position.x=run*open;
}

export function saunaModule(s,glass){
 const q=saunaLocal(s),k=props('Обшивка и оснащение парной');
 const built=q.section?builtSauna(q,glass):null;
 const roof=built?.roof??envelope(k,q),benches=built?.root??seating(k,q),heater=appliance(k,q);
 if(!q.section?.paired)details(k,q);
 const root=new T.Group();
 root.name='Парная';
 root.add(finish(k),roof,benches,heater);
 const linen=saunaLinen(s);if(linen)root.add(linen);
 const pair=q.slides.map(spec=>[spec.run,leaf(q,spec)]);
 for(const [,panel] of pair)root.add(panel);
 slides.set(root,pair);
 root.userData.clear=2*q.half;
 root.userData.view=saunaView(s);
 root.userData.lamp=[0,q.ceiling?q.ceiling.under-.179:q.h-.094,q.section?(q.seats[0][1]+q.seats[1][1])*.5+.32:q.rear+.09];
 setSaunaOpen(root,s.open);root.updateMatrixWorld(true);
 return root;
}
