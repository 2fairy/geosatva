import {bottomFridge} from './space-counter-run.js';
import {area} from './space-contours.js';

export function measures(plan,c=plan.best){
 const {bed,upper,level,sign,comfort,head,upperArea,highArea,openArea,w}=c;
 const use=plan.standingArea-c.walk.pockets+upperArea;
 return {seed:plan.seed,variant:plan.variants.indexOf(c),level,sign,w,comfort,upperArea,highArea,openArea,
  use,reachable:c.walk.reachable,pockets:c.walk.pockets,standing:plan.standingArea,volume:plan.shell.volume,
  lounge:(c.lounge[1]-c.lounge[0])*(c.lounge[3]-c.lounge[2]),
  prep:c.prep,seat:c.sofa.width,storage:c.storageLitres,missing:c.unplaced,capacity:c.capacity,
  functions:c.items?.filter(q=>q.kind==='station').map(q=>q.purpose)??[],screens:c.dividers??0,
  podium:!!c.podium,wood:c.flue?.kind==='wood',gas:c.flue?.kind==='gas',cinema:!!c.cinema,stove:!!c.stove,boiler:!!c.boiler,fridge:!!bottomFridge(c),tub:!!c.tub,tank:c.tank?.litres??0,
  sleep:area([[bed[0],bed[2]],[bed[1],bed[2]],[bed[1],bed[3]],[bed[0],bed[3]]]),
  head:head-(upper?2.48:.32)};
}
