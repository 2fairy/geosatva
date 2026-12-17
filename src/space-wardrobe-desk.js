import {Matrix4,Vector3} from './three-runtime.js';
import {props} from './site-props.js';
import {ink,paper,ash,reed,enamel} from './space-capsule.js';

const hardware=new WeakMap();
const brass=0xb18a5c;
const angle=Math.PI/2;
const ledge=.198;
export function deskSlot(x,w,depth){
 // Hinge at the top inside edge. During the swing the lower corner
 // projects a fraction further than the board at its horizontal stop.
 const z=depth-.097,h=.018,travel=.24,reach=Math.hypot(travel,h+.001); // includes the pull
 return {fold:true,x,w,y:.757,z,d:travel+ledge,h,travel,
  clear:[x-w/2-.01,x+w/2+.01,depth,z+reach]};
}

// Two equal lengths of cotton webbing. The free fold hangs below the
// chord when closed. The strap is straight only at the horizontal stop.
export function foldDesk(leaf,t){
 const {slot,belts}=hardware.get(leaf);
 const {x,y,z,travel,w,h}=slot;
 const a=leaf.rotation.x=t*angle;
 const reach=travel-.022,Y=.978,Z=z-.031;
 const u=y+reach*Math.cos(a)-h/2*Math.sin(a),v=z+reach*Math.sin(a)+h/2*Math.cos(a);
 const length=Math.hypot(Y-y+h/2,z+reach-Z),span=Math.hypot(u-Y,v-Z);
 const drop=Math.sqrt(Math.max(0,length**2-span**2))*.5/span;
 const joint=[(Y+u)/2-(v-Z)*drop,(Z+v)/2+(u-Y)*drop];
 const matrix=new Matrix4(),scale=new Vector3(.003,length/2,.016);
 let n=0;
 for(const s of [-1,1])for(const [[p,q],[r,f]] of [[[Y,Z],joint],[joint,[u,v]]]){
  matrix.makeRotationX(Math.atan2(f-q,r-p)).scale(scale);
  matrix.setPosition(x+s*(w/2+.006),(p+r)/2,(q+f)/2);
  belts.setMatrixAt(n++,matrix);
 }
 belts.instanceMatrix.needsUpdate=true;
 belts.boundingBox=belts.boundingSphere=null;
}

export function writingShelf(root,kit,slot){
 const {x,y,z,w,h,travel}=slot;
 const panel=props('Откидная полка'),straps=props('Хлопковые стропы');
 const piece=kit.part,middle=z-ledge/2;
 piece('stem',reed,x,.74,middle,w,.01,ledge);
 piece('stem',ash,x,.751,middle,w,.012,ledge);
 // A small bound notebook, page block and ribbon stay on the fixed shelf.
 const bw=Math.min(.194,w-.048);
 piece('stock',enamel,x,y+.002,middle-.011,bw,.004,.137);
 piece('stem',paper,x,y+.010,middle-.011,bw-.007,.012,.129);
 piece('stock',enamel,x,y+.018,middle-.011,bw,.004,.137);
 piece('stem',0xa15840,x+bw*.32,y+.021,middle-.003,.009,.002,.148);
 panel.part('stem',ash,0,travel/2,h/2,w,travel,h);
 panel.part('stem',ink,0,travel-.035,h+.0005,Math.min(.11,w*.36),.012,.001);
 for(const s of [-1,1]){
  const u=x+s*(w/2+.027);
  piece('stem',reed,u,.868,z-.048,.04,.266,.078);
  for(const [Y,Z] of [[y,z],[.978,z-.031]]){
   piece('rivet',brass,x+s*(w/2+.005),Y,Z,.008,.01,.008,0,0,angle,'metal');
  }
  panel.part('rivet',brass,s*(w/2+.004),travel-.022,h/2,.007,.008,.007,0,0,angle,'metal');
  for(let i=0;i<2;i++)straps.part('stem',0xbba486,0,0,0,1,1,1);
 }
 const leaf=panel.build(),fabric=straps.build(),belts=fabric.children[0];
 leaf.position.set(x,y,z);leaf.userData.fold=true;
 belts.userData.finish='FABRIC';belts.userData.skipDensity=true;
 for(const mesh of leaf.children)mesh.userData.skipDensity=true;
 root.userData.tray=slot;
 hardware.set(leaf,{slot,belts});root.add(leaf,fabric);
}
