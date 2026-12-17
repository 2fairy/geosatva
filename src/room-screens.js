import {privacyPlan,privacyTouch,privacySweep,privacyHandles} from './space-privacy-plan.js';

// Plans are transferred to the main thread once. Keep the pure layout
// available to walking, the camera picker and the model assembly alike.
const screens=new WeakMap();
export function roomScreens(plan){
 const prior=screens.get(plan);
 if(prior&&prior.best===plan.best)return prior.layout;
 const layout=plan.best?.activity?{}:privacyPlan(plan);
 screens.set(plan,{best:plan.best,layout});
 return layout;
}
export function screensClear(layout,x,z,state,radius,feet=0){
 for(const key of ['partition','sleep']){
  const item=layout[key];
  if(!item)continue;
  const amount=key==='sleep'?+!!state.shade:+!!state.partition;
  if(state.sliding===key?privacySweep(item,0,1,x,z,feet,radius):
   privacyTouch(item,amount,x,z,feet,radius))return false;
 }
 return true;
}
export function screenTargets(layout,state){
 const keys=[];
 for(const item of Object.values(layout)){
  const divider=item.key==='partition',key=divider?'partition':'shade';
  const amount=+!!state[key];
  for(const [x,y,z] of privacyHandles(item,amount)){
   const box=[x-.127,x+.127,z-.127,z+.127];
   keys.push({key,box,lo:y-.38,hi:y+.38,item,
    on:divider?['Закрыть перегородку','Close partition']:['Отделить спальню','Screen bed'],
    off:divider?['Открыть перегородку','Open partition']:['Открыть спальню','Open bedroom']});
  }
 }
 return keys;
}
export function jointView(item){
 if(!item)return;
 const {origin:[x,z],axis:[a,b]}=item.runs[0];
 return {eye:[x-b*1.6,1.52,z+a*1.6],target:[x,1.17,z],fov:84};
}
