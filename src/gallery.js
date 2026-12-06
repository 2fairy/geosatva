import {preset,append} from './composition.js';

export const designs = [
  ['home','Дом',6,6,3.2],
  ['tall','Высокий',6,6,5.4],
  ['low','Линза',8,8,2.4],
  ['hall','Галерея',12,6,3.2],
  ['wall','Стена',15,3.6,4.2],
  ['wave','Волна',10,5,2.2],
  ['twins','Близнецы',6,6,3.2],
  ['duet','Дуэт',6,6,3.2],
  ['wings','Три крыла',6,6,3.2],
  ['lantern','Фонарь',6,6,3.2],
  ['tower','Башня',6,6,3.2],
  ['spire','Игла',3.6,3.6,6],
  ['pod','Капсула',8,4,4],
  ['arena','Арена',12,12,4],
  ['orbit','Орбита',6,6,3.2],
  ['court','Двор',6,6,3.2],
  ['temple','Храм',6,6,3.2],
  ['compact','Ротонда',6,6,3.2]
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
    for(const n of c.nodes.slice(1))Object.assign(n,{w:4.4,l:4.4,h:2.6,depth:1.5});
  }
  if(['twins','duet','wings'].includes(id))c.nodes[0].separateCrowns=true;
  if(id==='twins')c.nodes[1].depth=1.5;
  if(id==='duet')Object.assign(c.nodes[1],{w:4.5,l:4.5,h:2.6,depth:1.5});
  if(id==='tower')c.nodes[1].h=1.95;
  if(id==='lantern')c.nodes[1].h=1.5;
  if(id==='orbit'){
    Object.assign(c.nodes[2],{w:4.8,l:4.8,h:2.8,depth:2});
    Object.assign(c.nodes[3],{w:3.6,l:3.6,h:2.4,depth:2});
  }
  if(['court','temple','compact'].includes(id)){
    for(const n of c.nodes.slice(1))if(n.dir!=='top')n.depth=id==='compact'?3:.5;
  }
  return c;
}
