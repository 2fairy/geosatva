import {retryAsset} from './asset-retry.js';

// Only request a missing layout when the shell can show a local flue.
// The route, including the selected panel, always comes from spaceStudy.
export function wantsOutlet(stage,settings){
 const model=stage?.model;
 return !!(stage?.filled&&!stage.planning&&!stage.previewingSite&&
  (!stage.walkKind||stage.walkKind==='dome')&&model?.system==='hexa'&&
  model.parts.length<=2&&model.strictPanels?.complete!==false&&
  settings.cover==='panels'&&settings.purpose==='home'&&
  (settings.boiler==='gas'||settings.boiler==='wood'));
}

let stack;
export function syncOutlet(stage,plan){
 const {group,model,entryPreview,shellOutlet:old}=stage,flue=plan?.best?.flue;
 const allowed=()=>flue&&group&&wantsOutlet(stage,plan.settings)&&
  !stage.glassCells?.has(flue.key)&&!stage.entryCells?.has(flue.key)&&
  !plan.windows?.cells?.has(flue.key)&&!plan.glass?.has(flue.key);
 if(!allowed()){old?.dispose();return}
 const style=plan.settings.style;
 if(old?.group===group&&old.model===model&&old.entryPreview===entryPreview&&old.flue===flue&&old.style===style)return old.ready;
 old?.dispose();
 const slot=stage.shellOutlet={group,model,entryPreview,flue,style,dispose,clip};
 const materials=new Set();
 let root;
 function clip(planes){
  for(const m of materials){
   m.clippingPlanes=planes;m.clipShadows=!!planes;m.needsUpdate=true;
  }
 }
 function dispose(){
  if(stage.shellOutlet===slot)stage.shellOutlet=null;
  if(!root)return;
  root.removeFromParent();
  root.traverse(o=>o.geometry?.dispose());
  for(const m of materials)m.dispose();
  materials.clear();root=null;
  stage.r.shadowMap.needsUpdate=true;
 }
 function mount(){
  if(stage.shellOutlet!==slot||stage.group!==group||stage.model!==model||
     stage.entryPreview!==entryPreview||!allowed()){dispose();return false}
  root=stack(plan,{outsideOnly:true});
  // Match spaceHome's transform, including a translated or rotated room.
  const [ox,oz]=plan.shell.world(0,0),[x,z]=plan.shell.world(1,0);
  root.position.set(ox,0,oz);root.rotation.y=Math.atan2(oz-z,x-ox);
  root.traverse(o=>{if(o.material)materials.add(o.material)});
  if(stage.cutaway)clip([stage.sectionPlane]);
  group.add(root);root.updateMatrixWorld(true);
  stage.r.shadowMap.needsUpdate=true;
  return true;
 }
 if(stack){mount();return}
 slot.ready=retryAsset(()=>import('./space-stack.js')).then(module=>{
  stack=module.spaceStack;
  if(mount())stage.draw();
 }).catch(error=>{
  if(stage.shellOutlet!==slot)return;
  dispose();console.warn('Не удалось показать наружный канал.',error);
 });
 return slot.ready;
}
