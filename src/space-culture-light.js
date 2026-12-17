import {props} from './site-props.js';
import {hex} from './space-ply.js';
import {inside,rect} from './space-footprint.js';

// An open six-sided pendant for reading, felt clouds for recording.
// A suspension point is a node of an opaque shell facet. Never place
// an arbitrary fastener in a pane, or let a cable end in open space.
const pi=Math.PI;
function ceilingKit(room,recording){
 const z=recording?-.52:-.91,r=recording?1.32:1.75;
 const overhead=room.shell.ceiling?.([-r-.14,r+.14,z-r-.12,z+r+.12]);
 const height=Math.min(recording?2.84:3.03,overhead-.45);
 if(!Number.isFinite(height)||height<2.6)return;
 const candidates=[];
 for(const face of room.shell.triangles){
  if(face.virtual||face.fragment||room.glass?.has(face.key))continue;
  for(const p of face.p)if(p[1]>height+.38)candidates.push(p);
 }
 const points=Array.from({length:6},(_,j)=>[r*Math.cos(j*pi/3),height,z+r*Math.sin(j*pi/3)]);
 const supports=[];
 for(const [x,y,v] of points){
  let anchor,distance=1.44;
  for(const p of candidates){
   const d=(p[0]-x)**2+(p[2]-v)**2;
   if(d<distance&&!supports.some(a=>Math.hypot(a[0]-p[0],a[2]-p[2])<.02)){
    anchor=p;distance=d;
   }
  }
  if(!anchor)return;
  supports.push(anchor);
 }
 const rail=props(recording?'Акустические панели и свет':'Свет над атласами');
 const bronze=recording?0x2a3535:0x98683d;
 for(const [j,[x,y,v]] of points.entries()){
  const [a,b,c]=supports[j],next=points[(j+1)%6],u=next[0]-x,w=next[2]-v;
  const dx=a-x,dy=b-y,dz=c-v;
  rail.part('floret',0x47473e,(x+a)/2,(y+b)/2,(v+c)/2,.005,Math.hypot(dx,dy,dz),.005,
   Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz),0,'metal');
  rail.part('rivet',bronze,a,b-.015,c,.027,.035,.027,0,0,0,'metal');
  const angle=-Math.atan2(w,u);
  rail.part('stem',bronze,x+u/2,y,v+w/2,r+.026,.066,.059,0,angle,0,'metal');
  rail.part('stem',0xffe2b9,x+u/2,y-.036,v+w/2,r-.052,.009,.036,0,angle,0,'glow');
 }
 // The lightweight absorbers are held by three crossbars, above the
 // light slots. This is a geometric concept, not an acoustic simulation.
 if(recording){
  for(let i=0;i<3;i++)rail.part('stem',bronze,0,height+.083,z,r*2,.035,.04,0,i*pi/3,0,'metal');
  for(let i=-1;i<6;i++){
   const a=(i+.5)*pi/3,span=i<0?0:.807;
   hex(rail,i<0?0x64544b:i%2?0x393e3d:0x3c5454,Math.cos(a)*span,height+.022,
    z+Math.sin(a)*span,.86,.088,.745);
  }
 }
 const group=rail.build();
 for(const mesh of group.children)if(mesh.material.emissiveIntensity<=1)
  mesh.userData.finish=mesh.material.metalness>.3?'METAL':'FABRIC';
 group.userData.suspension={height,points,supports};
 return group;
}

// A flat woven inlay delineates a shared area without adding a step or
// occupying floor in the circulation solver. Scale it to the real plan.
export function cultureLight(root,room){
 const key=room.best.items.find(i=>i.role==='console'||i.role==='atlas');
 if(!key)return;
 const recording=key.role==='console';
 const pendant=ceilingKit(room,recording);
 if(pendant)root.add(pendant);
 const z=recording?.02:-.32;
 const colors=recording?[0x392937,0xb78050,0x293d49,0x9e5439,0x2e4141]:
  [0x653f33,0xd7ae76,0x7d4636,0xc3a77a,0x904933];
 const rug=props('Тканая вставка');
 const w=recording?2.32:4.83,depth=recording?1.85:3.85;
 if(!inside(room.shell.floor,rect(0,z,w,depth)))return;
 for(const [i,inset] of [0,.064,.092,.23,.26].entries())
  hex(rug,colors[i],0,.0007+i*.0012,z,w-inset,.00135,depth-inset);
 const group=rug.build();
 for(const mesh of group.children){mesh.userData.finish='FABRIC';mesh.castShadow=false}
 root.add(group);
}
