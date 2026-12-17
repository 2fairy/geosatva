// Canonical coordinate u = sign * x, the cabinet fronts always face +z.
// This file is also used by the search worker, without a Three.js dependency.
export const cheek=.018;
export function counterRun(c){
 const facing=([l,r])=>c.sign===-1?[-r,-l]:[l,r];
 const [l,r]=facing(c.kitchen);
 // A forward L blocks access to its inside corner. A rear return does not.
 const start=c.wing&&!c.returning?facing(c.wing)[1]:l;
 const free=r-start-2*cheek;
 const bowl=free<1.53?.44:.52;
 const plate=free-.052-.59-bowl-.064<.60-1e-8?.305:.59;
 const hob=start+cheek+.052+plate/2;
 const sink=r-cheek-.064-bowl/2;
 const prep=Math.max(0,sink-bowl/2-hob-plate/2);
 return {l,r,start,bowl,plate,hob,sink,prep};
}
export const kitchenPrep=c=>counterRun(c).prep;

// A 600 mm cold module occupies only the clear section between cutouts.
// 134 L is the same planning allowance as in space-resources, not a SKU.
export function bottomFridge(c){
 if(!c?.kitchen)return null;
 const {hob,plate,sink,bowl,prep}=counterRun(c);
 if(prep<.60-1e-8)return null;
 const s=c.sign===-1?-1:1,z=c.kitchen[2];
 const first=hob+plate/2+.30,last=sink-bowl/2-.30;
 const blocked=[...(c.occupied??[]),c.stove?.clear,c.sofaBed].filter(Boolean);
 for(const u of [(first+last)/2,last,first]){
  const x=s*u,box=[x-.30,x+.30,z,z+.60];
  const clear=[x-.30,x+.30,z+.60,z+1.21];
  if(blocked.some(([l,r,a,b])=>l<clear[1]-1e-6&&r>clear[0]+1e-6&&a<clear[3]-1e-6&&b>clear[2]+1e-6))continue;
  return {box,clear,litres:134};
 }
 return null;
}
