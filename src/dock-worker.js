import {directDock} from './direct-dock.js';
self.onmessage=({data:{config,id}})=>{
 try{self.postMessage({fit:directDock(config,id)})}
 catch(error){self.postMessage({error:String(error)})}
};
