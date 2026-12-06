import {preset,append} from './composition.js';

// The gallery is deliberately smaller than the set of readable scene IDs.
// Each card describes the starting shape, not a room layout or a load rating.
export const designs = [
  ['home','Дом',6,6,3.2,'Гостевой дом с местом для сна в центре.'],
  ['tall','Студия',6,6,4.2,'Больше места у стен на том же участке, что у «Дома».'],
  ['pod','Капсула',8,4,4,'Для узкого участка. Спальное и рабочее места по разным концам.'],
  ['low','Павильон',8,8,4,'Общая комната с большим столом в центре.'],
  ['hall','Ателье',10,6,4,'Вытянутая мастерская с местом для длинного верстака.'],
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

export function makeDesign(id) {
  const [,,w,l,h]=findDesign(id);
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
