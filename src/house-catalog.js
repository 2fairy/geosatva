import {volumeDesign,volumeSteps,modelCode,seriesStep} from './volume-series.js';
import {makeDesign,designs,adaptGallerySystem} from './gallery.js';
import {hd6Size,referenceShell,hd6Limits,panelLimit} from './house-shell.js';
import {areaSetting} from './modular-shell.js';
import {preset,layout} from './composition.js';
import {alignCompound} from './strict-compound.js';

const reference=referenceShell(hd6Size);
export {hd6Limits,panelLimit};
export function collection(system='hexa'){
 const rows=volumeSteps.map(step=>{
  const code=modelCode(system,step);
  return [code.toLowerCase(),code,step];
 });
 if(system==='hexa')rows.push(['gallery11','HD6 L',null],['twins','HD6 Duo',null]);
 return rows;
}
export function catalogDesign(id,system='hexa',savedRoot){
 const step=collection(system).find(row=>row[0]===id)?.[2];
 if(step)return volumeDesign(system,step);
 if(!designs.some(d=>d[0]===id))return volumeDesign(system,4);
 if(system==='hexa'&&id==='twins'){
  // Two identical shells meet at a shared column of original HD6 vertices.
  const c=preset('row',2,true);
  for(const n of c.nodes)Object.assign(n,hd6Size);
  c.nodes[0].residential=true;
  const reach=Math.max(...reference.floor.map(p=>p[0]));
  const seam=reference.faces.flatMap(f=>f.p).find(p=>Math.abs(p[0]-2.52619)<1e-5)[0];
  c.nodes[1].depth=2*(reach-seam);
  return {...c,system,design:id,productionGrid:true,hd6Pair:true,strictPanels:true,autoSkirt:true,skirtHeight:.403,
   accessories:makeDesign('hd6').accessories};
 }
 const c=makeDesign(id,system,savedRoot);
 c.productionGrid=true;
 if(c.nodes.length===1&&system==='hexa'){
  c.maxCellArea=panelLimit;
 }
 return c;
}

// A raised house needs access even without a wraparound deck. Only full
// templates supply outdoor choices. Fitting a room keeps the user's site.
function withAccess(design,family=false,outdoor){
 if(!design?.accessories)return design;
 const accessories={...design.accessories,approach:'stairs',...outdoor};
 // On the HD6 pair the shared seam is not a suitable jamb. Select the
 // adjacent whole bay with a shallow reveal and the two balanced sidelights.
 if(family)Object.assign(accessories,{position:.9,openingWidth:1.1,openingHeight:2.1,canopyWidth:1.56,canopyRun:.48});
 return {...design,accessories};
}
export function exampleDesign({id,system,settings,outdoor}){
 const design=catalogDesign(id,system);
 return (settings.cover??'panels')==='panels'
  ?withAccess(design,id==='twins'&&settings.second==='kids',outdoor):design;
}

// Compound layouts have their own fitted seam grids. The single-dome
// production grid can insert short, unusable ribs at those junctions.
const compoundLinks=new Map([['tria-wings',['wings','tria']],['zome-duet',['duet','zome']]]);
export function linkedShape(key){
 const compound=compoundLinks.get(key);
 if(compound){
  const c=makeDesign(...compound);
  c.accessories=makeDesign('hd6').accessories;
  return withAccess(c);
 }
 const system=['tria','zome'].find(s=>collection(s).some(([id])=>id===key));
 return system?withAccess(catalogDesign(key,system)):null;
}

export const gridLimit=c=>c.productionGrid&&c.maxCellArea==null?panelLimit:areaSetting(c.maxCellArea);
export function switchCollection(c,system){
 const step=seriesStep(c);
 if(step)return {...volumeDesign(system,step),accessories:c.accessories,stock:c.stock,glassBySystem:c.glassBySystem,serviceHeight:c.serviceHeight,autoSkirt:c.autoSkirt};
 const previous=c.system??'hexa';
 const source=designs.some(([id])=>id===c.design)&&(c.productionGrid?catalogDesign:makeDesign)(c.design,previous,c.nodes[0]);
 if(source&&previous==='hexa'&&c.nodes.some(n=>n.compoundAligned))alignCompound(source,layout(source));
 const standard=source&&c.design===source.design&&c.nodes.length===source.nodes.length&&
  c.maxCellArea===source.maxCellArea&&c.skirtHeight===source.skirtHeight&&!c.cutHeight&&!c.customGrid&&
  c.nodes.every((n,i)=>['id','w','l','h','depth','offset','bearing','dir','reflectFrom','extendMiddle','systemMiddle','triaProfile','fittedArches','frontBay','fixedYaw','parent','parentFace','childFace','shiftX','shiftZ','fitGrid','roofSlope','fixedMirror'].every(k=>n[k]===source.nodes[i][k]));
 if(!standard){
  adaptGallerySystem(c,system);
  if(!collection(system).some(d=>d[0]===c.design))delete c.design;
  if(c.productionGrid&&c.nodes.length===1&&!c.customGrid){
   if(system==='hexa')c.maxCellArea=panelLimit;
   else delete c.maxCellArea;
  }
  return c;
 }
 // A gallery project can be opened from the landing page even if it is
 // not a stock size in the compact shape picker. Keep its actual plan.
 let next;
 if(c.design==='wings'||c.design==='duet')next=makeDesign(c.design,system);
 else if(c.design==='gallery11'||collection(system).some(d=>d[0]===c.design))next=catalogDesign(c.design,system);
 else next=volumeDesign(system,4);
 const accessories={...next.accessories,...c.accessories};
 if(c.accessories?.openingWidth===source.accessories?.openingWidth){
  if(next.accessories?.openingWidth==null)delete accessories.openingWidth;
  else accessories.openingWidth=next.accessories.openingWidth;
 }
 return {...next,accessories,stock:c.stock,glassBySystem:c.glassBySystem,serviceHeight:c.serviceHeight,autoSkirt:c.autoSkirt};
}
