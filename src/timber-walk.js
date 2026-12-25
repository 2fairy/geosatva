import {walkBounds} from './interior-view.js';
import {surfaces} from './timber-checks.js';
import {layerOf} from './timber-mesh.js';

function contains(poly,x,z){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[i],[c,d]=poly[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}

// Walk one real floor at a time. A void, stair well or the inaccessible
// outside of the roof must never become part of the walking surface.
export function timberWalk(model,level,interior){
 const l=model.levels,y=level==='upper'&&l.closedRoof?l.roof:l.floor;
 const upper=y===l.roof&&l.closedRoof;
 const floor=model.panels.filter(f=>['deck','floor'].includes(f.kind)&&f.p.every(p=>Math.abs(p[1]-y)<.004))
  .map(f=>f.p.map(([x,,z])=>[x,z]));
 // 4 mm decking joints are expansion gaps, not breaks in the walking
 // surface. Keep the actual shaft and the unsupported sides excluded.
 const deck=l.sunDeck;
 const supported=(x,z)=>deck&&Math.abs(x)<deck.half&&z>=deck.back&&z<=deck.front||
  (!upper||contains(l.domeOutline,x,z))&&floor.some(p=>contains(p,x,z));
 const faces=surfaces(model).filter(({p,part})=>!part.service&&p.some(v=>v[1]>y+.075)&&p.some(v=>v[1]<y+1.81)&&
  (interior||!['linen','fabric','furniture','plant'].includes(layerOf(part))&&!part.interior))
  .map(({p})=>({p:p.map(([x,h,z])=>[x,h-y,z])}));
 const wall=walkBounds({faces},1.62),furniture=walkBounds({faces},.72);
 const room=l.room,box=interior&&room?.y===y&&room.wardrobe?.box;
 const tables=interior?room?.zones?.filter(q=>q.key==='rest'&&q.y===y)??[]:[];
 const clear=(x,z)=>{
  if(deck&&interior&&Math.abs(Math.abs(x)-(deck.half-.36))<.43&&Math.abs(z-(deck.front+deck.back)/2)<1.1)return false;
  if(tables.some(q=>Math.hypot(x-q.x,z-q.z-.48)<.515))return false;
  if(box&&x>box[0]-.24&&x<box[1]+.24&&z>box[2]-.24&&z<box[3]+.24)return false;
  return wall(x,z)&&furniture(x,z)&&supported(x,z)&&supported(x-.19,z)&&supported(x+.19,z)&&supported(x,z-.19)&&supported(x,z+.19);
 };
 const candidates=[];
 for(const {from:[x,h,z],to:[u,,v]} of l.openings){
  if(Math.abs(h-y)>.01)continue;
  for(const t of [.72,.5,.9,.25])candidates.push([x+t*(u-x),z+t*(v-z)]);
 }
 for(let r=0;r<=7;r+=.24)for(let i=0;i<24;i++)candidates.push([r*Math.sin(i*Math.PI/12),r*Math.cos(i*Math.PI/12)]);
 const start=candidates.find(([x,z])=>clear(x,z));
 if(!start)return null;
 const [x,z]=start,aim=interior&&room?.y===y?room:{x:0,z:0};
 return {pose:{x,z,eye:y+1.62,yaw:Math.atan2(x-aim.x,z-aim.z)},clear,y};
}
