import {longShell} from './long-shell.js';
// Pick a complete shell before framing it. A rejected candidate contributes
// neither faces nor rails to the replacement at the same physical dimensions.
import {areaControl,adaptiveShell,gridSeed,grids,panelSizes} from './modular-shell.js';
import {extendedShell} from './extended-shell.js';
import {applyCrownSlope} from './crown-slope.js';
import {mean} from './geometry.js';
import {strictLocalFamily} from './strict-panels.js';
export {strictLocalFamily as strictSinglePanel} from './strict-panels.js';

export function strictSingleShell(w,l,h,{extendMiddle=false,shedCrown=false,stock={},maxCellArea,preferredTemplate}={}){
 const requested=extendMiddle?'extended':'rounded';
 let rejected=0;
 if(extendMiddle){
  const long=w!==l&&longShell(w,l,h,shedCrown,maxCellArea);
  if(long)return {...long,strictLayout:{requested,actual:"extended",fallback:false,rejected:0}};
  const candidate=extendedShell(w,l,h,preferredTemplate,shedCrown,stock,maxCellArea??areaControl.initial);
  rejected=candidate.faces.filter(f=>!strictLocalFamily(f)).length;
  candidate.meshInfo={...candidate.meshInfo,panelSizes:panelSizes(candidate.faces,maxCellArea)};
  if(!rejected&&candidate.meshInfo.panelSizes.within){
   const i=candidate.crownSlope?.faceIndex;
   if(i!=null&&!candidate.extension.bays){
    const ref=adaptiveShell(w,l,h,preferredTemplate,maxCellArea);
    const [x,y,z]=mean(ref.faces[i].p);
    candidate.topAnchor=candidate.extension.axis==='z'?[-z,y,x]:[x,y,z]
   }
   return {...candidate,strictLayout:{requested,actual:'extended',fallback:false,reason:null,rejected:0}}
  }
 }
 const first=adaptiveShell(w,l,h,preferredTemplate,maxCellArea);
 function* candidates(){
  yield first;
  for(const t of grids(+first.meshInfo.template.split('/')[0])){
   const next=gridSeed(w,l,h,t,maxCellArea);
   if(next.faces.length>first.faces.length)yield next
  }
 }
 for(const native of candidates()){
  let s=native;
  if(shedCrown){
   s=applyCrownSlope(native,typeof shedCrown==='number'?shedCrown:5);
   const i=s.crownSlope.faceIndex;if(i!=null)s={...s,topAnchor:mean(native.faces[i].p)}
  }
  s.meshInfo={...s.meshInfo,panelSizes:panelSizes(s.faces,maxCellArea)};
  if(!s.meshInfo.panelSizes.within)continue;
  if(s.faces.some(f=>!strictLocalFamily(f)))throw RangeError('В сетке исходного купола обнаружен недопустимый контур');
  return {...s,strictLayout:{requested,actual:'rounded',fallback:extendMiddle,reason:extendMiddle?'unsupported-middle-contour':null,rejected}}
 }
 throw RangeError('После наклона макушки панели превышают предел сетки');
}
