import {exampleLink} from '../src/showcase.js';
import {roomEdition} from '../src/room-editions.js';
import {timberDesign,timberURL} from '../src/timber-design.js';

export function emptyRoom(type,balcony){
 const config=roomEdition(type,0);
 return timberDesign(type,{...config,balcony:balcony??config.balcony,interior:'empty',pack:false,bed:false,kitchen:false,storage:false,study:false,season:'summer',city:'krasnodar'});
}
export function formLink(home,balcony){
 return home.type?timberURL(emptyRoom(home.type,balcony))+'#group-house':
  exampleLink(home.shape?home:home.items[0]).replace('#','&room=empty#');
}
