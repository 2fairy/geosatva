import {cross,dot,sub,unit} from './geometry.js';

// Dimension the perimeter in the blank's own plane. Keep all pieces of a
// split blank in one coordinate system so their positions are recoverable.
export function entrySheetDrawings(opening,api){
 const {head,text,line,poly,fit,fmt,ink,muted,green,paper}=api;
 const {panels,lining}=opening;
 for(const [title,blanks,parts] of [
  ['Наружные панели',panels.grossReveals,panels.reveals],
  ['Внутренняя обшивка',lining.blanks,lining.parts]
 ]){
  const cards=[];
  for(const blank of blanks){
   const pieces=parts.filter(p=>(p.module??p.kind)===blank.kind);
   const [a,b,c]=blank.triangles[0].points,n=unit(cross(sub(b,a),sub(c,a)));
   const edge=blank.edges.reduce((e,f)=>e.length>f.length?e:f);
   const u=unit(sub(edge.b,edge.a)),v=cross(n,u);
   const x=p=>dot(p,u),y=p=>dot(p,v);
   const corners=blank.edges.flatMap(e=>[e.a,e.b]);
   const lo=f=>Math.min(...corners.map(f)),hi=f=>Math.max(...corners.map(f));
   const x0=lo(x),y0=lo(y),to=p=>[1000*(x(p)-x0),1000*(y(p)-y0)];
   const size=fmt((hi(x)-x0)*1000)+' × '+fmt((hi(y)-y0)*1000);
   const rows=pieces.flatMap(p=>p.edges.map((e,i)=>({p,e,i})));
   for(let start=0;start<Math.max(1,rows.length);start+=11){
    cards.push((top)=>{
     const map=fit(corners.map(to),[20,top+14,105,43]),at=p=>map(to(p));
     text(blank.kind,15,top,11,ink);
     text(size+' мм   /   '+fmt(blank.area,4)+' м² до подрезки',15,top+6,8,muted);
     for(const t of blank.triangles)poly(t.points.map(at),paper);
     for(const {a,b} of blank.edges)line(at(a),at(b),muted,.22);
     for(const p of pieces){
      for(const t of p.triangles)poly(t.points.map(at),[211,232,220]);
      for(const e of p.edges)line(at(e.a),at(e.b),green,.34);
     }
     const cols=[138,158,174,197,221,248];
     const row=(values,y,color)=>values.forEach((s,j)=>text(s,cols[j],y,8,color));
     row(['Марка','Узел','X','Y','Ребро','Лист, м²'],top,muted);
     const used=[];
     rows.slice(start,start+11).forEach(({p,e,i},j)=>{
      const [x,y]=to(e.a),[px,py]=at(e.a);
      row([p.mark,i+1,fmt(x,2),fmt(y,2),fmt(e.length*1000,2),i?'':fmt(p.area,5)],top+6+j*4.8,ink);
      const direction=Math.atan2(py-top-35,px-72);
      for(const delta of [0,.9,-.9,1.8,-1.8,Math.PI]){
       const x=px+5*Math.cos(direction+delta),y=py+5*Math.sin(direction+delta);
       if(used.some(([a,b])=>Math.abs(a-x)<7&&Math.abs(b-y)<3.6))continue;
       line([px,py],[(px+x)/2,(py+y)/2],green,.16);
       text(i?i+1:p.mark,x,y+.8,7,green,'center');
       used.push([x,y]);break;
      }
     });
     if(!rows.length)text('Лист полностью перекрыт каркасом',138,top+8,9,muted);
     text('После подрезки   '+pieces.length+' шт.   /   '+fmt(pieces.reduce((s,p)=>s+p.area,0),5)+' м²',15,top+62,8,green);
    });
   }
  }
  for(let i=0;i<cards.length;i+=2){
   head(title+' · контуры деталей','ВХОД  /  HD6  /  ММ');
   cards[i](43);
   line([14,111],[283,111]);
   cards[i+1]?.(119);
   text('Начало координат внизу слева. Ребро ведёт к следующему узлу. Зелёным показан остаток. Припуски и крепёж уточнить до раскроя.',14,187,8,muted);
  }
 }
}
