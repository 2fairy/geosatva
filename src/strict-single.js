import {longShell} from './long-shell.js';
// Pick a complete shell before framing it. A rejected candidate contributes
// neither faces nor rails to the replacement at the same physical dimensions.
import {adaptiveShell} from './modular-shell.js';
import {extendedShell} from './extended-shell.js';
import {applyCrownSlope} from './crown-slope.js';
import {mean} from './geometry.js';
import {strictLocalFamily} from './strict-panels.js';
export {strictLocalFamily as strictSinglePanel} from './strict-panels.js';

export function strictSingleShell(w,l,h,{extendMiddle=false,shedCrown=false,stock={},preferredTemplate}={}){
 const requested=extendMiddle?'extended':'rounded';
 let rejected=0;
 if(extendMiddle){
  const long=w!==l&&longShell(w,l,h,shedCrown);
  if(long)return {...long,strictLayout:{requested,actual:"extended",fallback:false,rejected:0}};
  const candidate=extendedShell(w,l,h,preferredTemplate,shedCrown,stock);
  rejected=candidate.faces.filter(f=>!strictLocalFamily(f)).length;
  if(!rejected){
   const i=candidate.crownSlope?.faceIndex;
   if(i!=null&&!candidate.extension.bays){
    const ref=adaptiveShell(w,l,h,preferredTemplate);
    const [x,y,z]=mean(ref.faces[i].p);
    candidate.topAnchor=candidate.extension.axis==='z'?[-z,y,x]:[x,y,z]
   }
   return {...candidate,strictLayout:{requested,actual:'extended',fallback:false,reason:null,rejected:0}}
  }
 }
 const native=adaptiveShell(w,l,h,preferredTemplate);
 let s=native;
 if(shedCrown){
  s=applyCrownSlope(native,typeof shedCrown==='number'?shedCrown:5);
  const i=s.crownSlope.faceIndex;if(i!=null)s={...s,topAnchor:mean(native.faces[i].p)}
 }
 if(s.faces.some(f=>!strictLocalFamily(f)))throw RangeError('В сетке исходного купола обнаружен недопустимый контур');
 return {...s,strictLayout:{requested,actual:'rounded',fallback:extendMiddle,reason:extendMiddle?'unsupported-middle-contour':null,rejected}}
}
