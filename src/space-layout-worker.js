import {spaceStudy} from './space-windows.js';
import {withCapacity} from './space-capacity.js';
import {packStudy} from './space-transfer.js';

self.onmessage=({data})=>{
 try{
  if(data.plants){
   import('./kasane-batch.js').then(({bakePlants})=>{
    const {result,transfer}=bakePlants(data.plants);
    self.postMessage({result},transfer);
   }).catch(error=>self.postMessage({error:String(error)}));
   return;
  }
  const {model,settings,entry}=data;
  self.postMessage({result:packStudy(withCapacity(spaceStudy(model,settings,entry)))});
 }catch(error){self.postMessage({error:String(error)})}
};
