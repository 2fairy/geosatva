import {compensatedDimensions} from './volume-fit.js';
import {hd6Size,panelLimit} from './house-shell.js';
import {preset,append,layout} from './composition.js';
import {alignCompound} from './strict-compound.js';

// The gallery is deliberately smaller than the set of readable scene IDs.
// Each card describes the starting shape, not a room layout or a load rating.
export const designs = [
  ['hd6','HD6',hd6Size.w,hd6Size.l,hd6Size.h,'Дом по чертежам HD6 с нижним поясом 403 мм.'],
  ['family68','Семейный',6,8,4.403,'Купол 6 × 8 м с высотой свода 4 м и поясом 403 мм.'],
  ['vaulted','Высокий свод',10,10,6.6,'Купол диаметром 10 м с высотой 6,6 м и козырьком над входом.'],
  ['satva','Дом',6.8,6.8,4.3,'Круглый дом Geo Satva с высоким сводом.'],
  ['home','Компакт',6,6,3.2,'Гостевой дом с местом для сна в центре.'],
  ['tall','Студия',6,6,4.2,'Высокий свод на основании «Компакта».'],
  ['pod','Капсула',8,4,4,'Для узкого участка. Спальное и рабочее места по разным концам.'],
  ['low','Павильон',8,8,4,'Общая комната с большим столом в центре.'],
  ['hall','Ателье',10,6,4,'Вытянутая мастерская с местом для длинного верстака.'],
  ['gallery11','Галерея',11,7,hd6Size.h+.403,'Вытянутый купол 11 × 7 м для занятий, выставки или длинной мастерской.'],
  ['arena','Зал',10,10,4.4,'Открытое пространство для групповых занятий.'],
  ['duet','Дуэт',7.8,7.8,5.4,'Большой купол для гостиной, малый для спальни.'],
  ['twins','Близнецы',7.8,7.8,5.4,'Два равных помещения для мастерской и выставочного зала.'],
  ['wings','Два крыла',7.8,7.8,5.4,'Общая комната в центре и две боковые зоны.']
];

export const archivedDesigns = [
  ['wall','Стена',15,3.6,4.2],
  ['wave','Волна',10,5,2.9],
  ['lantern','Фонарь',7.8,7.8,4.4],
  ['tower','Башня',7.8,7.8,4.4],
  ['spire','Игла',3.6,3.6,6],
  ['orbit','Орбита',7.8,7.8,5.4],
  ['court','Двор',7.8,7.8,5.4],
  ['temple','Храм',7.8,7.8,5.4],
  ['compact','Ротонда',7.8,7.8,5.4]
];
const catalog=new Map([...designs,...archivedDesigns].map(d=>[d[0],d]));
export const findDesign=id=>catalog.get(id);

const family=new Set(['family68','vaulted','satva','home','tall','pod','low','hall','arena']);
// For comparison only, reproduce the template of an older saved project.
// New selections always use the current profiles. Loading does not migrate
// any vertices, cell identifiers or hand-edited dimensions.
export function makeDesign(id,system,savedRoot) {
  const [,,w,l,h]=findDesign(id);
  const towers=['lantern','tower','orbit','temple','compact'];
  const type=towers.includes(id)?'temple':id==='court'?'court':'row';
  const count={twins:2,duet:2,lantern:2,tower:2,orbit:4,court:4,temple:6,compact:6}[id]??1;
  const c=preset(type,count,true);
  c.strictPanels=true;
  c.design=id;
  c.autoSkirt=true;
  if(family.has(id))c.shellFamily='hd6';
  const derived=c.shellFamily==='hd6';
  c.skirtHeight=.403;
  if(id==='hd6'||derived){
    // Leave space for a fixed 2160 mm doorway under the scaled transom.
    c.skirtHeight=derived&&h===4?.5:.403;
    if(id==='hd6'||id==='family68'||id==='vaulted'||(system??'hexa')==='hexa')c.accessories={entry:'door',opening:'rect',leaf:'wood',position:0,canopy:true,vestibule:false,deck:2.5,heatedFloor:true};
  }
  if(id==='family68'&&['tria','zome'].includes(system))c.accessories.openingWidth=system==='tria'?1.14:1.05;
  if(id==='satva')c.nodes[0].linkedDiameter=true;
  c.shedCrown=true;
  // Reserve a flat lower chord for the door, sidelight, two jambs and 20 mm spare.
  const frontBay=derived&&system==='tria'?(c.accessories?.openingWidth??1.04)+.42+.19+.02:undefined;
  if(frontBay)c.nodes[0].frontBay=frontBay;
  const size=derived&&['tria','zome'].includes(system)?compensatedDimensions(system,{w,l,h},c.skirtHeight,undefined,frontBay):{w,l,h};
  Object.assign(c.nodes[0],{...size,h:derived?size.h-c.skirtHeight:h,extendMiddle:w!==l});
  if(id==='gallery11'){
    c.nodes[0].h=hd6Size.h;
    if(system==='tria'&&(!savedRoot||savedRoot.triaProfile==='oval'))Object.assign(c.nodes[0],{h:5.1,triaProfile:'oval'});
    c.maxCellArea=panelLimit;
    c.accessories={entry:'door',opening:'rect',leaf:'wood',position:0,canopy:true,vestibule:false,deck:2.5,heatedFloor:true};
  }
  if(id==='wings'){
    append(c,'right',1);
    append(c,'left',1);
  }
  if(id==='tower')c.nodes[1].h=1.95;
  if(id==='lantern')c.nodes[1].h=1.5;
  if(c.nodes.some(n=>n.parent&&n.dir!=='top')){
    Object.assign(c.nodes[0],{residential:true,fitGrid:'4/2',separateCrowns:['twins','duet','wings'].includes(id)});
    const depth=id==='compact'?2.2:id==='temple'?1.1:1.6;
    for(const n of c.nodes.slice(1)){
      if(n.dir==='top'){n.h=2.5;continue}
      const equal=id==='court'||id==='twins',small=id==='orbit'&&n.dir==='right';
      const diameter=equal?w:small?5.5:6;
      Object.assign(n,{w:diameter,l:diameter,h:equal?h:small?4:4.4,depth});
    }
  }
  if(system)c.system=system;
  const satellites=['duet','wings'].includes(id);
  const legacy=satellites&&savedRoot&&!savedRoot.fittedArches;
  if((system==='tria'||system==='zome')&&satellites&&!legacy){
    c.nodes[0].fittedArches=true;
    for(const n of c.nodes.slice(1))Object.assign(n,{h:4.2,depth:system==='tria'?2:2.7});
  }
  if((system==='tria'||system==='zome')&&(id==='twins'||legacy)){
    // Shared transverse sections give both shells matching courses at the seam.
    for(const n of c.nodes.slice(1))Object.assign(n,{l,h,depth:system==='tria'?1.5:legacy?2.4:2.55});
  }
  return c;
}

// Switching a stock gallery layout must use the target system's tested
// transverse section and overlap. Never overwrite manually edited geometry.
export function adaptGallerySystem(c,system){
 const previous=c.system??'hexa';
 c.system=system;
 const single=family.has(c.design);
 if(previous===system||(!single&&!['twins','duet','wings'].includes(c.design)))return;
 const source=makeDesign(c.design,previous,c.nodes[0]);
 if(c.nodes.length!==source.nodes.length)return;
 if(single&&(c.shellFamily!=='hd6'||c.skirtHeight!==source.skirtHeight||c.cutHeight||c.customGrid))return;
 // HEXA may have been fitted automatically. Only discard offsets when they
 // match that exact fit, since compoundAligned can survive manual edits.
 if(previous==='hexa'&&c.nodes.some(n=>n.compoundAligned))alignCompound(source,layout(source));
 if(!c.nodes.every((node,i)=>{
  const expected=source.nodes[i];
  return [...new Set([...Object.keys(expected),...Object.keys(node)])].every(key=>node[key]===expected[key]);
 }))return;
 const target=makeDesign(c.design,system);
 if(c.design==='family68'&&c.accessories&&c.accessories.openingWidth===source.accessories.openingWidth){
  if(target.accessories.openingWidth==null)delete c.accessories.openingWidth;
  else c.accessories.openingWidth=target.accessories.openingWidth;
 }
 c.nodes=target.nodes;
}
