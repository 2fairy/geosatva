// Preliminary contours remain usable while the costlier local search runs.
// Superseded jobs are terminated by the editor before the next scene update.
import {buildFrame} from './model.js';
self.onmessage=({data})=>{
  try{
    const frame=buildFrame(data);
    self.postMessage({frame:frame.strictPanels||frame.localSeams?.length?frame:null});
  }catch(error){self.postMessage({error:String(error)})}
};
