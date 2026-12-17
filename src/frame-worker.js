import {buildFrame} from './model.js';
import {fitJoint} from './nearest-joint.js';
import {autoTower} from './rebuild.js';
import {previewFrame} from './frame-jobs.js';
self.onmessage=({data})=>{
  if(data?.task==='preview'){
    let reply;
    try{reply=previewFrame(data,buildFrame,autoTower)}
    catch(error){reply=error instanceof RangeError?{range:error.message}:{error:String(error)}}
    // A frame containing an uncloneable value needs the local build.
    try{self.postMessage(reply)}catch{self.postMessage(null)}
    return;
  }
  try{
    const config=data.position??data;
    const result=data.fit?fitJoint(config,data.id):{frame:buildFrame(config)};
    const {frame}=result;
    if(data.position&&!frame?.strictPanels)throw new Error('Missing panel validation');
    self.postMessage({...result,frame:frame?.strictPanels||frame?.localSeams?.length?frame:null});
  }catch(error){self.postMessage({error:String(error)})}
};
