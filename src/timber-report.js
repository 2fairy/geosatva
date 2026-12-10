import {boardViews,boardGroups,projectBoard} from './board-drawing.js';
import {timberStudy,woods,materialDefaults} from './timber.js';

export function timberSheet(m,edgeIndex,settings,api){
 const {head,text,line,fmt,muted,green}=api;
 if(!m.rails?.rails?.length)return;
 const material={...materialDefaults,...settings},s=timberStudy(m,material);
 const [name,,density]=woods[material.species],base=material.species==='custom'?material.density:density;
 head('Древесина после запилов','МАТЕРИАЛ  /  ММ');
 text(name+'   ·   '+fmt(base)+' кг/м³ при 12%   ·   объём '+fmt(s.volume,4)+' м³',14,43,12);
 text('При сборке ('+fmt(material.from)+'%) ≈ '+fmt(s.mass)+' кг     /     В работе ('+fmt(material.to)+'%) ≈ '+fmt(s.serviceMass)+' кг',14,51,11);
 text(s.missing?'Неполный расчёт. Рёбер без готового тела — '+s.missing:'Учтены рейки и стойки. Обшивка, крепёж и отходы не учтены.',14,58,9,muted);
 const rails=m.rails.rails,r=rails.find(q=>q.index===edgeIndex)??rails.reduce((a,b)=>(a.remaining??Infinity)<=(b.remaining??Infinity)?a:b);
 text('Ребро № '+(r.index+1)+(r.bundle?'   /   составная арка':''),14,70,13);
 if(!r.solid.valid){text('Геометрия не построена. Длины и углы недоступны.',14,84);return}
 for(const [i,board] of boardViews(r).entries()){
  const y=76+i*31,edge=board.edge,mass=board.volume*s.density;
  line([14,y],[283,y]);
  drawBoard(board,[20,y+4,126,22],api);
  text((r.bundle?board.id+'  '+['Верх 1','Верх 2','Низ'][i]:'Рейка')+'   ·   габарит '+fmt(board.length)+' мм   ·   ≈ '+fmt(mass,2)+' кг',158,y+8,10);
  if(!edge)continue;
  text('Выделенная кромка   '+fmt(edge.length)+' мм',158,y+16,10,green);
  text('Углы на грани     А  '+fmt(edge.a)+'°      Б  '+fmt(edge.b)+'°',158,y+24,10);
 }
 text('Углы измерены на тонированной грани у выделенной кромки. Для настройки станка нужна отдельная привязка.',14,176,9,muted);
 text('Плотность ориентировочная. Изменение размеров на 1 п. п. влажности, %  ·  '+[material.kw,material.kt,material.kl].map(x=>fmt(x,3)).join(' / ')+'  (ширина, глубина, длина).',14,183,8,muted);
}

function drawBoard(board,rect,{fit,line,text,poly,muted,green}){
 const view=projectBoard(board),map=fit(board.faces.flatMap(f=>f.p.map(view.to)),rect);
 for(const face of view.faces)poly(face.q.map(map),face.marked?[211,231,222]:[239,242,239]);
 for(const [a,b] of view.lines)line(map(a),map(b),muted,.25);
 if(!view.edge)return;
 const [a,b]=view.edge.map(map);
 line(a,b,green,.65);
 text('А',a[0]-2,a[1]+1,8,green,'right');
 text('Б',b[0]+2,b[1]+1,8,green);
}

export function boardAlbum(m,material,api){
 const {doc,head,text,line,fmt,muted,green}=api;
 const groups=boardGroups(m.rails.rails),density=timberStudy(m,material).density;
 let slot=0;
 for(const {board,ids} of groups){
  doc.setFontSize(8);
  const numbers=doc.splitTextToSize('№ '+ids.join(', '),124);
  for(let first=0;first<numbers.length;first+=2){
   if(slot%6===0){
    head('Детали каркаса','РЕЙКИ  /  ММ');
    text('Номер ребра и часть сборки · габарит вдоль оси × ширина × глубина · масса одной детали при сборке.',14,40,9,muted);
    text('А и Б — внутренние углы на выделенной грани. Размеры даны после запилов. Рёбра без готового тела пропущены.',14,184,8,muted);
   }
   const x=14+(slot%2)*138,y=45+Math.floor(slot%6/2)*45;
   line([x,y],[x+130,y]);
   numbers.slice(first,first+2).forEach((s,i)=>text(s,x,y+4+i*3.3,8,green));
   drawBoard(board,[x+6,y+10,116,19],api);
   text([board.length,...board.dimensions].map(v=>fmt(v)).join(' × ')+' мм   ·   ≈ '+fmt(board.volume*density,2)+' кг',x,y+35,9);
   const e=board.edge;
   if(e)text('Кромка '+fmt(e.length)+' мм     А '+fmt(e.a)+'°     Б '+fmt(e.b)+'°',x,y+41,8.5,green);
   slot++;
  }
 }
}
