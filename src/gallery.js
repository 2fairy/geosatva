import {preset,append} from './composition.js';

export const designs = [
  ['home','Дом',6,6,3.2],
  ['tall','Высокий',6,6,5.4],
  ['low','Линза',8,8,2.8],
  ['hall','Галерея',12,6,3.2],
  ['wall','Стена',15,3.6,4.2],
  ['wave','Волна',10,5,2.9],
  ['twins','Близнецы',7.8,7.8,5.4],
  ['duet','Дуэт',7.8,7.8,5.4],
  ['wings','Три крыла',7.8,7.8,5.4],
  ['lantern','Фонарь',7.8,7.8,4.4],
  ['tower','Башня',7.8,7.8,4.4],
  ['spire','Игла',3.6,3.6,6],
  ['pod','Капсула',8,4,4],
  ['arena','Арена',12,12,4],
  ['orbit','Орбита',7.8,7.8,5.4],
  ['court','Двор',7.8,7.8,5.4],
  ['temple','Храм',7.8,7.8,5.4],
  ['compact','Ротонда',7.8,7.8,5.4]
];

export function makeDesign(id) {
  const [,,w,l,h]=designs.find(d=>d[0]===id);
  const towers=['lantern','tower','orbit','temple','compact'];
  const type=towers.includes(id)?'temple':id==='court'?'court':'row';
  const count={twins:2,duet:2,lantern:2,tower:2,orbit:4,court:4,temple:6,compact:6}[id]??1;
  const c=preset(type,count,true);
  c.strictPanels=true;
  c.design=id;
  c.shedCrown=true;
  Object.assign(c.nodes[0],{w,l,h,extendMiddle:w!==l});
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
  return c;
}
