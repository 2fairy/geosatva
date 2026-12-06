import {areaControl,panelSizes} from './modular-shell.js';
import {strictSingleShell} from './strict-single.js';

// The exact ceiling is still available separately. The size control only
// offers distinct meshes, ordered by the measured mean of the finished faces.
export function cellSteps({w,l,h,extendMiddle,shedCrown,stock}){
 const samples=[areaControl.initial,areaControl.max,5,4.5,4,3.5,3,2.5,2,1.5,1.25,1,.75,areaControl.min];
 const byCount=new Map();
 for(const limit of samples){
  const maxCellArea=limit===areaControl.initial?undefined:limit;
  try{
   const {faces}=strictSingleShell(w,l,h,{extendMiddle,shedCrown,stock,maxCellArea});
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
