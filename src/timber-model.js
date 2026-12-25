import {openEntrances} from './timber-door-leaves.js';
import {furnishRoom} from './timber-room.js';
import {closedCrown} from './timber-core.js';
import {dividedSkin} from './timber-split.js';
import {buildBay} from './timber-bay.js';
import {buildAlpine} from './timber-alpine.js';
import {boxOf,timberAssembly} from './timber-assembly.js';
import {fitTimberJoints} from './timber-joints.js';
import {buildSaucer} from './timber-saucer.js';
import {buildWing} from './timber-wing.js';
import {buildLookout} from './timber-lookout.js';
import {buildStairs} from './timber-stairs.js';
import {buildTerrace} from './timber-terrace.js';
import {furnishLookout} from './timber-furnishings.js';
import {stripStudy,stockSummary} from './timber-stock.js';
import {timberDesign} from './timber-design.js';
import {add,dist,mul} from './geometry.js';

function gardenHouse(c,b){
 const home=buildLookout(c,b),stairs=buildStairs(c,b),terrace=c.profile==="core"?closedCrown(c,b):buildTerrace(c,b);
 const plan=home.plan;
 return {...home,...stairs,...terrace,...furnishLookout(c,b),plan,floor:c.height,roof:2*c.height,threshold:0,
  garden:plan-home.garageArea-home.postsArea-stairs.stairArea-stairs.approachArea,
  terrace:terrace.terrace,deckArea:terrace.deckArea??plan-terrace.domeArea-stairs.stairArea,
  openings:[...home.openings,...stairs.turnPassages,...terrace.openings]};
}

export function buildTimberFrame(options){
 const config=timberDesign(options.type,options);
 const assembly=timberAssembly();
 const levels=({bay:buildBay,bridge:buildBay,wings:buildBay,court:buildBay,alpine:buildAlpine,saucer:buildSaucer,wing:buildWing,garden:buildWing,lookout:gardenHouse})[config.type](config,assembly);
 const {panels,beams,duplicates}=assembly.finish(config.type==='saucer'?undefined:config.type==='lookout'?levels.roof+.075:levels.floor);
 openEntrances(config,levels,{panels,beams},assembly);
 const divided=config.split?dividedSkin(panels,assembly,config.type==='saucer'?levels.floor:undefined):[];
 levels.room=furnishRoom({config,levels,beams,panels},assembly);
 const joints=fitTimberJoints(beams);
 const metal=panels.filter(p=>p.kind==='metal');
 const cells=new Map();
 for(const part of panels){
  if(!cells.has(part.cell))cells.set(part.cell,[]);
  cells.get(part.cell).push(part);
  part.sheet=stripStudy(part.p,part.n);
 }
 // A window cell may consist of several metal pieces and one pane.
 for(const parts of cells.values()){
  const points=parts.flatMap(p=>p.p);
  const span=parts.length===1?parts[0].sheet.span:1000*Math.max(...points.flatMap(p=>points.map(q=>dist(p,q))));
  for(const p of parts)p.cellSpan=span;
 }
 const points=panels.flatMap(p=>p.p);
 const shell=boxOf(points);
 for(const part of panels)if(part.thickness)for(const p of part.p)points.push(add(p,mul(part.n,-part.thickness)));
 for(const r of beams){
  if(r.solid)points.push(...r.solid.surfaces.flat());
  else for(const end of [r.a,r.b])for(const i of [-1,1])for(const j of [-1,1])
   points.push(add(end,add(mul(r.frame.side,i*r.width/2),mul(r.frame.n,j*r.depth/2))));
 }
 const bounds=boxOf(points);
 const [w,h,l]=bounds.map(([a,b])=>b-a);
 // Solid stair stringers and guard bases have planar outlines, but
 // are not cladding blanks. Record their calipers without bent tabs.
 const stock=stockSummary(metal),plates=panels.filter(p=>p.kind==='steel');
 const steelProfiles={count:plates.length,maxWidth:Math.max(0,...plates.map(p=>p.sheet.width)),
  scenarios:stock.scenarios.map(({width})=>({width,over:plates.filter(p=>p.sheet.width>width+1e-7).length}))};
 return {config,levels,panels,beams,duplicates,divided,joints,bounds,shell,dim:{w,h,l},stock,steelProfiles};
}
