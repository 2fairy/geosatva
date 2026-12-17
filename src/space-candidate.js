import * as T from './three-runtime.js';
import {deckPlan} from './deck.js';
import {buildEntry} from './entry-preview.js';
import {buildFrame} from './model.js';
import {spaceStudy} from './space-windows.js';
import {spaceEntry} from './space-plan.js';
import {improves,measures,shapeConfig,trialEntry} from './space-search.js';

// The first pass ranks profiles against the original portal. Rebuild the actual
// door, canopy and window exclusions before presenting an applicable option.
export function checkProfile({config,entry,settings,base},candidate,accessories){
 const next=shapeConfig(config,candidate.skirt),model=buildFrame(next);
 const material=new T.MeshBasicMaterial();
 const materials=Object.fromEntries(['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,material]));
 let door;
 try{
  door=buildEntry(deckPlan(model,accessories?.deck),accessories,materials,model.faces,model);
  if(entry.width!=null&&(!door?.userData.portal||accessories?.canopy&&!door.userData.canopyFits))return;
  const trial=trialEntry(model,entry,config);
  const actual={...spaceEntry({entryPreview:door,glassCells:trial.glass}),manual:!!trial.manual};
  const p=spaceStudy(model,{...settings,seed:candidate.seed},actual);
  if(!p.best)return;
  const choices=p.variants.map(c=>measures(p,c)).filter(q=>improves(q,base)).sort((a,b)=>b.use-a.use);
  if(choices.length)return {...choices[0],skirt:candidate.skirt,skin:model.area};
 }finally{
  for(const node of [door,door?.userData.portal])node?.traverse(o=>o.geometry?.dispose());
  material.dispose();
 }
}
