import {rect,inside,strip,intersects,polar} from './space-footprint.js';
import {cabin,byPublicWC,publicWCShade} from './space-public-wc-plan.js';
import {reserved} from './space-recess-plan.js';
import {fitWCWall,publicWCHeight,wcIntersects} from './space-wc-lining.js';

// On a small yoga floor the diagonal gaps between radial mats can use
// the whole entrance bay. Try one aligned class facing a common aisle.
// A participant reaches the foot of every mat without crossing another.
export function matRow(plan,guard,wc,mat){
 const {width,settings:{places},bands}=plan;
 const yaw=Math.atan2(...plan.entry),u=Math.cos(yaw),v=Math.sin(yaw);
 const z=-mat.d/2-width*.54-.023,ring=bands.profile.clear(0,mat.height);
 for(const gap of [.28,.19,.125,.09]){
  const row=[];
  for(let index=0;index<places;index++){
   const x=(index-(places-1)/2)*(mat.w+gap);
   const q=rect(x*u+z*v,z*u-x*v,mat.w,mat.d,yaw);
   const approach=[x*u,-x*v],route=strip([0,0],approach,width);
   if(!inside(ring,rect(q.x,q.z,q.w+.128,q.d+.128,yaw))||!inside(bands.standing,route)||
    guard.some(b=>intersects(b,q,.024))||wcIntersects(wc,q,.024)||wcIntersects(wc,route,.023))break;
   row.push({...mat,...q,index,angle:Math.atan2(q.x,q.z),approach,route});
  }
  if(row.length===places)return row;
 }
}

// First try the two returns of the entry. A drum kit or an easel can
// occupy both, so also try a wall-facing-back layout round the shell.
// The route ends on a square landing, with no hinge swing in the aisle.
export function activityWCSearch(plan){
 const {entry,width,threshold,link,bands}=plan;
 const front=Math.atan2(...entry),u=Math.cos(front),v=Math.sin(front);
 const aisle=strip([0,0],entry,width),portal=strip(entry,threshold,width);
 const bridge=link&&strip([0,0],link.end,link.width);
 const w=1.90,h=publicWCHeight,ring=bands.profile.clear(0,h),positions=[];
 const limit=Math.max(...ring.map(p=>Math.hypot(...p)));
 let reason='headroom';
 function row(yaw,at,d,radial){
  // Use the entire padded footprint at roof height, including inward
  // folds between two corners. Search the real radius of this sector.
  let low=0,high=limit;
  for(let i=0;i<8;i++){
   const m=(low+high)/2;
   if(inside(ring,rect(...at(m),w+.08,d+.08,yaw)))low=m;
   else high=m;
  }
  for(const distance of [low,low-.18,low-.36]){
   if(distance<1.46)break;
   const q=rect(...at(distance),w,d,yaw);
   if(distance!==low&&!inside(ring,rect(q.x,q.z,w+.08,d+.08,yaw)))continue;
   if(reason==='headroom')reason='entry';
   if(intersects(q,aisle,.03)||intersects(q,portal,.03)||bridge&&intersects(q,bridge,.03))continue;
   reason='clearance';
   const approach=byPublicWC(q,.395,d/2+width/2+.06);
   const route=strip([0,0],approach,width,0),landing=rect(...approach,width,width,yaw);
   if(intersects(q,route,.02)||!inside(bands.standing,route)||!inside(bands.standing,landing))continue;
   const site={...q,h,radial,route,landing};
   Object.assign(site,fitWCWall(plan,site));
   if(wcIntersects(site,aisle,.03)||wcIntersects(site,portal,.03)||bridge&&wcIntersects(site,bridge,.03))continue;
   positions.push(site);
  }
 }
 for(const d of [1.25,1.19])for(const side of [-1,1]){
  const x=side*((width+d)/2+.06);
  row(front-side*Math.PI/2,z=>[u*x+v*z,u*z-v*x],d,false);
 }
 for(const d of [1.25,1.19])for(let i=1;i<=36;i++){
  for(const side of i===36?[1]:[-1,1]){
   const angle=front+side*i*Math.PI/36;
   row(angle+Math.PI,z=>polar(angle,z),d,true);
  }
 }
 const checked=new Map();
 function allowed(q){
  if(checked.has(q))return checked.get(q);
  const ok=!reserved(plan,q.box,0,h)&&(!plan.glass.size||
   !reserved({...plan,entryCells:null},publicWCShade(q,plan.shell.floor).box,0,h));
  checked.set(q,ok);
  return ok;
 }
 function find(angle){
  let pick,best=Infinity;
  for(const q of positions){
   const score=Math.abs(Math.atan2(q.x*Math.cos(angle)-q.z*Math.sin(angle),
    q.z*Math.cos(angle)+q.x*Math.sin(angle)))+.3*(1.25-q.d);
   if(score>=best||!allowed(q))continue;
   pick=q;best=score;
  }
  return pick&&cabin(pick,width,plan);
 }
 // Do not let a circulation repair delete a workstation, a console or
 // the garden bridges to pay for a WC. Fit it to the finished room and
 // discard only optional storage that directly obstructs its bay.
 function fit(items,gantry,sweep){
  const choices=[],fixed=gantry?.columns??[];
  for(const q of positions){
   const hit=o=>wcIntersects(q,o,.04)||o.route&&wcIntersects(q,o.route,.03)||
    o.turn&&wcIntersects(q,o.turn,.03)||o.access&&wcIntersects(q,o.access,.03)||
    intersects(q.route,o,.025)||intersects(q.landing,o,.025);
   if(fixed.some(hit))continue;
   const dropped=items.filter(hit);
   if(dropped.some(o=>o.role||o.kind!=='wall'||o.purpose==='tea'&&plan.settings.purpose==='tea'||
    o.purpose==='work'&&plan.settings.purpose==='work'&&plan.settings.places===2))continue;
   const trays=gantry?.trays.filter(t=>!hit(t));
   const lost=gantry?gantry.trays.length-trays.length:0;
   if(lost&&(trays.filter(t=>!t.level).length<3||
    gantry.rings.length>1&&trays.filter(t=>t.level).length<2))continue;
   choices.push({q,dropped,trays,lost,cost:lost*3+dropped.length});
  }
  choices.sort((a,b)=>a.cost-b.cost);
  for(const {q,dropped,trays,lost} of choices){
   if(!allowed(q))continue;
   const kept=items.filter(i=>!dropped.includes(i));
   const wc=cabin(q,width,plan);
   const shapes=[...kept.filter(i=>!i.low),...fixed].map(i=>i.shape);
   shapes.push(wc.builtInShape);
   const walk=sweep({occupied:[],shapes});
   if(walk.unusable||walk.reachable<=.9)continue;
   if(lost)gantry={...gantry,trays:trays.map((t,index)=>({...t,index})),
    plantArea:trays.reduce((sum,t)=>sum+(t.w-.04)*(t.d-.04),0)};
   return {wc,kept,walk,gantry};
  }
 }
 return {find,fit,reason:positions.length?'programme':reason};
}
