// Show actual neighbours, not a regular polygon copied around the dome.
// Use only complete, unglazed modules with one shared full-length edge.
// The visible lip is a print convention. It is not a new stock dimension.
import {catalogue} from '../src/sheets.js';
import {add,sub,cross,dot,dist,mean,unit} from '../src/geometry.js';
import {center,lerp} from './project-plan-geometry.mjs';
import {chart,project,hatch,dark,ink,grey,paper} from './project-ink.mjs';

function adjacent(snapshot,system){
 const kind={hexa:'hex',tria:'triangle',zome:'diamond'}[system];
 const blanks=catalogue(snapshot).items.filter(p=>!p.glass&&p.fragments.length===1&&p.kind===kind);
 const lookup=new Map(blanks.map(p=>[p.faceKey,p]));
 const end=(p,q)=>p.fragments[0].some(v=>dist(v,q)<1e-6);
 let best;
 for(const {a,b,signature} of snapshot.edges){
  const pair=signature.split(',');
  if(pair.length!==2)continue;
  const [fixed,moving]=pair.map(k=>lookup.get(k));
  if(!fixed||!moving||fixed===moving||dot(fixed.n,moving.n)<.6)continue;
  if(![fixed,moving].every(m=>end(m,a)&&end(m,b)))continue;
  const length=dist(a,b);
  if(length<.1)continue;
  // Prefer low, upright seams in the main wall. The two blanks can have
  // the same mark, even though their installed IDs must remain distinct.
  const rank=Math.abs(a[1]-b[1])/length+.23*length-.14*(a[1]+b[1]);
  if(!best||rank>best.rank)best={fixed,moving,a,b,length,rank};
 }
 return best;
}

export function jointSheet({stats},{snapshot}){
 const pair=adjacent(snapshot,stats.system);
 if(!pair)return;
 const {fixed,moving,a,b,length}=pair;
 const pen=chart('joint',['Стык','Joint'],[
  'На площадке стыкуют уже закрытые модули. Показаны две соседние панели этой модели. Толщина борта условная, крепёж не показан.',
  'Two adjacent panels from this design arrive closed and meet edge to edge. The rim is symbolic. Fasteners are omitted.'
 ]);
 pen.sheet.joint={fixed:fixed.faceKey,moving:moving.faceKey,seam:length,marks:[fixed.group,moving.group]};
 const origin=mean([a,b]),normal=unit(add(fixed.n,moving.n)),along=unit(sub(b,a));
 const across=unit(cross(along,normal));
 const sign=dot(across,sub(mean(moving.fragments[0]),origin))>0?1:-1;
 const up=b[1]>a[1]?1:-1;
 function oblique(p){
  const q=sub(p,origin),x=sign*dot(q,across),y=up*dot(q,along),z=dot(q,normal);
  return [x+.23*y-.32*z,-.89*y+.14*x-.52*z];
 }
 const pair2d=[fixed,moving].map(m=>m.fragments[0].map(oblique));
 const {at}=project(pair2d.flat(),[130,112,740,311]);
 const screen=p=>at(oblique(p));
 const translate=([x,y],dx,dy=0)=>[x+dx,y+dy];
 const spread=[-73,73];
 function plate(p,right,installed){
  // Offset only in drawing space. The bold face outline still passes
  // through the original 3D seam endpoints after projection.
  const lip=p.map(q=>translate(q,10,16));
  for(let i=0;i<p.length;i++){
   const rim=[p.at(i-1),lip.at(i-1),lip[i],p[i]];
   pen.polygon(rim,2.1,dark,paper,'edge-band');
   hatch(rim,pen,3.8,-.52,ink,.88);
  }
  pen.polygon(p,3.8,dark,paper,installed?'installed':'closed-panel');
  const o=center(p),inset=p.map(v=>lerp(v,o,.054));
  pen.polygon(inset,1.25,ink,paper,'rebate');
  if(right)hatch(inset,pen,9,.92,grey,.71);
 }
 const points=pair2d.map(poly=>poly.map(at));
 for(const [i,p] of points.entries()){
  plate(p.map(v=>translate(v,spread[i])),i===1,false);
  plate(p.map(v=>translate(v,0,456)),i===1,true);
 }
 const ends=[a,b].map(screen);
 for(const p of ends)pen.line(spread.map(x=>translate(p,x)),1.6,ink,'alignment',[5,8]);
 const [x,y]=screen(origin);
 const nose=[x-37,y];
 pen.line([[x+37,y],nose],3,dark,'bring-together');
 pen.polygon([nose,[x-21,y-6],[x-21,y+6]],1,dark,dark);
 const seam=ends.map(v=>translate(v,0,456));
 pen.line(seam,10,paper);
 pen.line(seam,5,dark,'joint-edge');
 for(const p of seam)pen.dotAt(p,5);
 pen.tag(44,false,['На месте','In position'],[fixed.group,fixed.group]);
 pen.tag(44,true,['Следующая','Next panel'],[moving.group,moving.group]);
 const mm=Math.round(length*1000);
 pen.tag(940,true,['Общий стык','Shared edge'],[mm+' мм',mm+' mm'],seam[0][1]>seam[1][1]?seam[0]:seam[1]);
 return pen.sheet;
}
