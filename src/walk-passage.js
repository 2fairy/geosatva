// Use the same cut polygons as the built frame. Slicing the original envelope
// leaves an invisible wall across the door, especially on inclined facades.
export function walkPassage(stage,eye,clear,walkBounds){
 const {entryPreview,drawnFrame}=stage;
 const opening=drawnFrame?.opening,data=entryPreview?.userData;
 if(!opening||!data||(!data.swing&&data.leaf!=='open'))return clear;
 const faces=drawnFrame.faces.slice();
 for(const skin of opening.skins)for(const p of skin)faces.push({p});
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
  if(Math.abs(x)>69||Math.abs(z)>69||stage.clearing?.setting?.blocked(x,z)||!fixed(x,z))return false;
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
