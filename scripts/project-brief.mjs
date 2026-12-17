// The overview and its downloads share the very same projectSource.
// Keep both original JPEG streams intact, with geometry in the accompanying drawings.
import {rooms,roomPath} from '../src/house-stories.js';
import {readFile} from 'node:fs/promises';
import {pdfTools} from '../src/pdf-runtime.js';
import {reportMark} from '../src/pdf-guide.js';
import {deckTop} from '../src/space-zones.js';

const root='https://2fairy.github.io/geosatva/projects/';
const ink='#141510',subtle='#5c5e54',olive='#686722',rule='#cbcbbf';
const finite=Number.isFinite;
const number=(n,d=1)=>n.toFixed(d).replace('.',',');
const measure=(n,unit,d=1)=>finite(n)?number(n,d)+' '+unit:null;
const dimensions=(values,precision=3)=>values.every(finite)?values.map(v=>number(v,precision)).join(' × ')+' м':null;
// Some catalogue JPEGs start with a COM segment and put their Huffman
// table (FFC4) before the frame. The pinned jsPDF mistakes it for an SOF
// marker. Read the actual frame header, leaving the image bytes unchanged.
function jpegFrame(data){
 const word=i=>data[i]*256+data[i+1];
 if(word(0)!==0xffd8)throw Error('Для паспорта требуется JPEG');
 for(let i=2;i+8<data.length&&data[i]===255;){
  while(data[i]===255)i++;
  const marker=data[i++],len=word(i);
  if(len<2||i+len>data.length||marker===0xda||marker===0xd9)break;
  if(marker>=0xc0&&marker<=0xc2&&len>=8){
   const height=word(i+3),width=word(i+5),components=data[i+7];
   const colorSpace={1:'DeviceGray',3:'DeviceRGB',4:'DeviceCMYK'}[components];
   if(width&&height&&colorSpace&&data[i+2]===8)return {width,height,colorSpace};
   break;
  }
  i+=len;
 }
 throw Error('Не удалось определить размеры JPEG для паспорта');
}
let display;
export async function projectPaper(){
 const [PDF]=await pdfTools();
 display??=readFile(new URL('../assets/manrope-variable.ttf',import.meta.url),'base64');
 const doc=new PDF({orientation:'landscape',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true,precision:4});
 doc.addFileToVFS('Manrope.ttf',await display);
 doc.addFont('Manrope.ttf','Manrope','normal');
 doc.setFont('Manrope','normal');
  function text(value,x,y,pt,{colour=ink,max=Infinity,right=false,tracking=0}={}){
  doc.setFontSize(pt);
  const gap=tracking*(value.length-1);
  const natural=doc.getTextWidth(value);
  if(natural+gap>max)doc.setFontSize(pt*(max-gap)/natural);
  const w=doc.getTextWidth(value)+gap,start=right?x-w:x;
  doc.setCharSpace(tracking);
  doc.setTextColor(colour);
  doc.setDrawColor(colour);
  doc.setLineWidth(doc.getFontSize()*25.4/72*(pt>=15?.036:.024));
  doc.text(value,start,y,{renderingMode:'fillThenStroke'});
  doc.setCharSpace(0);
  return w;
 }
 function line(x,end,y,colour=rule,w=.15){
  doc.setDrawColor(colour);doc.setLineWidth(w);doc.line(x,y,end,y);
 }
 function image(bytes,x,y,w,h){
  const frame=jpegFrame(bytes),{width,height}=frame;
  const k=Math.min(w/width,h/height),u=k*width,v=k*height;
  // Limit the metadata correction to this document and this one insertion.
  const parse=doc.processJPEG;
  doc.processJPEG=(...args)=>({...parse.apply(doc,args),...frame});
  try{doc.addImage(bytes,'JPEG',x+(w-u)/2,y+(h-v)/2,u,v)}
  finally{doc.processJPEG=parse}
 }
 function metric([label,value],x,y,w,big=false){
  if(!value)return;
  text(label,x,y,8.35,{colour:subtle,max:w});
  text(value,x-.17,y+(big?8.6:8),big?16.8:15.5,{max:w});
 }
 return {doc,text,line,image,metric};
}

function overview({item,stats:s,plan}){
 const source=s.beforeOpening?'Объём до выреза входа':'Объём под сводом';
 const result=[
  ['Площадь основания',measure(s.floorArea,'м²')],
  [source,measure(s.volume,'м³')]
 ];
 if(item.example!=null&&s.purpose==='pool'&&finite(s.waterDepth)&&finite(s.waterLitres)){
  return result.concat([['Глубина воды',measure(s.waterDepth,'м',2)],['Объём воды',measure(s.waterLitres/1000,'м³')]]);
 }
 result.push(['Площадь при высоте ≥ '+number(s.standingHeight)+' м',measure(s.standingArea,'м²')]);
 const shells=['Купола',String(s.parts)];
 // Shape studies may have a solver seed for glazing. Its household and
 // fittings do not belong to the catalogue and must never leak onto a sheet.
 if(item.example==null)result.push(shells);
 else if(s.purpose==='home'&&s.places){
  result.push(['Спальных мест · с гостевыми',s.places+' / '+(s.capacity??s.places)]);
 }
 else if(plan?.canopy){
  const {lo,hi,top}=plan.canopy;
  result.push(['Ширина и высота полога',dimensions([hi-lo,top],2)]);
 }else if(s.hasLayout&&plan?.best?.upper){
  result.push(['Отметка антресоли','+'+measure(deckTop,'м',2)]);
 }else if(s.hasLayout&&s.gardenIslands>0)result.push(['Островки растений',String(s.gardenIslands)]);
 else if(plan?.opening)result.push(['Вход в свету',dimensions([plan.opening.width,plan.opening.height])]);
 else result.push(shells);
 return result;
}
function materials(s){
 if(s.cover!=='panels')return [
  ['Рёбра с проёмом · '+s.ribCount+' шт.',measure(s.ribLength,'м')],
  [(s.cover==='film'?'Плёнка':'Ткань')+' с пологом',measure(s.coverArea,'м²')],
  ['Площадь полога',measure(s.flapArea,'м²',2)],
  ['Молния по контуру',measure(s.zipLength,'м',2)]
 ];
 const rows=[
  ['Рёбра · '+s.ribCount+' шт.',measure(s.ribLength,'м')],
  ['Древесина каркаса',s.missingBodies?'Неполные данные':measure(s.timberVolume,'м³',3)],
  ['Площадь оболочки',measure(s.coverArea,'м²')],
  ['Глухие кассеты · '+s.opaqueCount+' шт.',measure(s.opaqueArea,'м²')]
 ];
 if(s.glassCount>0)rows.push(['Оконные кассеты · '+s.glassCount+' шт.',measure(s.glassArea,'м²')]);
 return rows;
}
function notes(s){
 const scope=s.cover!=='panels'?'Площадь покрытия включает полог. Запас на швы и раскрой не учтён.':
  (s.daylight?.count?'Стекло без рам — '+measure(s.daylight.area,'м²')+'. ':'')+
  (s.missingBodies?'Для части рёбер нет объёмов.':'Объём древесины дан по деталям без запаса на раскрой.');
 return [scope,s.purpose==='pool'?'Для бассейна отдельно рассчитывают основание, несущие конструкции и осушение воздуха.':
  'Габариты указаны без террасы. Каркас и основание требуют отдельного расчёта.'];
}
function links({doc,text,line},item){
 const key=item.shape??('example-'+item.example);
 const files=root+'files/'+encodeURIComponent(key)+'/';
 const list=[['Проект',root+roomPath(item.id)],['Чертежи',files+'frame.pdf'],['Схемы',files+'systems.pdf']];
 if(item.example!=null)list.push([item.example===9?'Схема тента':'Планировка',files+'interior.pdf']);
 let x=283;
 for(const [label,url] of list.reverse()){
  const w=text(label,x,197,8.8,{right:true,colour:olive});
  line(x-w,x,198.45,olive,.22);
  doc.link(x-w-1.3,192.3,w+2.6,7.8,{url});
  x-=w+7.5;
 }
}

export async function briefPdf(source,{photo,exterior}){
 const {item,stats:s}=source;
 const sheet=await projectPaper(),{doc,text,line,image,metric}=sheet;
 doc.setProperties({title:'Геосатва · '+item.title[0],author:'Геосатва',subject:'Паспорт проекта · '+item.code});
 reportMark(doc);
 text('ГЕОСАТВА',23.3,12.58,9.3,{tracking:.31});
 text('ПАСПОРТ ПРОЕКТА',183.5,12.55,7.65,{tracking:.31,colour:olive,right:true});
 text(item.code,283,12.55,9.3,{right:true,colour:olive});
 text(rooms[item.id]?.[0]??item.title[0],13.45,29.3,26.5,{max:169.5});
 image(photo,14,36.2,169.5,113);
 image(exterior,193.5,18.3,89.5,67.125);
 if(s.publicWC){
  const dims=dimensions([s.publicWC.width,s.publicWC.depth],2);
  const niche=s.publicWC.serviceArea?' Ниша вдоль стены '+measure(s.publicWC.serviceArea,'м²',2)+'.':'';
  text('Санузел с раковиной '+dims+'. Проём '+Math.round(s.publicWC.door*100)+' см.'+niche,14,154.6,8.35,{max:169.5,colour:subtle});
 }else if(s.wcStatus==='no-fit')text('В этой планировке нет места для отдельного санузла с проходом.',14,154.6,8.35,{colour:subtle});
 else if(s.separateBath&&s.netSize)text('Раздельные душ и туалет. Сетка на антресоли '+dimensions(s.netSize,2)+'.',14,154.6,8.35,{colour:subtle});
 const right=195,across=241;
 metric(['Ширина × длина × высота оболочки',dimensions([s.width,s.depth,s.height])],right,93.2,88,true);
 const data=overview(source);
 data.forEach((v,i)=>metric(v,i%2?across:right,115+Math.floor(i/2)*21.5,42));
 line(14,283,161.8);
 const rows=materials(s),pitch=272/rows.length;
 rows.forEach((v,i)=>metric(v,14+i*pitch,170.6,pitch-4));
 const [scope,engineering]=notes(s);
 text(scope,14,193.9,7.85,{max:174,colour:subtle});
 text(engineering,14,199,7.85,{max:174,colour:subtle});
 links(sheet,item);
 return new Uint8Array(doc.output('arraybuffer'));
}
