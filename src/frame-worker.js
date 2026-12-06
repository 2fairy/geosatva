import {buildFrame} from './model.js';
import {fitJoint} from './nearest-joint.js';
self.onmessage=({data})=>{
  try{
    const config=data.position??data;
    const result=data.fit?fitJoint(config,data.id):{frame:buildFrame(config)};
    const {frame}=result;
    if(data.position&&!frame?.strictPanels)throw new Error('Missing panel validation');
    self.postMessage({...result,frame:frame?.strictPanels||frame?.localSeams?.length?frame:null});
  }catch(error){self.postMessage({error:String(error)})}
};
