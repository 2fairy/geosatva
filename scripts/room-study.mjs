import {mkdirSync,writeFileSync} from 'node:fs';
import {deckOutline} from '../src/room-envelope.js';
import {catalogDesign} from '../src/house-catalog.js';
import {buildFrame} from '../src/model.js';
import {roomPlan,loftBox,sleepBox,bedTop} from '../src/hd6-layout.js';

const dir='outputs/hd6-walk';
mkdirSync(dir,{recursive:true});
const fmt=n=>n.toFixed(2).replace('.',',');
const labels={kitchen:'Кухня',sofa:'Диван',coffee:'',lamp:'',bath:'Душ и раковина',fire:'Печь',ladder:'',dining:'Стол',bench:'Скамья',study:'Кабинет',wardrobe:'Шкаф'};
function study(id,i){
 const model=buildFrame(catalogDesign(id)),plan=roomPlan(model);
 const {shell,modules,ladder}=plan;
 const {area,volume,floor,ceiling,inside}=shell;
 // Flood from just inside the entry. The plan already expands obstacles
 // by the walk radius. Allow the same margin against the shell.
 const step=.05,queue=[[0,50]],seen=new Set(),rows=new Map();
 let count=0;
 for(const [u,v] of queue){
  const key=u+','+v;
  if(seen.has(key))continue;
  seen.add(key);
  const x=u*step,z=v*step;
  if(!plan.clear(x,z)||ceiling([x-.2,x+.2,z-.2,z+.2])<1.9)continue;
  if(!rows.has(v))rows.set(v,[]);
  rows.get(v).push(u);count++;
  queue.push([u+1,v],[u-1,v],[u,v+1],[u,v-1]);
 }
 const access=count*step**2,head=ceiling(sleepBox(ladder))-bedTop;
 const fitted=id==='hd6';
 const outline=fitted?deckOutline(shell,2.17,ladder,plan.side).map(([x,,z])=>[x,z]):null;
 const rearAt=y=>Math.min(...deckOutline(shell,y,ladder,plan.side).map(p=>p[2]));
 const points=[];
 for(let n=-110;n<=110;n++){
  const z=n*step;
  if(inside(0,z))points.push([z,-ceiling([0,0,z,z])]);
 }
 const strips=[];
 for(const [v,row] of rows){
  row.sort((a,b)=>a-b);
  for(let n=0;n<row.length;n++){
   const start=row[n];
   while(row[n+1]===row[n]+1)n++;
   strips.push('M'+(start-.5)+' '+(v-.5)+'H'+(row[n]+.5)+'v1h-'+(row[n]-start+1)+'Z');
  }
 }
 function block([l,r,a,b],fill,title='',style=''){
  return `<rect x="${l}" y="${a}" width="${r-l}" height="${b-a}" rx=".04" fill="${fill}" ${style}/><text x="${(l+r)/2}" y="${(a+b)/2+.048}" font-size=".15" fill="white">${title}</text>`;
 }
 const svg=`<g transform="translate(${230+i*450} 0)">
 <text y="100" font-size="26" font-weight="bold">${id.toUpperCase()}</text>
 <text y="129" font-size="16">${fmt(area)} м² · ${fmt(volume)} м³</text>
 <g transform="translate(0 365) scale(43)">
 <polygon points="${floor.join(' ')}" fill="#eee7d9" stroke="#304842" stroke-width=".028"/>
 <path transform="scale(.05)" d="${strips.join('')}" fill="#98cbb6" shape-rendering="crispEdges"/>
 <clipPath id="inside${i}"><polygon points="${floor.join(' ')}"/></clipPath>
 <g clip-path="url(#inside${i})">
 ${fitted?block([-1.11,plan.bathX-.52,-3.3,plan.back],'#80563f'):''}
 ${modules.map(({kind,rect})=>block(rect,kind==='bath'?'#426775':'#80563f',labels[kind])).join('')}
 </g>
 ${fitted?`<polygon points="${outline.join(' ')}" fill="none" stroke="#233835" stroke-width=".03" stroke-dasharray=".1 .06"/>`:block(loftBox(ladder),'none','','stroke="#233835" stroke-width=".03" stroke-dasharray=".1 .06"')}
 <path d="M0 2.92v-.63m-.16 .2L0 2.29l.16 .2" fill="none" stroke="#223b34" stroke-width=".045"/>
 </g>
 <text y="598" font-size="16">Доступно от входа ≈ ${fmt(access)} м²</text>
 <g transform="translate(0 885) scale(43)">
 <polygon points="${points[0][0]},0 ${points.join(' ')} ${points.at(-1)[0]},0" stroke="#304842" stroke-width=".028" fill="#eee7d9"/>
 ${fitted?block([-2.8,plan.back,-2.05,0],'#80563f','Встроенный блок')+block([plan.back,.46,-.8,0],'#65734c','Диван'):block([plan.rear-.52,plan.rear+.62,-2.05,0],'#426775','Душ')}
 ${block([fitted?rearAt(2.17):ladder-2.22,ladder,-2.17,-2.05],'#80563f')}
 ${fitted?block([rearAt(2.64),ladder-2.1,-2.64,-2.17],'#997456'):''}
 ${block([ladder-2.1,ladder-.06,-bedTop,-2.17],'#ad7653','Кровать')}
 </g>
 <text y="915" font-size="16">Минимум над постелью ≈ ${fmt(head)} м</text></g>`;
 return {svg,data:{id,area,volume,access,head,outline,modules}};
}
const plans=['hd6','hd7','hd8'].map(study);
const sheet=`<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="1010" font-family="Arial,sans-serif" fill="#243c36" text-anchor="middle">
<rect width="100%" height="100%" fill="#faf8f3"/>
<text x="680" y="46" font-size="24">GeoSatva  /  План и продольный разрез по центру</text>
${plans.map(p=>p.svg).join('')}
<text x="680" y="960" font-size="15">Зелёный — доступная зона при высоте 1,90 м и отступе 20 см. Шаг сетки 5 см. Пунктир — антресоль.</text>
<text x="680" y="982" font-size="14">Вход снизу на плане и справа в разрезе. Просвет рассчитан по всей постели. HD7 и HD8 — варианты планировки.</text></svg>`;
writeFileSync(dir+'/space.svg',sheet);
writeFileSync(dir+'/space.json',JSON.stringify(plans.map(p=>p.data),null,2));
console.table(plans.map(({data:{modules,outline,...metrics}})=>metrics));
