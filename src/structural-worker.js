import {pinnedMechanisms} from './structural-rigidity.js';
import {sizeStructure,analyseStructure} from './structural-analysis.js';
import {structuralModel} from './structural-model.js';
import {buildFrame} from './model.js';
self.onmessage=({data})=>{
 try{
  const result=sizeStructure(data.model,data.settings),next=result.recommended;
  if(next&&next.depth>data.model.stock.depth){
   // Rotated sections and bevel compensation can change with stock depth.
   // Rebuild every accepted candidate; continue if the first estimate fails.
   result.recommended=null;
   for(const depth of [next.depth,...[60,75,95,120,145,170,195,220,245,270,300].filter(d=>d>next.depth)]){
    const config={...data.config,stock:{...data.config.stock,depth}};
    const verified=structuralModel(buildFrame(config),config);
    const actual=analyseStructure(verified,data.settings,verified.stock.depth,false);
    if(actual.ok&&actual.utilisation<=1){result.recommended=actual;break}
   }
   if(!result.recommended)result.candidateIssue='candidate-geometry';
  }
  result.pinned=pinnedMechanisms(data.model);
  self.postMessage(result);
 }catch(error){self.postMessage({current:{ok:false,issues:['solver-error'],error:String(error)},recommended:null})}
};
