import {buildFrame} from './model.js';
import {panelSizes} from './modular-shell.js';
import {hd6Limits} from './house-shell.js';
import {spaceStudy} from './space-windows.js';
import {shapeConfig} from './space-settings.js';
import {measures} from './space-measures.js';
export {shapeConfig,measures};
import {referenceGlazing} from './reference-glazing.js';

// A better result cannot be obtained by dropping a use, shrinking the
// bed or trading the clear living rectangle for an inaccessible corner.
export function improves(next,base){
 return (base.functions??[]).every(k=>next.functions?.includes(k))&&(next.screens??0)>=(base.screens??0)&&
  next.use>base.use+.05&&next.reachable>=base.reachable-.005&&
  next.sleep>=base.sleep-1e-6&&next.lounge>=base.lounge-1e-6&&
  next.openArea>=base.openArea-.005&&next.comfort>=base.comfort-.005&&next.head>=base.head-.005&&
  next.missing<=base.missing&&next.capacity>=base.capacity&&next.seat>=base.seat-.005&&
  next.prep>=base.prep-.005&&next.tank>=base.tank&&next.storage>=base.storage&&
  ['stove','boiler','fridge','tub','cinema','gas','wood','podium'].every(id=>!base[id]||next[id])&&
  (base.level!=='standing'||next.level==='standing');
}
function sameBase(a,b){
 if(Math.abs(a.dim.h-b.dim.h)>.0001||Math.abs(a.footprint-b.footprint)>.0001)return false;
 const rim=m=>m.faces.flatMap(f=>f.p.filter(p=>Math.abs(p[1])<1e-6));
 const p=rim(a),q=rim(b);
 const match=(u,v)=>u.every(([x,,z])=>v.some(([a,,b])=>Math.hypot(x-a,z-b)<.0001));
 return match(p,q)&&match(q,p);
}
export function eligibleFrame(base,trial,config){
 const v=trial.rails.validation;
 if(!trial.strictPanels?.complete||v.invalid||v.clashes||v.noContact||v.unsupportedEnds||trial.drainage?.counts.basins)return false;
 const panels=panelSizes(trial.faces);
 if(panels.maxSpan>hd6Limits.maxSpan+1e-7||panels.maxArea>hd6Limits.maxArea+1e-7)return false;
 if(!sameBase(base,trial))return false;
 // A stored window ID must still refer to the same subdivision.
 if(config.glazing&&!config.glazing.paused&&(base.faces.length!==trial.faces.length||base.faces.some((f,i)=>f.faceKey!==trial.faces[i].faceKey)))return false;
 return true;
}
export function trialEntry(model,entry,config){
 if(config.glazing&&!config.glazing.paused)return {...entry,manual:true};
 const reference=referenceGlazing(model);
 const glass=new Set(model.faces.filter(f=>reference?reference.has(f.faceKey):
  f.referenceWindow??(!f.skirt&&f.n?.[2]>.7&&f.n[1]<.72)).map(f=>f.faceKey));
 for(const k of entry.entryCells??[])glass.delete(k);
 return {...entry,glass,blocked:new Set([...glass,...(entry.entryCells??[])])};
}

export function searchSpaces({config,entry,settings,base},progress=()=>{}){
 const home=buildFrame(config),belt=home.skirtHeight??0;
 const seeds=[...new Set([base.seed,0,...Array.from({length:10},(_,i)=>(base.seed+1+i)%2147483648)])];
 const heights=[];
 // Preserve the actual footprint and summit. The wall replaces part
 // of the dome, it is not added above the original building.
 for(let mm=100;mm<=3000;mm+=100){
  const h=mm/1000;
  if(h>belt+.001&&h<config.nodes[0].h+belt-.5)heights.push(h);
 }
 let count=0,accepted=0;
 const total=seeds.length+heights.length+4;
 const interior=[],profiles=[];
 function score(model,skirt,seed,results){
  const plan=spaceStudy(model,{...settings,seed},trialEntry(model,entry,config));
  if(!plan.best)return;
  accepted++;
  for(const c of plan.variants){
   const next=measures(plan,c);
   if(improves(next,base))results.push({...next,skirt,skin:model.area});
  }
 }
 const rank=(a,b)=>b.use-a.use||b.comfort-a.comfort||a.skin-b.skin;
 for(const seed of seeds){
  score(home,belt,seed,interior);progress(++count,total);
 }
 interior.sort(rank);
 const preferred=interior[0]?.seed??base.seed;
 function trial(skirt){
  try{
   const next=shapeConfig(config,skirt),m=buildFrame(next);
   if(!eligibleFrame(home,m,config))return;
   score(m,skirt,base.seed,profiles);
   if(preferred!==base.seed)score(m,skirt,preferred,profiles);
  }catch(error){
   if(!(error instanceof RangeError))throw error;
  }
 }
 for(const h of heights){
  trial(h);progress(++count,total);
 }
 const coarse=profiles.sort(rank)[0]?.skirt;
 for(const delta of [-.05,.025,.05,.075]){
  const h=Math.round((coarse+delta)*1000)/1000;
  if(h>belt&&h<=3)trial(h);
  progress(++count,total);
 }
 return {interior:interior[0],profiles:profiles.sort(rank),tested:count,accepted,skin:home.area,belt};
}

// checkProfile tests every layout of a seed against the actual doorway.
// Retain the ranking, and keep another seed at the same belt height.
export function profileTrials(profiles){
 const seen=new Set();
 return profiles.filter(({skirt,seed})=>{
  const key=skirt+'/'+seed;
  if(seen.has(key))return false;
  seen.add(key);return true;
 });
}
