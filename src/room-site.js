// The diagram is modelled in the entry frame. Rotate its survey camera
// into the real plot, including the offset of a second dome or a levelled
// tent. Never change the actual editor orbit or the stored cutaway pose.
export function alignSurvey(target,source,angle,x,y,z){
 target.copy(source,false);
 const up=source.up;
 target.position.applyAxisAngle(up,angle);
 target.position.x+=x;target.position.y+=y;target.position.z+=z;
 target.rotateOnWorldAxis(up,angle);
 target.updateMatrixWorld();
 return target;
}

// Draw the actual site once, then the open assembly over it. The deck
// stays under the floor, but the exterior wall would occlude the cut.
export function showSiteBase(stage,paint){
 const {group,deck,entryPreview,furniturePreview}=stage;
 const hide=group?.visible?[...group.children.filter(o=>o!==deck),entryPreview,furniturePreview].filter(o=>o?.visible):[];
 try{
  for(const node of hide)node.visible=false;
  return paint();
 }finally{
  for(const node of hide)node.visible=true;
 }
}
