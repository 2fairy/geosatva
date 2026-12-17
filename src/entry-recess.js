import {clip} from './room-envelope.js';

// The ordinary straight portal has a horizontal head divided at every
// intersected facet. Credit only the shallowest continuous reveal above
// the clear door width. The sidelight and the projecting canopy do not count.
export function measuredRecess(edges,cut,center,width,height){
 if(!(width>0&&height>=2)||cut.bevel)return null;
 const low=center-width/2,high=center+width/2;
 const spans=edges.filter(e=>e.side===3)
  .map(({a,b})=>a[0]<b[0]?[a,b]:[b,a]).sort(([a],[b])=>a[0]-b[0]);
 let end=low,depth=Infinity;
 for(const [a,b] of spans){
  if(b[0]<=low||a[0]>=high)continue;
  if(a[0]>end+1e-7||b[0]<=a[0])return null;
  const at=x=>-a[2]-(b[2]-a[2])*(x-a[0])/(b[0]-a[0]);
  depth=Math.min(depth,at(Math.max(low,a[0])),at(Math.min(high,b[0])));
  end=Math.max(end,b[0]);
 }
 if(end<high-1e-7||!(depth>0))return null;
 // The last two cut planes limit the depth of the connected near wall.
 // A serialisable bound keeps the fitting worker independent of Three.js.
 const back=cut.planes.at(-2)([center,0,0]);
 if(!(back>=depth))return null;
 for(const x of [low,high])for(const y of [0,2])for(const z of [-back,0]){
  if(cut.planes.some(plane=>plane([x,y,z])< -1e-7))return null;
 }
 return {width,height,depth,back};
}

// At zero layout rotation the room and the doorway share a basis, also
// after splitPair translates the local origin. Keep the standing square
// completely inside the room. Between it and the sill every low part of
// the uncut lining must belong to this opening, within its actual depth.
export function clearRecess(shell,entry,width,approach){
 const {recess,entryCells,x,z}=entry;
 if(!recess||!entryCells?.size||!(recess.width>=width&&recess.height>=2)||
    !(z-approach-recess.depth<=width/2+.65))return false;
 const l=x-width/2,r=x+width/2;
 let crossed=false;
 for(const t of shell.triangles){
  if(t.r<l||t.l>r||t.b<approach||t.a>z)continue;
  const strip=clip(clip(clip(clip(t.p,0,l,1),0,r,-1),2,approach,1),2,z,-1);
  const low=clip(strip,1,2,-1);
  if(!low.length)continue;
  if(t.virtual||!entryCells.has(t.key)||low.some(p=>z-p[2]>recess.back))return false;
  crossed=true;
 }
 return crossed;
}
