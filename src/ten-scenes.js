import {makeDemo} from './design-state.js';
import {preset} from './composition.js';
export const titles=['Тесный двор','Три купола в ряд','Поворот на 70°','Крест из пяти куполов','Низкая макушка','Высокий фонарь со сдвигом','Два крыла и башня','Два независимых стыка','Двор с отдельным павильоном','Разные высоты и вынос'];
export function scene(i){
 const base=(name)=>makeDemo(name).c;
 const c=[base('close'),preset('row',3,true),base('branch'),preset('temple',6,true),base('mixed'),base('rain'),base('mixed'),preset('row',4,true),preset('court',4,true),base('branch')][i];
 if(i===3)c.nodes.splice(1,1);
 if([1,3,7,8].includes(i))for(const n of c.nodes.slice(1))n.depth=2;
 if(i===2)Object.assign(c.nodes[2],{bearing:70,depth:2.25});
 if(i===4){c.nodes[0].h=3.2;c.nodes[1].depth=1;c.nodes[1].h=1.45;c.nodes[2].h=2.5}
 if(i===5)Object.assign(c.nodes[1],{offset:.55,depth:.65,h:3.4});
 if(i===7)c.nodes[2].depth=-3;
 if(i===8)Object.assign(c.nodes[3],{depth:-4,bearing:0});
 if(i===9)Object.assign(c.nodes[2],{depth:1.6,bearing:-100,w:4,l:5,h:2.2,offset:1.2});
 return {...c,strictPanels:true,shedCrown:true,stock:{width:95,depth:45}}
}
