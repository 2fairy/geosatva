// Pick complete structural faces. Glazed area here is the original face
// area, before rebates, lap, frames and gaskets. It does not measure lux.
import {mean,sub,cross,mag} from './geometry.js';

export function faceArea(p){
 let area=0;
 for(let i=2;i<p.length;i++)area+=mag(cross(sub(p[i-1],p[0]),sub(p[i],p[0])))*.5;
 return area;
}

const shapes={hexa:['hex',6],tria:['triangle',3],zome:['diamond',4]};
export function fullPanel(f,system){
 const shape=shapes[system];
 return !!(f&&shape&&f.kind===shape[0]&&f.p.length===shape[1]&&!f.trimmed&&!f.fragment&&!f.bottom&&!f.skirt);
}

// Point contacts on the diamond grid must not join two window groups.
const corner=p=>p.map(x=>Math.round(x*1e5)).join(',');
export function connectPanels(available,faces){
 const links=new Map();
 for(const v of available){
  const ring=faces.get(v.id).p.map(corner);
  v.neighbors=new Set();
  for(let i=0;i<ring.length;i++){
   const a=ring.at(i-1),b=ring[i],k=a<b?a+'/'+b:b+'/'+a;
   const other=links.get(k);
   if(other){v.neighbors.add(other);other.neighbors.add(v)}
   else links.set(k,v);
  }
 }
}

// Grow a contiguous patch from its closest usable panel. Work in square
// metres so a denser grid does not turn a broad bay into a small porthole.
function extend(group,options,limit){
 const {items,rank}=group,{canTake,take}=options;
 let area=items.reduce((s,v)=>s+v.area,0);
 while(area<limit){
  let next,best=Infinity;
  for(const [v,cost] of rank){
   if(!canTake(v))continue;
   const contacts=items.reduce((n,q)=>n+Number(v.neighbors.has(q)),0);
   if(items.length&&!contacts)continue;
   const value=cost-.42*Math.max(0,contacts-1);
   if(value<best){best=value;next=v}
  }
  if(!next)break;
  take(next);items.push(next);area+=next.area;
 }
}

function bay(kind,available,angle,y,vertical=1){
 const s=Math.sin(angle),c=Math.cos(angle);
 const rank=new Map();
 for(const v of available){
  const forward=v.x*s+v.z*c,across=v.x*c-v.z*s;
  if(forward<=0)continue;
  const arc=Math.atan2(Math.abs(across),forward)*Math.hypot(v.x,v.z);
  rank.set(v,Math.hypot(arc,(v.y-y)*vertical));
 }
 return {goal:{kind},items:[],rank};
}

export function facadeWindows(options,{purpose,floor,peak,wide,front=0}){
 const {available,groups}=options;
 const hall=purpose==='yoga',reading=purpose==='library',studio=purpose==='music'||purpose==='art';
 const entry=purpose==='facade'||purpose==='home';
 // A taller bay opposite the mats keeps a view at standing height.
 // Shelves and instruments instead receive a higher lateral opening.
 const y=hall?peak*.58:reading?peak*.48:studio?peak*.54:peak*.5;
 const main=bay(purpose,available,front+(entry?0:Math.PI),entry?Math.max(y,2.7):y,hall?.68:1.04);
 const wings=[-1,1].map(side=>bay(purpose,available,front+side*(entry?1.26:1.61),y,hall?.75:1));
 const target=Math.max(7,floor*(hall||reading?.31:studio?.29:.25));
 // Complete the same first course for both settings. Expanding a view
 // never moves the windows selected in the smaller setting.
 for(const scale of wide?[1,1.58]:[1]){
  extend(main,options,target*.44*scale);
  for(const group of wings)extend(group,options,target*.28*scale);
 }
 for(const g of [main,...wings])if(g.items.length)groups.push(g);
}

// A joined shell, or an entrance unsuitable for the requested furniture,
// can have a facade even when there is no solved room. Each part uses its
// own centre. Cut panels and the real door are still reserved.
export function shellWindows(model,settings,entry,skip){
 const faces=new Map(model.faces.map(f=>[f.faceKey,f])),cells=new Set(),groups=[];
 let area=0;
 for(const part of model.parts){
  const available=[];
  for(const f of faces.values()){
   if(f.id!==part.id||!fullPanel(f,model.system)||skip.has(f.faceKey))continue;
   const [x,y,z]=mean(f.p),h=y-part.y;
   if(h<.96||h>part.h*.9)continue;
   available.push({id:f.faceKey,x:x-part.x,y:h,z:z-part.z,area:faceArea(f.p)});
  }
  connectPanels(available,faces);
  facadeWindows({available,groups,canTake:v=>!cells.has(v.id),take:v=>{cells.add(v.id);area+=v.area}},
   {purpose:'facade',floor:Math.PI*part.w*part.l/4,peak:part.h,wide:settings.windows==='wide',front:entry.yaw??0});
 }
 return {auto:true,manual:false,cells,area,groups:groups.map(g=>({kind:g.goal.kind,keys:g.items.map(v=>v.id)}))};
}

// The shared threshold is in the valley between the two shells. Its door
// can be rotated relative to both, so use the chord joining their centres
// to align the two front bays, in each room's own coordinates.
function bayFrame(options,other,yaw){
 const {room,available}=options;
 const [x,z]=room.shell.world(0,0),[a,b]=other.shell.world(0,0);
 const ux=a-x,uz=b-z,sign=ux*Math.cos(yaw)-uz*Math.sin(yaw)<0?-1:1;
 const [s,c]=room.shell.local(x-uz*sign,z+ux*sign);
 const angle=Math.atan2(s,c),sin=Math.sin(angle),cos=Math.cos(angle);
 const span=Math.sqrt(room.shell.area/Math.PI);
 const depth=v=>v.x*sin+v.z*cos,across=v=>v.x*cos-v.z*sin;
 const core=v=>Math.abs(across(v))<.37*span;
 // Allow one adjacent shoulder panel if the loft blocks an inner pane.
 // Never reach round the corner to a private side window.
 const front=available.filter(v=>depth(v)>.47*span&&Math.abs(across(v))<.5*span);
 const entrance=items=>bay('entrance',items,angle,room.bands.profile.peak*.59);
 return {options,depth,across,core,front,entrance,reserved:v=>depth(v)>.53*span};
}

// Solve both sides after checking each room's actual equipment, stair,
// landing and glazing bands. Sideways coordinates point in the same world
// direction in both rooms, so a reflection negates only that coordinate.
export function duoBays(first,second,yaw,wide){
 const a=bayFrame(first,second.room,yaw),b=bayFrame(second,first.room,yaw);
 const limit=o=>o.room.shell.area*(wide?.205:.135);
 const pairs=new Map();
 for(const v of a.front){
  const w=b.front.find(q=>Math.hypot(a.across(v)+b.across(q),a.depth(v)-b.depth(q),v.y-q.y)<1e-5);
  if(w)pairs.set(v,w);
 }
 if(pairs.size){
  const group=a.entrance(pairs.keys()),opposite={goal:group.goal,items:[]};
  // Keep the original centre band whenever it can supply the area.
  for(const [v,cost] of group.rank)if(!a.core(v))group.rank.set(v,cost+first.room.bands.profile.peak);
  extend(group,{
   canTake(v){
    const w=pairs.get(v);
    return first.canTake(v)&&second.canTake(w)&&
     (!group.items.length||group.items.some(p=>v.neighbors.has(p)&&w.neighbors.has(pairs.get(p))));
   },
   take(v){
    const w=pairs.get(v);
    first.take(v);second.take(w);opposite.items.push(w);
   }
  },Math.min(limit(first),limit(second)));
  if(group.items.length){
   first.groups.push(group);second.groups.push(opposite);
  }
 }else{
  // Unequal shells can have entirely different subdivisions.
  for(const {options,entrance,front,core} of [a,b]){
   const group=entrance(front.filter(core));
   extend(group,options,limit(options));
   if(group.items.length)options.groups.push(group);
  }
 }
 for(const frame of [a,b])frame.options.reserve(frame.reserved);
}
