import {searchSpaces,profileTrials} from './space-search.js';
self.onmessage=async({data})=>{
 try{
  const {profiles,...result}=searchSpaces(data,(done,total)=>self.postMessage({done,total}));
  // Only proposals that improve the measured room justify loading the
  // portal geometry. Its final refit must remain off the UI thread too.
  if(profiles.length){
   const candidates=profileTrials(profiles);
   const total=candidates.length;
   self.postMessage({checking:true,done:0,total});
   const {checkProfile}=await import('./space-candidate.js');
   for(const [index,candidate] of candidates.entries()){
    try{result.shell=checkProfile(data,candidate,data.accessories??data.config.accessories)}
    catch(error){if(!(error instanceof RangeError))throw error}
    if(result.shell)break;
    self.postMessage({checking:true,done:index+1,total});
   }
  }
  self.postMessage({result});
 }catch(error){self.postMessage({error:String(error)})}
};
