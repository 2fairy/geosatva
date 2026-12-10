import {probeShell} from './strict-shell.js';
import {sourceBody} from './free-exterior.js';
import {compoundLayout} from './strict-compound.js';
import {layout,contours,syncWings} from './composition.js';
import {lateral,spacing,setSpacing} from './joint-position.js';
import {buildFrame,jointConflict} from './model.js';
import {panelSizes} from './modular-shell.js';

// The exact input is checked first, even between slider ticks. At equal
// distance try more overlap first, without crossing into separated layouts.
export function* nearbyDepths(depth,radius=1.5){
 if(!Number.isSafeInteger(Math.ceil((depth+radius)*20)))return;
 const ticks=[];
 for(let i=Math.max(1,Math.ceil((depth-radius)*20-1e-8));i<=Math.floor((depth+radius)*20+1e-8);i++){
   if(Math.abs(i/20-depth)>1e-8)ticks.push(i/20);
 }
 yield* ticks.sort((a,b)=>Math.round((Math.abs(a-depth)-Math.abs(b-depth))*1e8)||b-a);
}

function fits(frame,config,targets){
 if(!frame?.strictPanels?.complete||!panelSizes(frame.faces,config.maxCellArea).within)return false;
 return targets.every(n=>{
   const j=frame.joints.find(j=>j.a===n.id&&j.b===n.parent);
   return j&&!j.incomplete&&j.kind!=='open'&&j.passageClearance?.ok&&
     frame.edges.some(e=>e.owners.includes(j.a)&&e.owners.includes(j.b))&&
     !jointConflict(frame.rails.rails,j.a,j.b);
 });
}

// Screen expensive two-dome searches with a small subset of the standard
// templates. A positive probe is always rebuilt with the full production solver.
function promising(config){
 const parts=layout(config);
 return compoundLayout(parts)||probeShell(parts,parts.map(sourceBody),contours);
}

function* trials(config,selected,depth,sides){
 for(const next of nearbyDepths(depth)){
   const trial=structuredClone(config);
   delete trial.change;
   if(selected){
     const node=trial.nodes.find(n=>n.id===selected.id);
     node.depth=next;
     syncWings(trial,node);
   }else setSpacing(trial,-next);
   if(lateral(trial).some((n,i)=>(n.depth>0)!==(sides[i].depth>0)))continue;
   yield trial;
 }
 // If moving a pair alone cannot bridge a large height difference, keep
 // the requested distance and raise only the lower crown. Never lower headroom.
 if(config.nodes.length!==2)return;
 const [low,high]=[...config.nodes].sort((a,b)=>a.h-b.h);
 if(low.fitSeat||low.extendMiddle)return;
 const limit=Math.min(high.h,low.h+1.5,12);
 for(let i=Math.floor(low.h*20+1e-8)+1;i<=limit*20+1e-8;i++){
   const trial=structuredClone(config),node=trial.nodes.find(n=>n.id===low.id);
   delete trial.change;
   delete node.fitGrid;
   node.h=i/20;
   yield trial;
 }
}

export function fitJoint(config,id){
 const sides=lateral(config),targets=sides.filter(n=>n.depth>0);
 const selected=id==null?null:sides.find(n=>n.id===id);
 const depth=selected?selected.depth:-spacing(config);
 if(!config.freePlacement||!config.strictPanels||!(depth>0)||!targets.length||
    sides.some(n=>Number.isInteger(n.parentFace)||Number.isInteger(n.childFace)))return {frame:buildFrame(config)};
 let frame;
 try{frame=buildFrame(config)}catch(error){if(!(error instanceof RangeError))throw error}
 if(fits(frame,config,targets))return {frame};
 const modular=config.system==='tria'||config.system==='zome';
 const until=performance.now()+(modular?2200:30000);
 for(const trial of trials(config,selected,depth,sides)){
   if(performance.now()>until)break;
   try{
     if(!modular&&config.nodes.length===2&&!promising(trial))continue;
     const result=buildFrame(trial);
     if(fits(result,trial,targets))return {frame:result,adjusted:trial};
   }catch(error){if(!(error instanceof RangeError))throw error}
 }
 // An exact closed skin may still need rail detailing. Preserve the requested
 // position and let the inspector report those conflicts instead of hiding them.
 if(modular&&frame?.strictPanels.complete)return {frame};
 return {frame,unmatched:true};
}
