// Vector version of icon.svg. Drawing the mark here keeps the album
// printable even when the editor is offline or the scene is unavailable.
export function reportMark(doc){
 const olive=[161,156,66],ink=[20,21,16];
 const x=14,y=8.6,k=.012;
 doc.setFillColor(...olive);
 doc.circle(x+234*k,y+233.5*k,231.5*k,'F');
 const polygon=(points,colour)=>{
  doc.setFillColor(...colour);
  doc.lines(points.slice(1).map(([a,b],i)=>[(a-points[i][0])*k,(b-points[i][1])*k]),
   x+points[0][0]*k,y+points[0][1]*k,[1,1],'F',true);
 };
 polygon([[234,48],[419,158],[419,376],[234,487],[49,376],[49,158]],ink);
 polygon([[234,129.5],[106.5,352],[361.5,352]],[255,255,255]);
}

// A section can emit zero pages (no glazing or entrance), one or hundreds.
// Delay committing the destination until the first actual page of that section.
export function reportGuide({doc,text,line,ink,muted}){
 const colour=[101,98,31],sections=[];
 const targets=new Map(),references=[];
 let pending='';
 return {
  section(name){pending=name},
  page(number){
   if(pending)sections.push({name:pending,start:number});
   pending='';
  },
  panel(label){targets.set(label,doc.getCurrentPageInfo().pageNumber)},
  reference(label,x,y,w,h){
   references.push({label,page:doc.getCurrentPageInfo().pageNumber,x,y,w,h});
  },
  complete(count){
   for(const {page,label,x,y,w,h} of references){
    const target=targets.get(label);
    if(!target)continue;
    doc.setPage(page);
    doc.link(x,y,w,h,{pageNumber:target,magFactor:'Fit'});
   }
   doc.setPage(2);
   text('Выберите раздел, чтобы перейти к чертежам. Номера справа пригодятся для печати.',14,45,10,muted);
   const rows=Math.ceil(sections.length/2);
   sections.forEach(({name,start},i)=>{
    const end=start===1?1:(sections[i+1]?.start??count+1)-1;
    const x=i<rows?14:154,y=61+i%rows*Math.min(15,116/Math.max(1,rows-1));
    text(name,x,y,11,ink);
    text(start===end?String(start):start+'–'+end,x+129,y,10,colour,'right');
    line([x,y+4],[x+129,y+4]);
    doc.link(x,y-7,129,11,{pageNumber:start,magFactor:'Fit'});
   });
   for(let p=1;p<=count;p++){
    if(p===2)continue;
    doc.setPage(p);
    text('К содержанию  ·  2',283,13,9,colour,'right');
    doc.link(248,7,35,10,{pageNumber:2,magFactor:'Fit'});
   }
  }
 };
}
