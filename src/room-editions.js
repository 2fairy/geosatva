import {timberDesign} from './timber-design.js';

export const editions={
 saucer:['rest','tea'],wing:['work','library'],lookout:['library','rest'],bay:['tea','work'],
 bridge:['family','music'],wings:['family','work'],court:['rest','art'],garden:['garden','yoga'],alpine:['work','rest']
};
export function roomEdition(type,i){
 return timberDesign(type,{interior:editions[type][i],style:i?'timber':'capsule',lining:i?'wood':'paint',
  pack:i===0,study:i===1,variant:i,city:i?'krasnodar':'moscow',season:i?'summer':'winter'});
}
