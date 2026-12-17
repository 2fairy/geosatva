// The open central washroom and both side cabins share the same floor.
// The kitchen, staircase, landing and route into the second dome keep
// their original footprints. All published coordinates are in plan axes.
import {area,cutBox,spanAt} from './space-contours.js';
import {mirror,mid,overlaps,soffit} from './space-zones.js';
import {reserved} from './space-recess-plan.js';
import {filterHatch} from './space-utility-plan.js';

const fits=(shape,[l,r,a,b])=>area(cutBox(shape,[l,r,a,b]))>=(r-l)*(b-a)-1e-6;
const square=([x,z],r)=>[x-r,x+r,z-r,z+r];
const mm=x=>Math.floor(1000*x)/1000;

// Width across the *whole* height band and every crease, not a circle
// fitted to the floor or the half-width at a single convenient point.
function reach(ring,side,a,b){
 const stations=[a,b,...ring.filter(([,z])=>a<z&&z<b).map(([,z])=>z)];
 return Math.min(...stations.map(z=>{
  const span=spanAt(ring,1,z);
  return span?side*span[side>0?1:0]:0;
 }));
}

function wing(plan,c,key,inner,rear){
 const wc=key==='wc',side=wc?-c.sign:c.sign;
 const bay=c.bays.find(q=>q.name===(wc?'utility':'laundry'));
 if(!bay)return;
 const rect=(...args)=>mirror(side,args);
 const front=Math.min(c.z,bay.box[3]),b=front-.065;
 let limit=Infinity;
 if(wc){
  if(c.tech)limit=mirror(side,c.tech)[0]-.10;
  if(c.flue?.kind==='gas'){
   const [,,elbow,shaft]=c.flue.points;
   limit=Math.min(limit,side*elbow[0]-.214,side*shaft[0]-.214);
  }
 }
 let best;
 for(let cm=wc?94:82;cm<=(wc?110:106);cm++){
  const depth=cm/100,a=b-depth;
  const end=mm(Math.min(limit,reach(plan.bands.wet,side,a-(wc?.01:.048),b)-.015));
  const width=end-inner;
  if(width<(wc?1.14:.82))continue;
  const score=wc?width+Math.min(1,depth)*.45:Math.min(width,depth)*2+width*depth;
  if(!best||best.score<score)best={score,end,a};
 }
 if(!best)return;
 const {end,a}=best,room=rect(inner,end,a,b);
 if(!fits(plan.bands.wet,room)||reserved(plan,room,0,soffit))return;
 // Two opaque leaves on separate tracks telescope into the rear jamb.
 const last=b-.023,width=mm(Math.min(.85,last-a-.012,(last-rear-.023)/1.5));
 if(width<.66)return;
 const first=last-width,pocket=first-width/2-.014;
 const crossing=Math.max((first+last)/2,a+.46);
 const door={key,side,box:rect(inner-.065,inner,first,last),clearWidth:width,
  approach:rect(inner-.59,inner+.52,crossing-.24,crossing+.24),pocket,top:2.025};
 const divider=rect(inner-.065,inner,rear,c.z-.065);
 const floor=rect(inner,wc?end:50,-50,front);
 if(reserved(plan,bay.box,0,soffit))return;
 const shape=cutBox(plan.bands.wet,floor);
 const walls=[rect(inner-.065,inner,-50,first),rect(inner-.065,inner,last,c.z),
  rect(inner,50,b,front),rect(inner,50,-50,a),rect(end,50,a,b)];
 return {key,side,inner,end,a,b,front,room,door,divider,floor,shape,walls,box:bay.box};
}

// Retain the washing machine behind the WC where its body and hoses
// actually fit. Its door faces the same standing space as the linen shelves.
function washer(plan,q){
 for(const [w,d] of [[.606,.617],[.548,.478]]){
  const face=q.a-.015,l=q.inner+.018;
  const box=mirror(q.side,[l,l+w,face-d-.06,face]);
  if(fits(plan.bands.counter,box)&&!reserved(plan,box,0,.92))return {box,w,d};
 }
}

export function familyBath(plan,c){
 if(!plan.familyDuo||!c.studio||c.tub||c.tank||!c.stair)return;
 const s=c.sign,[,R,A,B]=mirror(s,c.bath),a=A+.065,b=B-.065;
 // The WC divider can move behind the kitchen without narrowing the
 // central entrance. The opposite one lines up with its outer jamb.
 const shaft=c.flue?.kind==='gas'?-s*c.flue.points[3][0]:Infinity;
 const L=-Math.max(.545,Math.min(.765,mm(shaft-.214-1.18)));
 const edge=R-.025,l=L+.065,r=edge-.065;
 const toilet=wing(plan,c,'wc',-L,a),spray=wing(plan,c,'shower',edge,a);
 if(!toilet||!spray)return;
 const hall=mirror(s,[L,edge,A,B]),wings=[toilet,spray],doors=wings.map(q=>q.door);
 const split=Math.max(l+.82,Math.min(c.jamb-.054,r-.92));
 const x=s*(l+split)/2,basin=[x-.185,x+.185,a,a+.451];
 const basinCenter=[x,a+.266],basinClear=square([x,a+.79],.29);
 const wcZ=toilet.b-.366;
 const wcCenter=[-s*(toilet.end-.317),wcZ];
 const wcFixture=mirror(-s,[toilet.end-.567,toilet.end,wcZ-.174,wcZ+.174]);
 const wcClear=mirror(-s,[toilet.inner+.008,toilet.end-.575,wcZ-.30,wcZ+.30]);
 const rail=(spray.inner+spray.end)/2;
 const showerDrain=[s*rail,spray.a+.091],showerHead=[s*rail,spray.a+.505];
 const showerClear=square(showerHead,.29);
 const clear=[basinClear,wcClear,showerClear,...doors.map(q=>q.approach)];
 const blocks=[...wings.flatMap(q=>q.walls),basin,wcFixture,
  mirror(-s,[toilet.end-.168,toilet.end,wcZ-.54,wcZ+.275]),
  mirror(s,[rail-.18,rail+.18,spray.a,spray.a+.204]),
  mirror(s,[L,edge,-50,a]),mirror(s,[L,c.jamb,b,B]),mirror(s,[c.jamb+c.door,edge,b,B])];
 if(clear.some(box=>!fits(plan.bands.standing,box)||blocks.some(wall=>overlaps(wall,box))))return;
 const entryX=s*(c.jamb+c.door/2),junction=[entryX,b-.33];
 const routes=doors.map((d,i)=>{
  const z=mid(d.approach)[1],target=i?showerHead:mid(wcClear);
  return [junction,[entryX,z],[target[0],z],target];
 });
 routes.push([junction,[x,junction[1]],mid(basinClear)]);
 for(const path of routes)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  const sweep=[Math.min(x,u)-.24,Math.max(x,u)+.24,Math.min(z,v)-.24,Math.max(z,v)+.24];
  if(!fits(plan.bands.standing,sweep)||blocks.some(box=>overlaps(sweep,box)))return;
 }
 const hallShape=cutBox(plan.bands.wet,[hall[0],hall[1],-50,B]);
 const totalArea=area(hallShape)+wings.reduce((n,q)=>n+area(q.shape),0);
 const bay=c.bays.find(q=>q.name==='utility'),hatch=filterHatch({...plan,best:c},bay);
 const filters=hatch&&!overlaps(hatch.box,mirror(-s,[0,toilet.end+.07,-50,B]))?hatch:null;
 const view={eye:[s*.09,1.42,b-.265],target:[x*.38,1.18,a+.05],fov:102};
 const wcView={eye:[-s*.15,1.35,mid(toilet.door.box)[1]],target:[wcCenter[0],.81,wcZ],fov:77};
 const showerView={eye:[s*(edge-.60),1.42,mid(spray.door.box)[1]+.06],target:[s*rail,1.14,spray.a+.12],fov:81};
 return {hall,hallShape,split,wings,doors,dividers:wings.map(q=>q.divider),totalArea,filters,
  wc:toilet.room,shower:spray.room,basin,wcFixture,wcCenter,basinCenter,showerDrain,showerHead,
  wcClear,showerClear,basinClear,routes,blocks,machine:washer(plan,toilet),
  view,wcView,showerView};
}
