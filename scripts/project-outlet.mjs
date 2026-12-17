import {projectDetails} from './project-source.mjs';
import {drainageRoute} from '../src/space-drainage.js';

// The open catalogue depicts a combined branch up to the floor edge.
// The editor can also explore a separate WC line with the same solver.
export function projectOutlet(source,details=null){
 const {item,stats,plan,model}=source;
 if(item?.shape!=null||stats?.hasLayout===false)return null;
 return drainageRoute(plan,details??(model?projectDetails(source):undefined));
}
