import {exampleLink} from '../src/showcase.js';
import {roomEdition} from '../src/room-editions.js';
import {timberDesign,timberURL} from '../src/timber-design.js';

export function emptyRoom(type){
 return timberDesign(type,{...roomEdition(type,0),interior:'empty',pack:false,bed:false,kitchen:false,storage:false,study:false,season:'summer',city:'krasnodar'});
}
export function formLink(home){
 return home.type?timberURL(emptyRoom(home.type))+'#group-house':
  exampleLink(home.shape?home:home.items[0]).replace('#','&room=empty#');
}
