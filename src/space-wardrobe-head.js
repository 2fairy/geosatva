import * as T from 'three';
import {clip} from './room-envelope.js';
import {cabinetPoint} from './space-modules.js';
import {fittedSolid,stitch} from './space-model.js';
import {cutBox,area} from './space-contours.js';
import {soffit} from './space-zones.js';
import {capsule,ash,reed,ink,paper} from './space-capsule.js';
import {props} from './site-props.js';
import {plywood,scribedBack} from './space-wardrobe-back.js';

// The annex cabinets are aligned with the room axes. Their return behind
// the carcass is fitted separately by spaceAnnex. Never extend into a bay
// which the planner kept open behind a wardrobe.
function straightProfile(plan,pose,d){
 const {yaw,origin:[x,z]}=pose;
 const at=(u,v)=>cabinetPoint(pose,u,v);
 const [u,v]=at(0,-.001);
 const closed=plan.returns?.some(({box:[l,r,a,b],height})=>
  u>l&&u<r&&v>a&&v<b&&Math.abs(height-plan.best.wardrobe.height)<1e-5);
 const rear=closed?-50:0;
 const local=(left,right,lo,hi,front=d,back=rear)=>{
  const [a,b]=at(left,back),[c,e]=at(right,front);
  const g=fittedSolid(plan,[Math.min(a,c),Math.max(a,c),Math.min(b,e),Math.max(b,e)],lo,hi);
  return g.translate(-x,0,-z).rotateY(-yaw);
 };
 return {local,rear};
}

// Clip the actual triangle fan to the footprint first. This gives exact
// clearance for the three tracks and a separate back limit for each box.
function overheadProfile(plan,pose,width,d,h,rear){
 const {yaw,origin:[a,b]}=pose,c=Math.cos(yaw),s=Math.sin(yaw),half=width/2;
 const {glass,entryCells,settings,best}=plan;
 const protect=new Set([settings?.supply,settings?.heat,best.flue?.key].filter(Boolean));
 let window=Infinity,deck=false,guide=Infinity,back=d;
 const roof=[];
 for(const {p,key,virtual} of plan.shell.triangles){
  const local=p.map(([x,y,z])=>[c*(x-a)-s*(z-b),y,s*(x-a)+c*(z-b)]);
  const strip=clip(clip(clip(clip(clip(local,1,h,1),2,rear,1),2,d,-1),0,-half,1),0,half,-1);
  if(strip.length<3)continue;
  roof.push(strip);
  if(virtual||glass?.has(key)||entryCells?.has(key)||protect.has(key))
   for(const q of strip)window=Math.min(window,q[1]);
  if(best.upper&&best.deckBox&&!deck){
   const outline=clip(strip,1,soffit,1).map(([x,,z])=>cabinetPoint(pose,x,z));
   deck=area(cutBox(outline,best.deckBox))>1e-9;
  }
  for(const q of strip)back=Math.min(back,q[2]);
  for(const q of clip(strip,2,d-.084,1))guide=Math.min(guide,q[1]);
 }
 const limit=deck?soffit:plan.bands.profile.peak+.03;
 // A window above the normal wardrobe remains exposed. Terminate below
 // its lowest edge with a sloping hood instead of boarding over the glass.
 const top=Math.max(h,Math.min(limit,window-.026));
 const fall=top<limit?Math.min((d-back)*.48,(top-h)*.68):0;
 const cuts=[];
 if(fall)cuts.push((x,z)=>top-fall*(z-back)/(d-back));
 else if(deck){
  // Only the part beneath the slab may be level. Scribe a bevel from
  // each exposed edge of the slab, in the room axes, to the cabinet.
  const rim=roof.flat().map(([x,,z])=>cabinetPoint(pose,x,z));
  for(const [i,edge] of best.deckBox.entries()){
   const distance=p=>(p[i>>1]-edge)*(i%2?1:-1);
   const run=Math.max(...rim.map(distance));
   if(run<1e-6)continue;
   const slope=Math.min(.65,(top-h-.012)/run);
   cuts.push((x,z)=>top-slope*distance(cabinetPoint(pose,x,z)));
  }
 }
 const available=Math.min(guide,top-fall)-h;
 const height=Math.floor(1000*Math.min(.80,(available-.061)*.74))*.001;
 const depth=(l,r,lo,hi)=>{
  let z0=rear;
  for(const q of roof){
   const strip=clip(clip(clip(clip(q,0,l,1),0,r,-1),1,lo,1),1,hi,-1);
   for(const p of strip)z0=Math.max(z0,p[2]);
  }
  return Math.min(.475,d-.097-z0-.017);
 };
 return {top,fall,cuts,height,depth};
}

// Split at the hood line before lowering the high part. The projected
// roof keeps every intersection with the lining, even on a fan diagonal.
function pitch(g,ceiling){
 const pos=g.attributes.position,points=[];
 for(let i=0;i<pos.count;i+=3){
  const tri=[i,i+1,i+2].map(j=>{
   const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
   return [x,y,z,y-ceiling(x,z)];
  });
  for(const side of [-1,1]){
   if(side>0&&!tri.some(p=>p[3]>0))continue;
   const ring=clip(tri,3,0,side).map(([x,y,z])=>new T.Vector3(x,side>0?ceiling(x,z):y,z));
   for(let j=2;j<ring.length;j++){
    const t=new T.Triangle(ring[0],ring[j-1],ring[j]);
    if(t.getArea()>1e-10)points.push(...t.a,...t.b,...t.c);
   }
  }
 }
 // Projected roof facets may split a crease which is still one edge
 // on the return below it. Match both sides before emitting the blank.
 g.setAttribute('position',new T.Float32BufferAttribute(stitch(points),3));
 g.deleteAttribute('normal');g.computeVertexNormals();
}

// Three offset planes telescope behind a fixed scribed valance. Each
// panel has its own groove, so it never sweeps through the aisle or bins.
function doors(head,bays,h,d,height,modern,compact){
 const pitch=height/3;
 for(let i=0;i<3;i++){
  const kit=props('Фасад антресоли '+(i+1)),{part}=kit;
  // The lowest pull projects 16 mm. Even at full lift it must pass
  // behind the 17 mm valance and its trim, with 2 mm left to spare.
  const y=h+.016+(i+.5)*pitch,z=d-.035-.018*i;
  for(const [j,{x,w}] of bays.entries()){
   const color=modern?(j%2?0xcfa474:ash):0x78523b;
   part('stem',modern?reed:0x68442d,x,y,z,w+.017,pitch-.0005,.007);
   const rows=compact?1:Math.max(2,Math.round(pitch/.036)),step=pitch/rows;
   for(let k=0;k<rows;k++)part('stock',color,x,y+(k+.5-rows/2)*step,z+.006,w+.016,step-.0014,.005);
   if(i===0){
    part('stock',ink,x,y-pitch/2+.022,z+.009,w*.39,.024,.004);
    part('stock',modern?paper:0xb48459,x,y-pitch/2+.032,z+.012,w*.41,.007,.008);
   }
  }
  const panel=kit.build();
  panel.userData.headLift=(3-i)*pitch+.003;
  for(const mesh of panel.children)mesh.userData.skipDensity=true;
  head.add(panel);
 }
}

function baskets(part,bay,i,lo,hi,depth,d){
 const {x,w}=bay,n=Math.max(1,Math.round(w/.38));
 const width=w/n-.023,height=Math.min(.295,hi-lo-.024),front=d-.097;
 const y=lo+height/2,z=front-depth/2;
 for(let j=0;j<n;j++){
  const u=x+w*((j+.5)/n-.5),tint=[0xbca384,0x92745b,0x87938b,0xd7c6a9][(i+j)%4];
  part('upholstery',tint,u,y,z,width,height,depth-.008);
  part('stock',0x68442d,u,lo+height+.006,z,width+.007,.012,depth);
  part('stock',0x664c39,u,y,front-.002,.109,.04,.004);
  part('stem',0xe8dbc3,u,y,front+.001,.093,.027,.002);
  part('stock',ink,u,y+height*.28,front-.001,.074,.013,.005);
 }
}

export function wardrobeHead(root,plan,{width,d,height:h,bays,local}){
 if(!plan.shell?.triangles||!plan.bands?.profile)return;
 const pose={origin:[root.position.x,root.position.z],yaw:root.rotation.y};
 const profile=local?{local,rear:-50}:straightProfile(plan,pose,d);
 const fit=overheadProfile(plan,pose,width,d,h,profile.rear);
 const {height,top,fall}=fit,half=width/2;
 if(top<=h+.001)return;
 const modern=capsule(plan),oak=modern?ash:0xb48459,dark=modern?reed:0x68442d;
 const head=new T.Group();
 head.name='Антресоль шкафа';root.add(head);
 const board=(name,l,r,lo,hi,color,front=d,back)=>{
  const offset=back===undefined&&profile.rear<0&&front<d-.017?plywood:0;
  const g=profile.local(l,r,lo,hi,front-offset,back);
  if(offset)g.translate(0,0,offset);
  if(hi===top)for(const cut of fit.cuts)pitch(g,cut);
  if(!g.attributes.position.count){g.dispose();return}
  const panel=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.72}));
  panel.name=name;panel.userData.finish='WOOD';
  panel.castShadow=panel.receiveShadow=true;head.add(panel);
 };
 const lip=h+.016,split=height>=.525,h1=split?h+height*.48:h+height-.02;
 if(height<.245||bays.some(({x,w})=>fit.depth(x-w/2,x+w/2,h,h1)<.18)){
  board('Добор над шкафом',-half,half,h,top,oak);
  return;
 }
 const lintel=lip+height,body=d-.084;
 for(const x of [-half,half-.02])board('Щека антресоли',x,x+.02,h,top,dark);
 if(!profile.rear)board('Спинка антресоли',.02-half,half-.02,h,top,dark,.014,0);
 const left=.02-half,right=half-.02,rear=profile.rear===0?.014:undefined;
 board('Фриз по скату',left,right,lintel+.024,top,oak,d,d-.017);
 const stop=fall?lintel+height/3+.012:top;
 if(profile.rear<0)scribedBack(head,profile.local,left,right,h,stop,d-.017,oak,'Спинка антресоли');
 if(fall)board('Скат под окном',left,right,stop,top,dark,d-.017,rear);
 const compact=plan.settings?.storageMode==='compact';
 const kit=props('Хранение на антресоли'),{part}=kit;
 const clear=width-.04;
 part('stem',dark,0,h+.008,d-.042,clear,.016,.084);
 part('stock',modern?paper:oak,0,lintel+.012,d-.0085,clear,.024,.017);
 const at=(x,y,z)=>{const [u,v]=cabinetPoint(pose,x,z);return [u,y,v]};
 let litres=0,target;
 for(const [i,bay] of bays.entries()){
  const {x,w}=bay,l=x-w/2,r=x+w/2;
  if(i)board('Перегородка антресоли',l-.022,l,h,stop,oak,body,rear);
  const runner=height+height/3+.008,mid=lip+runner/2;
  for(const sign of [-1,1]){
   // Adjacent doors share one upright, with four fins on either side.
   const end=sign===-1?i===0:i===bays.length-1;
   if(end||sign===-1)part('stem',ink,x+sign*(w/2+(end?.0105:.011)),mid,d-.0505,.003,runner,.067,0,0,0,'metal');
   for(let j=0;j<=3;j++)part('stem',ink,x+sign*(w/2+.002),mid,d-.025-j*.018,
    end?.014:.015,runner,.002,0,0,0,'metal');
  }
  const layers=split?[[h,h1],[h1+.019,lintel-.013]]:[[h,h1]];
  if(split)board('Полка антресоли',l,r,h1,h1+.019,oak,body,rear);
  for(const [j,[lo,hi]] of layers.entries()){
   const depth=fit.depth(l,r,lo,hi);
   if(depth<.14)continue;
   if(!compact||!j&&i===0)baskets(part,bay,i+2*j,lo,hi,depth,d);
   litres+=(w-.012)*(hi-lo)*depth*1000;
   if(!target)target=at(x,lo+Math.min(.147,(hi-lo)*.43),d-.097);
  }
 }
 const contents=kit.build();
 for(const mesh of contents.children)if(mesh.geometry.name==='Sculta · upholstery')mesh.userData.finish='FABRIC';
 head.add(contents);
 doors(head,bays,h,d,height,modern,compact);
 const x=bays[0].x;
 root.userData.overhead={point:at(x,lip+.022,d),eye:at(x*.46,1.89,d+1.35),target,
  fov:58,bays:bays.length,litres:Math.floor(litres),height};
}
