import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {jsPDF} from 'jspdf';
import {createVff,buildScene,toGLB} from 'openskp';
import {hd6Reference,hd6Finish,hd6Sources} from '../src/hd6-reference.js';
import {basis,projection} from '../src/sheets.js';
import {add,cross,dist,dot,mag,mean,mul,sub,unit} from '../src/geometry.js';

const out=resolve(process.argv[2]??'output/hd6');
const scale=Number(process.argv[3]??1);
if(!Number.isFinite(scale)||scale<=0)throw Error('Scale must be positive');
await mkdir(out,{recursive:true});
const reference=hd6Reference();
const family={
 'А':[205,67,56],'Б':[223,177,70],'В':[104,150,84],
 'И':[183,89,71],'К':[100,145,82],'Л':[215,163,77],
 'Г':[108,185,188],'Ж':[117,157,87],'Д':[106,177,185],'Е':[111,174,182],'М':[102,153,167],
 'Н':[101,111,125],'О':[121,133,148],'П':[144,157,172],'Р':[121,133,148],'С':[101,111,125]
};
const pairs=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const shift=(p,h)=>[p[0],p[1]+h,p[2]];
const norm=p=>unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
const polygon=(type,p,zone,color)=>({type,p,zone,color:color??family[type[0]]});
const extrusion=(type,p,v,zone,color)=>[
 polygon(type,p.toReversed(),zone,color),polygon(type,p.map(q=>add(q,v)),zone,color),
 ...pairs(p).map(([a,b])=>polygon(type,[a,b,add(b,v),add(a,v)],zone,color))
];
const beam=(type,a,b,w,h,zone)=> {
 const crosswise=mul(unit(cross([0,1,0],sub(b,a))),w/2);
 return extrusion(type,[sub(a,crosswise),sub(b,crosswise),add(b,crosswise),add(a,crosswise)],[0,h,0],zone,[155,112,77]);
};
const y=-reference.sectionHeight;
const boards=reference.subfloor.map(d=>({...d,p:d.p.map(q=>shift(q,y))}));
const finishNames=hd6Finish.map(f=>f.name);
const zones=['Сваи','Обвязка','Лаги','Черновой пол',...finishNames,'Нижний ряд','Оболочка','Вход','Козырёк','Заполнение проёмов · эскиз'];
const bodies=[];
function append(surfaces){bodies.push(surfaces.map(f=>({...f,p:f.p.map(q=>mul(q,scale))})))}
for(const p of reference.panels)append([polygon(p.type,p.p,'Оболочка')]);
for(const p of reference.belt)append([polygon(p.type,p.p,'Нижний ряд')]);
for(const p of reference.entry.modules)append([polygon(p.type,p.p,'Вход')]);
for(const p of reference.entry.canopy)append([polygon(p.type,p.p,'Козырёк')]);
const preview='Заполнение проёмов · эскиз',window=[126,159,195],frameColor=[151,119,79];
for(const p of reference.panels.filter(f=>[15,30].includes(f.id))){
 const center=mean(p.p);
 const inset=p.p.map(q=>add(add(center,mul(sub(q,center),.87)),mul(p.n,.003)));
 append([polygon('Остекление '+p.id,inset,preview,window)]);
}
const [left,right]=reference.entry.threshold,doorBottom=y+.035,doorHeight=left.top[1]-.30;
const doorZ=(left.foot[2]+right.foot[2])/2+.015,post=.055;
const doorRect=(a,b,c,d)=>[[a,c,doorZ],[b,c,doorZ],[b,d,doorZ],[a,d,doorZ]];
const x1=left.foot[0],x2=right.foot[0],divider=x2-(x2-x1)*.27;
append([polygon('Дверное полотно',doorRect(x1+post,divider-post/2,doorBottom+post,doorHeight-post),preview,frameColor)]);
append([polygon('Боковое окно',doorRect(divider+post/2,x2-post,doorBottom+post,doorHeight-post),preview,window)]);
for(const x of [x1,divider-post/2,x2-post])append([polygon('Стойка коробки',doorRect(x,x+post,doorBottom,doorHeight),preview,frameColor)]);
for(const h of [doorBottom,doorHeight-post])append([polygon('Перекладина коробки',doorRect(x1,x2,h,h+post),preview,frameColor)]);
append([polygon('Фрамуга',[[x1+.017,doorHeight,doorZ],[x2-.017,doorHeight,doorZ],right.top,left.top],preview,window)]);
for(const b of boards)append(extrusion(b.type+' · '+b.sector+'.'+b.row,b.p,[0,-.027,0],'Черновой пол',[180,141,96]));
for(const [i,p] of reference.joists.entries())append(beam('Лага '+(i+1),shift(p.a,y-.188),shift(p.b,y-.188),.053,.161,'Лаги'));
for(const [i,[a,b]] of pairs(reference.joists.map(p=>shift(p.b,y-.188))).entries()){
 append(beam('Распорка '+(i+1),a,b,.053,.161,'Лаги'));
}
const pileRing=reference.piles.filter(p=>!p.central).map(p=>[p.x,y-.349,p.z]);
for(const [i,[a,b]] of pairs(pileRing).entries()){
 append(beam('Обвязка '+(i+1)+' · 1',a,b,.054,.161,'Обвязка'));
 const u=mul(unit(cross([0,1,0],sub(b,a))),.054);
 append(beam('Обвязка '+(i+1)+' · 2',add(a,u),add(b,u),.054,.161,'Обвязка'));
}
reference.piles.forEach(({x,z,central},i)=>{
 const disk=(r,h)=>Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),h,z+r*Math.sin(i*Math.PI/8)]);
 const head=y-(central?.188:.349);
 append(extrusion('Свая '+(i+1),disk(.055,y-.80),[0,head-y+.80,0],'Сваи',[78,91,99]));
 append(extrusion('Оголовок '+(i+1),disk(central?.375:.10,head),[0,-.012,0],'Сваи',[78,91,99]));
});
let level=y;
const floorRing=reference.rim;
hd6Finish.forEach((f,i)=>{
 append(extrusion(f.name,floorRing.map(q=>shift(q,level)),[0,f.depth,0],f.name,[[172,175,177],[224,153,85],[206,214,220],[170,173,170]][i]));
 level+=f.depth;
});

const skp=([x,y,z])=>[x/.0254,-z/.0254,y/.0254];
const builder=createVff({attributeDictName:'HD6',attributes:{reconstruction:1,scale,source:'Geosatva HD6, 69 pages'}});
builder.setCamera(skp([-8*scale,5.5*scale,11*scale]),skp([0,1.5*scale,0]),{up:[0,0,1],fov:36});
const materials=new Map(),layers=new Map();
for(const name of zones)layers.set(name,builder.addLayer(name));
for(const surfaces of bodies){
 const first=surfaces[0],key=first.color.join();
 if(!materials.has(key))materials.set(key,builder.addMaterial(key,first.color));
 const material=materials.get(key);
 builder.addGroup(group=>{
  for(const f of surfaces)group.addFace(f.p.map(skp),{material,backMaterial:material,autoTriangulate:false});
 },{name:first.type,layer:layers.get(first.zone)});
}
const model=await builder.toBytes();
const scene=buildScene(model);
await writeFile(resolve(out,'HD6.skp'),model);
await writeFile(resolve(out,'HD6.glb'),new Uint8Array(toGLB(scene)));

const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
const font=await readFile(new URL('../assets/DejaVuSans.ttf',import.meta.url));
doc.addFileToVFS('Gran.ttf',font.toString('base64'));doc.addFont('Gran.ttf','Gran','normal');doc.setFont('Gran');
const ink=[30,54,49],muted=[84,103,94];
let page=0;
function text(s,x,y,size=10,color=ink,align='left'){
 doc.setTextColor(...color);doc.setFontSize(size);doc.text(String(s),x,y,{align});
}
function line(a,b,width=.22,color=ink){doc.setDrawColor(...color);doc.setLineWidth(width);doc.line(...a,...b)}
function heading(title,source){
 if(page++)doc.addPage();
 text('GEOSATVA HD6  /  РЕКОНСТРУКЦИЯ',14,14,9,muted);
 text(title,14,29,20);
 line([14,35],[283,35],.25,muted);
 line([14,191],[283,191],.25,muted);
 text('Источник · '+source,14,198,8,muted);text(page,283,198,8,muted,'right');
}
function fit(points,[x,y,w,h]){
 const lows=[0,1].map(i=>Math.min(...points.map(p=>p[i])));
 const highs=[0,1].map(i=>Math.max(...points.map(p=>p[i])));
 const z=Math.min(...[w,h].map((s,i)=>s/Math.max(1e-10,highs[i]-lows[i])));
 return p=>[x+w/2+(p[0]-(lows[0]+highs[0])/2)*z,y+h/2-(p[1]-(lows[1]+highs[1])/2)*z];
}
function draw(p,c){
 doc.setFillColor(...c);
 doc.lines(p.slice(1).map((q,i)=>sub2(q,p[i])),...p[0],[1,1],'F',true);
}
const sub2=(a,b)=>a.map((v,i)=>v-b[i]);
function view(fs,dir,rect,{labels=false,explode=null}={}){
 const to=basis(dir);
 const faces=fs.map(f=>{
  const p=explode?f.p.map(q=>shift(q,explode[f.zone]??0)):f.p;
  const n=norm(p);
  if(dot(n,dir)<0)return {...f,p:p.toReversed(),n:mul(n,-1)};
  return {...f,p,n};
 });
 const geom={faces,edges:faces.flatMap(f=>pairs(f.p).map(([a,b])=>({a,b})))};
 const v=projection(geom,dir);
 const map=fit(faces.flatMap(f=>f.p.map(to)),rect);
 for(const f of v.faces)draw(f.q.map(map),f.color.map(n=>Math.round(n*.80+40)));
 for(const [a,b] of v.lines)line(map(a),map(b),.18);
 if(labels)for(const f of faces){
  const center=mean(f.p);
  if(!v.visible(center))continue;
  const [x,y]=map(to(center));text(f.type,x,y,8,ink,'center')
 }
}

const parts=bodies.flat(),shell=parts.filter(p=>['Оболочка','Вход','Козырёк','Нижний ряд'].includes(p.zone));
const structure=parts.filter(p=>!['Лаги','Обвязка',...finishNames,'Черновой пол'].includes(p.zone));
const mm=m=>Math.round(m*1000);
const pt=p=>p.map(q=>mul(q,scale));
heading('Собранный купол','стр. 1, 3, 14');
view(structure,[-.77,.35,1],[18,44,171,127]);
view(shell,[.65,.42,-1],[196,61,83,70]);
text('Передний вид',18,179,10,muted);text('Обратная сторона',200,138,9,muted);
text('Параметр масштаба ×'+scale,199,153,10);
text('Дверь и стекло показаны эскизно.',196,166,8,muted);
heading('Состав спецификации','стр. 2–69');
hd6Sources.forEach(([s,p],i)=>{const y=50+14*i;text(s,18,y,11);text('Стр. '+p,265,y,11,ink,'right');line([18,y+4],[270,y+4],.17,muted)});
text('Размеры на этих листах рассчитаны по модели. Масштабные варианты меняют размеры всех элементов.',18,173,8,muted);
text('Сечения, припуски, крепёж и посадочные размеры проверяются перед изготовлением.',18,181,9,muted);
heading('Основание по слоям','стр. 3–13');
const base=parts.filter(p=>['Обвязка','Лаги'].includes(p.zone));
const floorTop=parts.filter(p=>p.zone==='Черновой пол'&&Math.abs(norm(p.p)[1])>.99).filter((_,i)=>i%2===0);
const layersTop=finishNames.map((name,i)=>{
 const p=floorRing.filter((_,k)=>k<6||k>8+i);
 p.splice(6,0,[0,0,0]);
 return polygon(name,pt(p.map(q=>shift(q,y))),name,parts.find(p=>p.zone===name).color);
});
const spread=Object.fromEntries(finishNames.map((n,i)=>[n,scale*(.95+i*.43)]));
view([...base,...floorTop,...layersTop],[-.35,.52,1],[18,46,167,131],{explode:{...spread,'Черновой пол':.52*scale}});
const baseNotes=['Стяжка с тёплым полом · '+mm(.05*scale)+' мм','Алюминиевая плёнка · '+mm(.001*scale)+' мм',
 'Пеноплекс · '+mm(.05*scale)+' мм','Пенофол · '+mm(.002*scale)+' мм','Доска · '+mm(.027*scale)+' × '+mm(.161*scale)+' мм',
 'Лага · '+mm(.053*scale)+' × '+mm(.161*scale)+' мм','Обвязка · 2 × '+mm(.054*scale)+' мм'];
baseNotes.forEach((s,i)=>text(s,188,58+i*12,9));
text('Нагревательный контур не трассирован.',188,162,8,muted);
heading('Сваи и лаги','стр. 4–7');
const plan=fit(reference.piles.map(({x,z})=>[x,z]),[20,48,140,130]);
for(const [a,b] of pairs(pileRing))line(plan([a[0],a[2]]),plan([b[0],b[2]]),.5,muted);
for(const [i,p] of reference.joists.entries()){
 const a=plan([p.a[0],p.a[2]]),b=plan([p.b[0],p.b[2]]);
 line(a,b,.30);text(i+1,b[0],b[1],7,ink,'center')
}
for(const p of reference.piles){const [x,y]=plan([p.x,p.z]);doc.circle(x,y,p.central?5:1.6,'S')}
text('Оси крайних свай · '+mm(6.051*scale)+' × '+mm(6.051*scale)+' мм',174,59,11);
text('Центральная площадка · Ø'+mm(.75*scale)+' мм',174,71,10);
text('Длина / № лаги, мм',174,87,9,muted);
reference.joists.forEach((p,i)=>text((i+1)+' / '+mm(p.length*scale),174+34*Math.floor(i/6),99+10*(i%6),9));
text('Отметка оголовков уточняется на площадке.',174,174,8,muted);
heading('Раскладка чернового пола','стр. 8–12');
const boardFaces=boards.map(f=>polygon(f.type,pt(f.p),'Черновой пол'));
view(boardFaces,[0,1,0],[18,46,169,134]);
for(const [i,type] of ['А','Б','В','Г','Д'].entries()){
 const count=boards.filter(b=>b.type===type).length;
 text('Сектор '+type+' · '+count/18+' × 18 досок',193,57+13*i,10)
}
text('Зазор между рядами '+mm(.005*scale)+' мм',193,139,10);
text('Схема поворота по границам секторов.',193,157,8,muted);
heading('Маркировка оболочки изнутри','стр. 14–15');
view(shell.filter(p=>['Оболочка','Вход','Нижний ряд'].includes(p.zone)),[0,-1,0],[19,47,251,130],{labels:true});

const seen=new Set();
for(const item of shell){
 if(seen.has(item.type))continue;
 seen.add(item.type);
 heading('Модуль '+item.type,item.zone==='Козырёк'?'стр. 59–69':item.zone==='Вход'?'стр. 31–58':'стр. 15–30');
 const n=norm(item.p),edge=unit(sub(item.p[1],item.p[0]));
 view([item],n,[16,55,132,108]);
 view([item],unit(add(n,add(mul(edge,.5),mul(cross(n,edge),.78)))),[174,47,98,57]);
 const to=basis(n),map=fit(item.p.map(to),[16,55,132,108]);
 pairs(item.p).forEach(([a,b],i)=>{
  const [x,y]=map(to(mean([a,b])));
  text(i+1,x,y-2,8,ink,'center');
  const prev=item.p[(i+item.p.length-1)%item.p.length];
  const angle=Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(prev,a)),unit(sub(b,a))))))*180/Math.PI;
  text((i+1)+'    '+mm(dist(a,b))+' мм    '+angle.toFixed(1)+'°',184,115+i*9,10);
 });
 text('Контур по нормали',16,178,9,muted);
 text('Кромки поверхности модели',184,178,9,muted);
}
for(const type of ['А','Б','В','Г','Д']){
 const set=boards.filter(b=>b.type===type&&b.sector===boards.find(b=>b.type===type).sector).sort((a,b)=>a.row-b.row);
 heading('Доски чернового пола · '+type,'стр. 8–12');
 view(set.map(b=>polygon(type,pt(b.p),'Черновой пол')),[0,1,0],[20,42,128,140]);
 text('Ряд  /  две продольные кромки, мм',153,48,9,muted);
 set.forEach((b,i)=>{
  const [a,c,d,e]=b.p;
  text(b.row+'     '+mm(dist(a,c)*scale)+' / '+mm(dist(d,e)*scale),157+64*Math.floor(i/9),59+12*(i%9),10)
 });
 text('Ширина '+mm(.161*scale)+' мм · толщина '+mm(.027*scale)+' мм',153,178,9,muted);
}
await writeFile(resolve(out,'HD6.pdf'),Buffer.from(doc.output('arraybuffer')));
console.log('HD6:',page,'pages,',bodies.length,'parts,',scene.meshes?.length??'','placed meshes');
