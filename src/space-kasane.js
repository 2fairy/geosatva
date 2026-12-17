import * as T from 'three';
import {plant,isPlant} from './kasane-plants.js';
import {plantFromBatch} from './kasane-batch.js';
import {islandPlanting} from './space-use.js';

// The source demo creates the exact same indexed blades, stems, colour
// gradients and emissive fibre tips. Fit *after* growing the plant: never
// stretch a fern vertically, shear its leaves or clip it to a round pot.
const sequence=(q,offset=0)=>(2427+(q.seed>>>0)+Math.imul(q.index,571)+offset*149)>>>0;
// Both the Sculta exporter and standalone builders stay synchronous.
 // The browser may supply a pre-grown batch to a single assembly call.
let batch;
export function withGardenPlants(plants,build){
 const previous=batch;
 batch=plants;
 try{return build()}finally{batch=previous}
}
function specimen(options){
 const group=new T.Group();
 const info=batch?plantFromBatch(options,group,batch):plant(options,group);
 group.name='KASANE · '+isPlant(options.species).name;
 for(const mesh of group.children){
  mesh.geometry.name='KASANE · '+mesh.name;
  mesh.userData={kasane:options.species,seed:options.seed,skipDensity:true,finish:'LEAF',role:'foliage'};
 }
 const {min,max}=info.box;
 const half=[Math.max(-min.x,max.x),Math.max(-min.z,max.z)];
 const scale=(rx,rz,h)=>Math.min(rx/half[0],rz/half[1],h/max.y);
 return {group,scale,top:max.y};
}
const options=(id,seed,detail,density,reach)=>({
 species:id,seed,detail,density,age:100,season:isPlant(id).season,reach
});

// Roots keep their local positions relative to a shelf or moving carrier.
// The plot also owns the mesh disposal boundary. Frame, pot, growing
// medium, luminaires and independent trailing vines are never retired.
const plots=new WeakMap();
function populate(bed,mode,grow){
 const before=bed.children.length,n=bed.userData.triangles??0;
 grow(mode);
 const plot={mode,grow,roots:bed.children.slice(before),triangles:bed.userData.triangles-n};
 plots.set(bed,plot);
 return plot;
}

export function replantGarden(root,mode,dress,retire=material=>material.dispose()){
 if(mode==='tropical')return false;
 const beds=[];
 root.traverse(o=>{if(plots.has(o))beds.push(o)});
 if(!beds.length)return false;
 for(const bed of beds){
  const plot=plots.get(bed);
  if(plot.mode===mode)continue;
  for(const old of plot.roots){
   bed.remove(old);
   old.traverse(o=>{
    if(!o.isMesh)return;
    if(o.isInstancedMesh)o.dispose();
    o.geometry.dispose();retire(o.material);
   });
  }
  bed.userData.triangles-=plot.triangles;
  const next=populate(bed,mode,plot.grow);
  for(const item of next.roots)item.traverse(dress);
 }
 return true;
}

export function plantIsland(bed,q,mode){
 populate(bed,mode,id=>growIsland(bed,q,id));
}
function growIsland(bed,q,mode){
 const id=islandPlanting(mode,q),level=q.h*.171-.002;
 let crown=level;
 islandSeeds(q,mode,(o,x,z,rx,rz,top)=>{
  const {group,scale,top:height}=specimen(o);
  group.position.set(x,level,z);
  group.scale.setScalar(scale(rx,rz,top-level));
  crown=Math.max(crown,level+group.scale.y*height);
  bed.add(group);
 });
 bed.userData.variant=id;bed.name='KASANE · '+isPlant(id).name;
 bed.userData.crown=crown;
 bed.traverse(o=>{if(o.userData.kasane)bed.userData.triangles+=o.geometry.index.count/3});
}
function islandSeeds(q,mode,add){
 const {w,d,h}=q,level=h*.171-.002;
 const id=islandPlanting(mode,q),seed=sequence(q);
 const herb=id==='sedge'||id==='fern';
 const focal=options(id,seed,74,100,id==='fern'?100:herb?76:65);
 add(focal,0,-.025*d,w*.472,d*.463,h-.018);
 // A staggered low border and, for shade-loving groundcover, a narrow
 // stand of rushes at the back. Roots lie inside the real soil lip.
 for(const s of [-1,1]){
  const side=id==='fibre'?'fibre':(s<0?'sedge':'fern');
  add(options(side,sequence(q,s+2),34,91,73),s*w*.264,.192*d,w*.223,d*.28,level+.43);
  add(options(side==='fibre'?side:'sedge',sequence(q,s+10),27,79,51),
   s*w*.32,-d*.13,w*.168,d*.31,level+.36);
  if(herb&&mode==='kasane'){
   const reed=options('reed',sequence(q,s+4),45,73,53);
   add({...reed,season:1},s*w*.165,-d*.199,.23*w,d*.27,h-.044);
  }else if(id!=='fibre'){
   add(options(herb?id:'fern',sequence(q,s+14),32,82,73),s*w*.239,-d*.20,w*.218,d*.264,level+.48);
  }
 }
 if(id!=='fibre'){
  add(options('fern',sequence(q,22),30,82,68),w*.036,d*.247,w*.217,d*.23,level+.25);
 }
}

// Share the indexed seed between a row of plants. The row stays attached
// to its own cassette during lifting, including luminous tips.
function row(bed,group,placements,outdoor=false){
 const n=placements.length;
 const white=outdoor&&new T.Color(0xffffff);
 for(const source of group.children){
  const mesh=new T.InstancedMesh(source.geometry,source.material,n);
  mesh.userData={...source.userData};
  mesh.name=group.name;
  mesh.castShadow=source.castShadow;mesh.receiveShadow=source.receiveShadow;
  for(const [i,{point,k,yaw}] of placements.entries()){
   const m=new T.Matrix4().makeScale(k,k,k).setPosition(point);
   // A half-turn preserves the asymmetric specimen's fitted bounds.
   const angle=yaw??(i%2?Math.PI:0);
   if(angle)m.multiply(new T.Matrix4().makeRotationY(angle));
   mesh.setMatrixAt(i,m);
   if(white)mesh.setColorAt(i,white);
  }
  bed.add(mesh);
  bed.userData.triangles+=n*source.geometry.index.count/3;
 }
}

// Each outdoor patch has one indexed mesh, with the original plant's
// vertex colours. Bound the full crown in a cylinder before rotating it.
export function outdoorPlants(bed,spots){
 const patches=new Map();
 for(const spot of spots){
  if(!patches.has(spot.type))patches.set(spot.type,[]);
  patches.get(spot.type).push(spot);
 }
 bed.userData.triangles??=0;
 const profiles={
  flower:options('bloom',2427,32,56,68),
  frond:options('fern',3159,42,74,89),
  terrace:options('bloom',4759,27,43,72),
  bank:{...options('berry',3347,12,16,75),season:0},
  rush:{...options('reed',8171,14,23,70),season:1},
  tuft:options('sedge',1355,12,33,86)
 };
 for(const [type,spots] of patches){
  const {group,top}=specimen(profiles[type]);
  let span=0;
  for(const child of group.children){
   const a=child.geometry.attributes.position;
   for(let i=0;i<a.count;i++)span=Math.max(span,Math.hypot(a.getX(i),a.getZ(i)));
  }
  row(bed,group,spots.map(({x,y,z,r,h,yaw})=>({
   point:new T.Vector3(x,y,z),k:Math.min(r/span,h/top),yaw
  })),true);
 }
 return bed;
}

export function plantTray(bed,q,mode){
 if(mode==='tropical')return;
 populate(bed,mode,id=>growTray(bed,q,id));
}
function traySeed(q,mode){
 const mixed=['sedge','fern','sedge','reed'];
 const id=isPlant(mode)?mode:mixed[(q.index+(q.seed>>>0))%mixed.length];
 return options(id,sequence(q,16),26,id==='berry'||id==='bloom'?35:54,53);
}
function growTray(bed,q,mode){
 const x=q.w/2-.133,depth=q.d/2-.069;
 const n=Math.max(1,Math.min(5,Math.round((q.w-.22)/.26)));
 const {group,scale}=specimen(traySeed(q,mode));
 const size=scale(x/n,depth,q.h-.32);
 row(bed,group,Array.from({length:n},(_,i)=>({
  point:new T.Vector3(x*((2*i+1)/n-1),.309,-.055),
  k:size*(1-.09*((i*2+q.index)%3))
 })));
}

export function plantNursery(bed,q,pots,mode){
 if(!pots.length)return;
 populate(bed,mode,id=>growNursery(bed,q,pots,id));
}
const nurserySeed=(q,mode)=>options(islandPlanting(mode,q),sequence(q,38),24,43,53);
function growNursery(bed,q,pots,mode){
 const {group,scale}=specimen(nurserySeed(q,mode));
 row(bed,group,pots.map(({point,r})=>({
  point,k:scale(Math.min(1.34*r,q.w*.081),Math.min(1.38*r,q.d*.186),.23)
 })));
}


export function gardenSeeds(plan){
 const seeds=[];
 for(const room of [plan,plan.annex]){
  const mode=room?.settings?.planting;
  if(!room?.best||mode==='tropical')continue;
  for(const item of room.best.items??[]){
   if(item.purpose!=='garden')continue;
   if(item.kind==='station')islandSeeds(item,mode,o=>seeds.push(o));
   if(item.kind==='wall')seeds.push(nurserySeed(item,mode));
  }
  for(const tray of room.best.gantry?.trays??[])seeds.push(traySeed(tray,mode));
 }
 return seeds;
}
