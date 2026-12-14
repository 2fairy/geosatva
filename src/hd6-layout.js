import {envelope} from './room-envelope.js';

export function acceptsInterior(config,model){
 return config.design==='hd6'&&model?.hd6===true&&model.parts.length===1&&
  !model.firstFloor&&Math.abs(model.skirtHeight-.403)<.001&&!config.cutHeight&&!model.parts[0].quarterPosts;
}

// Layout allowances for the visual study, in metres. Not code minima.
export const bedTop=2.57;
export const loftBox=z=>[-1.13,1.13,z-2.22,z];
export const sleepBox=z=>[-.86,.86,z-2.1,z-.06];

export function roomPlan(model,yaw=0){
 if(model.hd6)return builtInPlan(model,yaw);
 const shell=envelope(model,yaw);
 const {ceiling,world,local}=shell;
 const fits=(rect,h)=>ceiling(rect)>=h+.05;
 // Place the sleeping area first. Leave a clear approach to the ladder
 // near the crown. The shower below and the ladder always move together.
 function outer(start,end,ok){
  for(let n=Math.floor(end*100);n>=Math.ceil(start*100);n-=2)if(ok(n/100))return n/100;
  throw new RangeError('Для этого профиля нет места под интерьер HD6');
 }
 const rear=-outer(1.48,2.38,d=>{
  const z=1.68-d;
  return fits(loftBox(z),2.65)&&ceiling(sleepBox(z))>=bedTop+1.02&&
   ceiling([-1.07,-.38,z-.26,z+.18])>=4.07&&fits([1.28,2.14,-d-.29,-d+.34],1.33);
 });
 const ladder=rear+1.68;
 const left=-outer(2.14,4.35,d=>fits([-d-.32,-d+.32,-1.16,1.16],2.20));
 const right=outer(2.12,4.35,d=>fits([d-.51,d+.46,-1.02,1.15],1.82));
 const modules=[],obstacles=[];
 function add(kind,rect,solid=true){
  modules.push({kind,rect});
  if(solid)obstacles.push(rect);
 }
 add('kitchen',[left-.32,left+.32,-1.16,1.16]);
 add('sofa',[right-.54,right+.46,-.73,1.09]);
 add('coffee',[right-1.28,right-.68,-.11,.47]);
 add('lamp',[right+.04,right+.322,-1.01,-.73]);
 add('bath',[-1.12,1.12,rear-.52,rear+.62],false);
 add('ladder',[-1.03,-.43,ladder-.05,ladder+.22]);
 add('fire',[1.28,2.14,rear-.29,rear+.34]);
 obstacles.push(
  [-1.12,1.12,rear-.52,rear-.48],
  [-1.12,-1.08,rear-.52,rear+.62],[1.08,1.12,rear-.52,rear+.62],
  [-1.04,-.18,rear-.48,rear+.085],[.075,.105,rear-.48,rear+.27],
  ...[-1,1].map(s=>[1.06*s-.05,1.06*s+.05,ladder-.125,ladder-.015])
 );
 // Reserve the central approach. Choose the largest usable bay that
 // actually fits the slope; furniture dimensions are never scaled.
 const bays=[];
 function bay(kind,x,z,w,d,h,access){
  const rect=[x-w/2,x+w/2,z-d/2,z+d/2];
  if(!fits(rect,h)||!fits(access,1.90))return false;
  const [l,r,a,b]=rect;
  if(modules.some(({rect:[u,v,m,n]})=>l<v+.06&&r>u-.06&&a<n+.06&&b>m-.06))return false;
  bays.push({kind,x,z,w,d,h});add(kind,rect);return true;
 }
 const wardrobe=[-1.93,-1.18,rear+.31,rear+.98];
 bay('wardrobe',-1.57,rear,.74,.54,2.03,wardrobe);
 const diningAccess=[-.86,-.1,1.36,2.31];
 for(const width of [2.12,1.68,1.26]){
  if(bay('dining',-.9-width/2,1.88,width,1.06,1.12,diningAccess))break;
 }
 const entryAccess=[.08,.82,1.52,2.48];
 if(!bay('study',1.98,2.08,1.95,1.36,1.38,entryAccess))
  bay('bench',1.47,1.97,1.05,.48,.66,entryAccess);
 function clear(x,z){
  const [u,v]=local(x,z);
  return !obstacles.some(([a,b,d,e])=>Math.hypot(Math.max(0,a-u,u-b),Math.max(0,d-v,v-e))<.2);
 }
 return {left,right,rear,ladder,yaw,local,world,clear,shell,obstacles,bays,modules};
}

// Reference 01 / 05. The sofa back, storage, stair and bathroom share
// one joinery datum. Only the returns against the dome are scribed.
function builtInPlan(model,yaw=0){
 const shell=envelope(model,yaw),{local,world}=shell;
 const ladder=-.36,ladderX=1.15,sofaX=-.15,back=-.53;
 const bathX=.83,rear=-1.66,side=1.45;
 const right=2.52;
 const modules=[],obstacles=[];
 function add(kind,rect,solid=true){
  modules.push({kind,rect});
  if(solid)obstacles.push(rect);
 }
 add('wardrobe',[-3.33,-1.1,-2.8,ladder]);
 add('sofa',[-1.06,.76,back,.46]);
 add('ladder',[.81,side,ladder,-.045]);
 add('bath',[bathX-.52,side,rear-1.12,rear+1.12],false);
 obstacles.push([-3.5,bathX-.48,-3.5,back],[-3.5,side,-3.5,rear-1.12],
  [bathX-.52,side,rear-1.12,rear-1.08],[bathX-.52,side,rear+1.08,back],
  [bathX-.48,bathX+.085,rear+.18,rear+1.04],
  [bathX-.48,bathX+.27,rear-.105,rear-.075],
  [.81,side,back,ladder],[-1.1,.81,-.56,back]);
 add('fire',[-2.63,-1.77,ladder,ladder+.68]);
 add('lamp',[-1.76,-1.48,.67,.95]);
 add('kitchen',[right-.32,right+.32,-1.16,1.16]);
 const bays=[{kind:'dining',x:-1.55,z:1.75,w:1.26,d:1.06,h:1.12}];
 add('dining',[-2.18,-.92,1.22,2.28]);
 function clear(x,z){
  const [u,v]=local(x,z);
  return !obstacles.some(([a,b,d,e])=>Math.hypot(Math.max(0,a-u,u-b),Math.max(0,d-v,v-e))<.2);
 }
 return {shell,local,world,yaw,clear,modules,obstacles,bays,right,ladder,ladderX,sofaX,back,bathX,rear,side};
}
