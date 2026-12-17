import {coverClear} from './space-canopy.js';

const inBounds=(x,z)=>Math.abs(x)<=69&&Math.abs(z)<=69;

// Use the same cut polygons as the built frame. Slicing the original envelope
// leaves an invisible wall across the door, especially on inclined facades.
export function walkPassage(stage,eye,clear,walkBounds){
 const {entryPreview,drawnFrame}=stage;
 const frame=stage.walkKind==='frame';
 if(frame&&stage.generatedHome?.canopy){
  const plan=stage.generatedHome.study;
  return (x,z)=>inBounds(x,z)&&coverClear(plan,x,z,true);
 }
 const opening=drawnFrame?.opening,data=entryPreview?.userData;
 if(!opening||!frame&&(!data||(!data.swing&&data.leaf!=='open'))){
  const solid=clear??walkBounds(stage.model,eye);
  return frame?(x,z)=>inBounds(x,z)&&solid(x,z):solid;
 }
 const faces=drawnFrame.faces.slice();
 for(const skin of opening.skins)for(const p of skin)faces.push({p});
 if(frame){
  // Keep the portal timbers and the cut shell. No glazing or door leaf
  // exists here, and the site is replaced by a level grid.
  for(const part of opening.members)for(const p of part.surfaces)faces.push({p});
  const fixed=walkBounds({faces,postStudy:drawnFrame.postStudy},eye);
  return (x,z)=>inBounds(x,z)&&fixed(x,z);
 }
 // Fixed fillings are in world coordinates. The moving leaf is handled
 // independently so that opening the door needs no rebuild of the house.
 const moving=new Set(data.swing?.parts);
 for(const [i,part] of opening.fillings.entries()){
  if(moving.has(data.fillings[i].node))continue;
  for(const p of part.surfaces)faces.push({p});
 }
 const fixed=walkBounds({faces,postStudy:drawnFrame.postStudy},eye);
 const {swing,cut}=data;
 return (x,z)=>{
  // The clearing plane is 140 metres across and centred on the origin.
  // Reject the shell before querying every lamp and cabin on the site.
  if(!inBounds(x,z)||!fixed(x,z)||stage.clearing?.setting?.blocked(x,z))return false;
  if(!swing)return true;
  const [u,,v]=cut.local([x,0,z]);
  const {pivot,width,angle}=swing;
  const dx=u-pivot.position.x,dz=v-pivot.position.z;
  const c=Math.cos(angle),s=Math.sin(angle);
  const along=dx*c+dz*s,normal=dz*c-dx*s+.023;
  // 44 mm leaf with a hinge just outside the front face. Match the
  // 240 mm walking radius used for walls, including around the free end.
  return Math.hypot(Math.max(-along,along-width,0),Math.max(Math.abs(normal)-.022,0))>.24;
 };
}
