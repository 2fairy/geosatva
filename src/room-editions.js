import {timberDesign} from './timber-design.js';

import {editions} from './room-uses.js';
export {editions};
export function roomEdition(type,i){
 const compact={lookout:{glass:'private',balcony:'ribbon'},garden:{height:3.85},bridge:{length:2.6},wings:{length:3.5},court:{length:3.5}};
 return timberDesign(type,{...compact[type],interior:editions[type][i],style:i?'timber':'capsule',lining:i?'wood':'paint',
  pack:i===0&&type!=='saucer',study:type==='lookout'&&i===1,variant:i,city:i?'krasnodar':'moscow',season:i?'summer':'winter'});
}
