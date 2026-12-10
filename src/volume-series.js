import {hd6Size,referenceShell,hd6Limits,panelLimit} from './house-shell.js';
import {standingVolume} from './volume-fit.js';
import {panelSizes,cellLimits} from './modular-shell.js';
import {layout} from './composition.js';
import {makeDesign} from './gallery.js';

const lift=.403;
const raised=faces=>faces.map(({p})=>({p:p.map(([x,y,z])=>[x,y+lift,z])}));
export const referenceVolume=standingVolume(raised(referenceShell(hd6Size).faces)).volume;
export const volumeSteps=[3,4,6,8];
export const modelCode=(system,step)=>({hexa:'HD',tria:'TD',zome:'ZD'})[system]+(5+volumeSteps.indexOf(step));
export const programs={
 3:['Студия','Studio','Спорт, йога или мастерская. Один открытый уровень.','Exercise, yoga or a workshop on one open level.'],
 4:['Для двоих','For two','Кухня и санузел внизу, спальная антресоль над ними.','Kitchen and bathroom below a sleeping loft.'],
 6:['Семья','Family','Общая кухня-гостиная, санузел, отдельная комната и антресоль.','Kitchen and living area, bathroom, private room and loft.'],
 8:['Две комнаты','Two rooms','Две отдельные комнаты, кухня-гостиная, санузел и антресоль.','Two private rooms, open kitchen and living area, bathroom and loft.']
};
export const targetVolume=step=>referenceVolume*step/4;
// The grid solver scales both area and point-to-point span. Round down
// to the hundredth so the longest diagonal also fits the HD6 envelope.
const limit=Math.floor(100*cellLimits.maxArea*(hd6Limits.maxSpan/cellLimits.maxSpan)**2)/100;
const cache=new Map();
export function volumeDesign(system,step){
 if(!volumeSteps.includes(step)||!['hexa','tria','zome'].includes(system))throw RangeError('Недоступная ступень объёма');
 const key=system+'/'+step;
 if(cache.has(key))return structuredClone(cache.get(key));
 const exact=system==='hexa'&&step===4;
 const c=makeDesign(exact?'hd6':'satva',system);
 c.productionGrid=true;
 c.design=modelCode(system,step).toLowerCase();
 c.accessories??=makeDesign('hd6').accessories;
 if(exact)c.maxCellArea=panelLimit;
 c.volumeStep=step;
 if(!exact){
  delete c.shellFamily;
  c.maxCellArea=limit;
  c.customGrid=true;
  const n=c.nodes[0],target=targetVolume(step);
  if(system==='tria')n.frontBay=Math.floor(100*Math.sqrt(hd6Limits.maxSpan**2-lift**2))/100;
  const diameter=(hd6Size.w+hd6Size.l)/2;
  const mm=x=>Math.round(x*1000)/1000;
  let scale=Math.cbrt(step/4),error=Infinity,best;
  // Rebuild on every iteration. A new course changes the enclosed volume,
  // and a fixed headroom threshold does not scale with the dome.
  for(let i=0;i<14;i++){
   n.w=n.l=mm(diameter*scale);n.h=mm(hd6Size.h*scale);
   const {faces}=layout(c)[0].local;
   const v=standingVolume(raised(faces)).volume;
   const delta=Math.abs(v-target);
   if(delta<error&&panelSizes(faces).maxSpan<=hd6Limits.maxSpan+1e-8){
    error=delta;best={...n};
   }
   if(error<.05)break;
   scale*=(target/v)**.29;
  }
  if(error>.25)throw RangeError('Не удалось подобрать объём с панелями HD6');
  c.nodes[0]=best;
 }
 cache.set(key,structuredClone(c));
 return c;
}
export function seriesStep(c){
 const step=c.volumeStep??(c.design==='hd6'?4:null);
 if(!volumeSteps.includes(step)||c.nodes.length!==1||c.cutHeight||c.skirtHeight!==lift)return null;
 const template=volumeDesign(c.system??'hexa',step);
 return ['w','l','h','frontBay','systemMiddle','extendMiddle','roofSlope'].every(k=>c.nodes[0][k]===template.nodes[0][k])&&
  c.shedCrown===template.shedCrown&&c.maxCellArea===template.maxCellArea?step:null;
}
