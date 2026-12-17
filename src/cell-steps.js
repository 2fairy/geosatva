import {dist} from './geometry.js';
import {skirtPanels,wallPanels,referenceShell,panelLimit,hd6Limits} from './house-shell.js';
import {systemMesh} from './system-mesh.js';
import {areaControl,panelSizes} from './modular-shell.js';
import {strictSingleShell} from './strict-single.js';

// The exact ceiling is still available separately. The size control only
// offers distinct meshes, ordered by the measured mean of the finished faces.
export function cellSteps({system,w,l,h,frontBay,triaProfile,extendMiddle,shedCrown,stock,skirtHeight=0,firstFloor=false,hd6Family=false,production=false}){
 const initial=production?panelLimit:areaControl.initial;
 const samples=[initial,...(production?[]:[areaControl.max,5,4.5,4,3.5,3,2.5,2]),1.5,1.25,1,.75,areaControl.min];
 const byCount=new Map();
 for(const limit of samples){
  const maxCellArea=limit===areaControl.initial?undefined:limit;
  try{
   const ref=hd6Family&&limit===initial&&referenceShell({w,l,h});
   const shell=ref&&(!production||panelSizes(ref.faces).maxArea<=hd6Limits.maxArea+1e-8)?ref:system&&system!=='hexa'?systemMesh(system,{w,l,h,frontBay,triaProfile,systemMiddle:extendMiddle},production&&limit===initial&&!triaProfile?undefined:maxCellArea,false,production):strictSingleShell(w,l,h,{extendMiddle,shedCrown,stock,maxCellArea});
   const faces=shell.faces.slice();
   const longestBay=skirtHeight>0?Math.max(...shell.floor.map((a,i)=>dist(a,shell.floor[(i+1)%shell.floor.length]))):0;
   if(skirtHeight>0)for(const [i,a] of shell.floor.entries()){
    const b=shell.floor[(i+1)%shell.floor.length];
    if(firstFloor)faces.push(...wallPanels(a,b,skirtHeight,system??'hexa',maxCellArea??panelLimit,longestBay).map(p=>({p,kind:'wall'})));
    else faces.push(...skirtPanels(a,b,skirtHeight,maxCellArea??panelLimit,longestBay).map(p=>({p,kind:'skirt'})));
   }
   if(!byCount.has(faces.length))byCount.set(faces.length,{limit,count:faces.length,mean:panelSizes(faces,maxCellArea).meanArea});
  }catch(e){if(!(e instanceof RangeError))throw e}
 }
 return [...byCount.values()];
}

export function orderedSteps(options,current){
 const smaller=[],larger=[];
 // Keep the current exact input, including a customised grid from a saved scene.
 for(const option of [...options].sort((a,b)=>Math.abs(a.count-current.count)-Math.abs(b.count-current.count))){
  const list=option.count>current.count?smaller:larger;
  const last=list.at(-1)??current;
  const direction=list===smaller?-1:1;
  if((last.count-option.count)*direction>0&&
     (Math.round(option.mean*100)-Math.round(last.mean*100))*direction>0)list.push(option);
 }
 return [...smaller.reverse(),current,...larger];
}
