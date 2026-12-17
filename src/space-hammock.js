import {props} from './site-props.js';
import {area,cutBox,spanAt} from './space-contours.js';
import {deckTop,soffit,mid} from './space-zones.js';
import {cords} from './space-hammock-plan.js';

export const plywood=.024;
const twine={web:0xe4c898,border:0x9b6946,twist:0xe2af72,tie:0xa55631};

// Each line is a turned length of six-sided Sculta stock. Its local Y
// axis runs between the two calculated knots, including the vertical sag.
export function hammockModel(hammock){
 const {part,build}=props('Гамак');
 for(const net of hammock.nets)cords(net,([x,y,z],[u,v,w],radius,kind)=>{
  const dx=u-x,dy=v-y,dz=w-z,length=Math.hypot(dx,dy,dz);
  const rx=Math.atan2(Math.hypot(dx,dz),dy),ry=Math.atan2(dx,dz);
  part('floret',twine[kind],(x+u)/2,(y+v)/2,(z+w)/2,radius,length,radius,rx,ry);
 });
 return build();
}

// Framing rises from the header and wet-room cap to the underside of
// the thin plywood. Break all members at the actual flue and access lid.
export function deckFrame(c,panels){
 const {part,build}=props('Обвязка фанерного яруса');
 const h=deckTop-plywood-soffit,y=soffit+h/2;
 function timber([l,r,a,b],color=0xc79558){
  for(const [u,v,i,j] of panels){
   const L=Math.max(l,u),R=Math.min(r,v),A=Math.max(a,i),B=Math.min(b,j);
   const w=R-L,d=B-A;
   if(w<.001||d<.001||area(cutBox(c.deckShape,[L,R,A,B]))<w*d-1e-7)continue;
   part('stem',color,(L+R)/2,y,(A+B)/2,w,h,d);
  }
 }
 const {extension,beams}=c.loft,[beam]=beams;
 const [l,r,front]=beam.box;
 timber(beam.box,0xb68349);
 const back=c.z-.014,stop=c.z+.021;
 const band=cutBox(c.deckShape,[l,r,back,front]);
 let left=l,right=r;
 for(const z of [back,front,...band.map(p=>p[1])]){
  const span=spanAt(band,1,z);if(!span)continue;
  left=Math.max(left,span[0]);right=Math.min(right,span[1]);
 }
 left+=.002;right-=.002;
 timber([left,right,back,stop]);
 // Continuous side cheeks to the front and back cross rails, and a
 // closed timber reveal along all four cut edges of the web.
 const runs=[];
 for(const {box:[u,v,a,b]} of c.hammock?.nets??[]){
  if(extension)continue;
  for(const edge of [u-.022,v+.022]){
   runs.push(edge);timber([edge-.022,edge+.022,stop,front],0xac7441);
  }
  timber([u,v,a-.044,a],0xcd9755);
  timber([u,v,b,b+.044],0xcd9755);
 }
 if(extension){
  const {members,braces:[{from:[x,,z],to:[u,,v]}]}=extension;
  timber(beams[1].box,0xb68349);
  for(const [i,box] of members.entries())timber(box,i<4?0xac7441:0xc79558);
  // Splay the last joist with the bracket, following the taper of the dome.
  part('stem',0xb68349,(x+u)/2,y,(z+v)/2,.044,h,Math.hypot(u-x,v-z),0,Math.atan2(u-x,v-z));
  // Continue each bridle into the surrounding rim. The heads are on
  // the solid deck and their stems reach through the plywood to timber.
  for(const net of c.hammock.nets)for(const [a,,b] of net.anchors){
   part('rivet',0x584336,a,deckTop-.03,b,.0045,.061,.0045,0,0,0,'metal');
   part('rivet',0xb58252,a,deckTop+.0015,b,.0105,.003,.0105,0,0,0,'metal');
  }
 }
 const [x0,x1,z0]=c.bed;
 const joists=[mid(c.landing)[0],x0+.025,(x0+x1)/2,x1-.025];
 for(const x of joists){
  if(x-.019<left||x+.019>right||runs.some(t=>Math.abs(t-x)<.044))continue;
  timber([x-.019,x+.019,stop,front]);
  timber([x-.019,x+.019,z0,back]);
 }
 // The screen cassette and the projector used to touch a solid slab.
 // Add local backing exactly over their fixing plates on the light deck.
 if(c.cinema){
  const {center:[x,,z],width,projector}=c.cinema;
  const half=width/2+.058;
  timber([x-half,x+half,z-.017,z+.037]);
  part('stem',0x89613c,x,soffit-.002,z+.01,2*half,.004,.054);
  if(projector){
   const [u,,v]=projector;
   timber([u-.095,u+.095,v-.058,v+.058]);
  }
 }
 // The two broad faces of the plywood are uninterrupted. These light
 // and dark plies read on the exposed edge, including from below.
 const b=c.deckBox[3],edge=spanAt(c.deckShape,1,b);
 if(!edge)return build();
 const [u,v]=beams.at(-1).box;
 const L=Math.max(u,edge[0]+.003),R=Math.min(v,edge[1]-.003);
 if(R<=L)return build();
 for(const [offset,color] of [[.006,0xd4ad77],[.013,0x96673f],[.020,0xe6bf85]])
  part('stem',color,(L+R)/2,deckTop-offset,b+.0005,R-L,.004,.001);
 return build();
}
