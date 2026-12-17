// A portable schedule for comparing daylight openings. Every miniature
// shares one scale across the house, including subsequent sheets.
import {projectPaper} from './project-brief.mjs';
import {projectKey} from './project-models.mjs';
import {projectFiles} from './project-source.mjs';
import {reportMark} from '../src/pdf-guide.js';

const metres=n=>n.toFixed(2).replace('.',',')+' м²';
const cm=n=>n.toFixed(1).replace('.',',');
const muted='#5c5e54',ink='#141510',olive='#686722';
const perPage=16;
export async function windowPdf(source){
 const {item,stats:{daylight}}=source;
 if(!daylight?.count)return null;
 const {groups,count,area}=daylight;
 const {panelPages}=await projectFiles(source);
 const {doc,text,line}=await projectPaper();
 const pages=Math.ceil(groups.length/perPage);
 // Balance a long list over the required sheets. A four-type house
 // can use the full page for its profiles instead of one tiny row.
 const onSheet=Math.ceil(groups.length/pages);
 const cols=onSheet<=4?2:onSheet<=9?3:4;
 const rows=Math.max(2,Math.ceil(onSheet/cols)),pitch=272/cols,rise=144/rows;
 const scale=Math.min(rise/36,pitch/68),drawingWidth=22*scale;
 const k=Math.min(...groups.map(g=>Math.min(drawingWidth/g.widthCm,(rise-10)/g.heightCm)));
 const font=1+(scale-1)*.52;
 const frame='https://2fairy.github.io/geosatva/projects/files/'+projectKey(item)+'/frame.pdf#page=';
 doc.setProperties({title:'Размеры окон · '+item.code,author:'Геосатва'});
 for(let page=0;page<pages;page++){
  if(page)doc.addPage();
  reportMark(doc);
  text('ГЕОСАТВА',23.3,12.58,9.3,{tracking:.31});
  text(item.code,283,12.55,9.3,{right:true,colour:olive});
  text('Размеры окон',13.5,30,26);
  text('Окон в проекте',161,23,9,{colour:muted});
  text(String(count),161,31,16);
  text('Стекло без рам',224,23,9,{colour:muted});
  text(metres(area),224,31,16);
  const from=page*onSheet,entries=groups.slice(from,from+onSheet);
  for(let row=0;row<rows&&row*cols<entries.length;row++)line(14,283,39+row*rise);
  entries.forEach(({widthCm:w,heightCm:h,label,count,area,outlineCm},i)=>{
   const x=14+(i%cols)*pitch,y=39+Math.floor(i/cols)*rise,cy=y+rise/2;
   const start=x+drawingWidth+4*scale,max=pitch-drawingWidth-4*scale-5;
   const dest=panelPages[label];
   if(!Number.isInteger(dest)||dest<3)throw Error('Missing window drawing '+label);
   const coords=outlineCm.map(([u,v])=>[x+drawingWidth/2+(u-w/2)*k,cy+(v-h/2)*k]);
   doc.setDrawColor(ink);
   doc.setFillColor('#f0efdc');
   doc.setLineWidth(.36*font);
   const vectors=coords.slice(1).map(([u,v],j)=>[u-coords[j][0],v-coords[j][1]]);
   doc.lines(vectors,...coords[0],[1,1],'FD',true);
   text(label+'   ×   '+count+' шт.',start,cy-7.5*font,9.5*font,{colour:olive,max});
   text(cm(w)+' × '+cm(h)+' см',start,cy+.5*font,11*font,{max});
   text(metres(area)+'  ·  стр. '+dest,start,cy+8*font,8.6*font,{colour:muted,max});
   doc.link(x,y+3,pitch-4,rise-6,{url:frame+dest});
  });
  line(14,283,183);
  text('Ширина, высота и площадь указаны для видимой части одного стекла. Для заказа нужны размеры рамы и монтажные зазоры.',14,191,9,{max:236});
  text('Нажмите на окно, чтобы открыть чертёж панели. Номер страницы относится к файлу «Каркас и панели».',14,198,9,{colour:muted,max:236});
  text((page+1)+' / '+pages,283,198,9,{right:true,colour:olive});
 }
 return new Uint8Array(doc.output('arraybuffer'));
}
