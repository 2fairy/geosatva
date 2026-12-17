import * as T from 'three';
import {component} from './model-details.js';
import {props} from './site-props.js';
import {ash,reed,ink,light,capsule,paper} from './space-capsule.js';
import {sofaStorage} from './space-sofa-storage.js';

const brass=0xb08a5b,pi=Math.PI;
const drives=new WeakMap();
const interpolate=(l,r,t)=>l+(r-l)*t;
const line=(m,x)=>interpolate(m.back[0],m.back[1],(x-m.l)/(m.r-m.l));

// Scribe a Sculta box between successive creases. Every long edge remains
// straight within a facet. The run is one draw call, including tiny tips.
function mill(){
 const blank=component('stem'),p=blank.attributes.position,vertices=[],colors=[];
 function plank(l,r,a,b,c,d,lo,hi,tint){
  if(r-l<.00005||Math.max(b-a,d-c)<.00005)return;
  const color=new T.Color(tint);
  for(let i=0;i<p.count;i++){
   const across=p.getX(i)+.5,depth=.5-p.getZ(i);
   const front=interpolate(a,c,across),rear=interpolate(b,d,across);
   vertices.push(interpolate(l,r,across),interpolate(lo,hi,p.getY(i)+.5),-interpolate(front,rear,depth));
   colors.push(color.r,color.g,color.b);
  }
 }
 function finish(group){
  if(!vertices.length){blank.dispose();return}
  blank.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  blank.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  blank.deleteAttribute('uv');blank.deleteAttribute('normal');blank.computeVertexNormals();
  const skin=new T.Mesh(blank,new T.MeshStandardMaterial({vertexColors:true,roughness:.72}));
  skin.name='Обвязка по граням';skin.userData.finish='WOOD';
  skin.castShadow=skin.receiveShadow=true;group.add(skin);
 }
 return {plank,finish};
}

function frame(mill,kit,bay,{cap,podium},wood){
 const {l,r,profile,opening:q}=bay;
 const {plank}=mill;
 const base=.049,under=cap-.018;
 const edge=podium?()=>.536:u=>line(bay,u)+.007;
 for(let i=1;i<profile.length;i++){
  const [a,A]=profile[i-1],[b,B]=profile[i];
  if(b-a<.00005)continue;
  const limit=x=>interpolate(A,B,(x-a)/(b-a));
  // The floor, back and cheek at each module are actual boards. In
  // particular nothing occupies the open well under an operable lid.
  if(Math.min(A,B)>.571){
   plank(a,b,.544,.558,.544,.558,0,.026,ink);
   if(Math.min(A,B)>.625)plank(a,b,A-.046,A-.028,B-.046,B-.028,0,.026,ink);
  }
  plank(a,b,.536,A,.536,B,.026,base,ink);
  plank(a,b,A-.011,A,B-.011,B,base,under,wood);
  if(!podium){
   plank(a,b,.532,edge(a),.532,edge(b),.252,.27,wood);
   plank(a,b,edge(a),edge(a)+.012,edge(b),edge(b)+.012,.27,under,reed);
  }
  const stops=[a,b,...(q?[q.l,q.r].filter(x=>x>a&&x<b):[])].sort((x,y)=>x-y);
  for(let j=1;j<stops.length;j++){
   const u=stops[j-1],v=stops[j],top=(a,b,c,d)=>plank(u,v,a,b,c,d,under,cap,wood);
   if(q&&u>=q.l-1e-6&&v<=q.r+1e-6){
    top(edge(u),q.front,edge(v),q.front);
    top(q.rear,limit(u),q.rear,limit(v));
   }else top(edge(u),limit(u),edge(v),limit(v));
  }
 }
 const [left,right]=[profile[0][1],profile.at(-1)[1]];
 for(const [x,stop] of [[l+.006,left],[r-.006,right]]){
  const d=stop-.557;
  if(d>.003)kit.part('stem',wood,x,(base+(podium?under:.252))/2,-.536-d/2,.012,
   (podium?under:.252)-base,d);
  const tail=stop-edge(x)-.038;
  if(!podium&&tail>.004)kit.part('stem',wood,x,(.27+under)/2,-edge(x)-.015-tail/2,.012,under-.27,tail);
 }
 const h=(podium?under:.252)-base;
 kit.part('stem',podium?wood:ink,(l+r)/2,base+h/2,-.544,r-l-.024,h,.016);
 if(!podium){
  const a=edge(l),b=edge(r),angle=Math.atan2(b-a,r-l),length=Math.hypot(r-l,b-a);
  kit.part('stem',light,(l+r)/2,under-.014,-(a+b)/2-.016,length-.024,.006,.006,0,angle,0,'glow');
 }
}

function tea(kit,{x,w,d},cap){
 const {part}=kit;
 kit.at(x,cap,-d,0,()=>{
  const u=w>.2?-.078:0;
  part('barrel',reed,u,.004,0,.048,.008,.048);
  part('barrel',paper,u,.047,0,.036,.078,.036);
  part('barrel',0x563e31,u,.086,0,.032,.002,.032);
  for(const sign of [-1,1])part('stock',paper,u+.043,.05+.017*sign,0,.021,.007,.008);
  part('stock',paper,u+.053,.05,0,.007,.036,.008);
  if(w>.2){
   part('stock',paper,.054,.014,0,.129,.022,.092);
   for(const y of [.002,.026])part('stem',0x686f63,.054,y,0,.134,.004,.096);
   part('stock',0x686f63,-.011,.014,0,.005,.024,.096);
   part('stem',brass,.019,.0285,0,.002,.001,.079,0,0,0,'metal');
  }
 });
}

function chest(kit,unit,q,cap,wood){
 const {l,r,front:a,rear:b}=q,w=r-l,d=b-a,x=(l+r)/2,z=-(a+b)/2;
 const h=cap-.018-.049,mid=.049+h/2;
 for(const s of [-1,1]){
  kit.part('stem',wood,x+s*(w/2+.006),mid,z,.012,h,d+.024);
  kit.part('barrel',brass,x+s*(w/2-.046),cap-.005,-b,.004,.061,.004,0,0,pi/2,'metal');
 }
 kit.part('stem',wood,x,mid,-b-.006,w,h,.012);
 // Under a removable seat the lower shelf continues through the front
 // of the box. A rolled blanket can be pulled out after lifting the
 // folded quilt. This undercut is excluded from the quoted volume.
 const pocket=a>.794;
 const bottom=pocket?.245:.049;
 kit.part('stem',wood,x,(cap-.018+bottom)/2,-a+.006,w,cap-.018-bottom,.012);
 if(pocket){
  const len=w-.039;
  kit.part('barrel',0xc6b399,x,.126,-a+.092,.077,len,.077,0,0,pi/2);
  for(const s of [-1,1]){
   kit.part('barrel',0x907359,x+s*len*.31,.126,-a+.092,.078,.018,.078,0,0,pi/2);
   kit.part('barrel',paper,x+s*len*.50,.126,-a+.092,.061,.003,.061,0,0,pi/2);
  }
 }
 // A folded guest quilt and its straps, kept below the clear opening.
 const colors=[0xdac6a9,0x758583,0xefe1c9];
 const quilt=.79*q.h;
 for(let j=0;j<3;j++)kit.part('upholstery',colors[j],x,.049+(j+.5)*quilt/3,z,w-.046,quilt/3,d-.038);
 for(const s of [-1,1])kit.part('stem',paper,x+s*w*.277,.052+quilt,z,.025,.006,d-.049);
 const lid=props('Крышка бельевого короба');
 // Inset finger rail. Including the handle the closed podium datum is
 // 360 mm, so a folded table never snags on proud hardware.
 lid.part('stock',wood,0,-.01,d/2,w-.006,.016,d-.006);
 lid.part('stock',ink,0,-.00145,d-.024,.119,.0012,.023);
 lid.part('stock',brass,0,-.00051,d-.017,.099,.00092,.006,0,0,0,'metal');
 const pivot=lid.build();
 pivot.position.set(x,cap,-b);
 for(const mesh of pivot.children){
  mesh.userData.finish=mesh.material.metalness>.4?'METAL':'WOOD';mesh.userData.skipDensity=true;
 }
 unit.add(pivot);
 return pivot;
}

export function sofaReturn(group,plan,options){
 const study=sofaStorage(plan,options);
 if(!study)return null;
 const root=group.parent??group;
 const steel=props('Основание бельевой ниши'),stock=mill(),wood=capsule(plan)?ash:0xb48459;
 const unit=new T.Group();unit.name='Короб за диваном';
 const drive={lids:[],backs:[],podium:study.podium};
 if(study.ledge)tea(steel,study.ledge,study.cap);
 for(const bay of study.bays){
  frame(stock,steel,bay,study,wood);
  if(bay.opening)drive.lids.push(chest(steel,unit,bay.opening,study.cap,wood));
 }
 stock.finish(unit);
 const fixed=steel.build();
 for(const mesh of fixed.children)mesh.userData.finish=mesh.material.metalness>.4?'METAL':
  mesh.geometry.name==='Sculta · upholstery'?'FABRIC':'WOOD';
 unit.add(fixed);group.add(unit);
 root.userData.chest=study;
 drives.set(root,drive);
 return study;
}

// Bearings lie along the sloping lower edge of the upholstered panel.
// The affine change of basis fixes both ends of this edge. Foam bends
// within the module width, without tipping into the next bay.
export function foldingBack(root,m,mesh){
 const drive=drives.get(root);
 if(!drive)return;
 const slope=(m.back[1]-m.back[0])/m.width,offset=m.back[0]-slope*m.l-.202;
 const max=Math.asin(Math.min(1,Math.max(0,(Math.min(...m.back)-.228)/.404)));
 mesh.matrixAutoUpdate=false;
 drive.backs.push(t=>{
  const cs=Math.cos(t*max),sn=Math.sin(t*max),h=.432;
  mesh.matrix.set(1,0,0,0,-sn*slope,cs,-sn,h*(1-cs)-sn*offset,
   (cs-1)*slope,sn,cs,(cs-1)*offset-sn*h,0,0,0,1);
  mesh.matrixWorldNeedsUpdate=true;
 });
}

export function moveReturn(root,t){
 const drive=drives.get(root);
 if(!drive?.lids.length)return 0;
 const amount=T.MathUtils.clamp(Number.isFinite(t)?t:0,0,1);
 for(const turn of drive.backs)turn(Math.min(1,amount*2.2));
 const reach=drive.podium?amount:Math.max(0,(amount-.46)/.54);
 for(const lid of drive.lids)lid.rotation.x=-1.42*reach;
 return amount;
}
