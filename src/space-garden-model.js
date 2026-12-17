import * as T from 'three';
import {props} from './site-props.js';
import {gardenFrame} from './space-garden-frame.js';
import {hangingGardenTray,climbingGardenVine} from './space-botany.js';
import {batchGarden} from './space-garden-batches.js';

import {plantTray} from './space-kasane.js';

const patina=0x346156,brass=0xc59655,graphite=0x1d3432;
const rigs=new WeakMap();

// Suspension uses the same four sockets at all heights. Translate the
// planted cassette as a rigid unit. Only the vertical wire runs extend.
export function gardenModel(g,planting){
 const root=gardenFrame(g),fixed=props('Нижние направляющие'),lifts=[],vines=[];
 root.userData.trellis=true;
 for(const [index,c] of g.columns.entries()){
  const vine=climbingGardenVine({h:g.rings[0].y,seed:g.trays[0].seed,index});
  vine.position.set(c.x,0,c.z);
  root.add(vine);vines.push(vine);
 }
 for(const t of g.trays){
  const level=g.rings[t.level].y;
  const carrier=new T.Group();
  carrier.name='Лоток '+(t.index+1);
  carrier.position.set(t.x,0,t.z);carrier.rotation.y=t.yaw;
  const plants=hangingGardenTray(t),hooks=props('Опоры лотка'),wires=props('Тросы');
  plantTray(plants,t,planting);
  const top=level-.047;
  for(const s of [-1,1]){
   const x=s*(t.w/2-.078);
   fixed.at(t.x,level,t.z,t.yaw,()=>{
    fixed.part('stock',patina,x,-.013,0,.056,.046,t.d-.018,0,0,0,'metal');
    fixed.part('stock',brass,x,-.003,0,.084,.02,.055,0,0,0,'metal');
    for(const a of [-1,1]){
     const z=a*(t.d/2-.026);
     fixed.part('rivet',brass,x,-.033,z,.014,.026,.014,0,0,Math.PI/2,'metal');
     fixed.part('floret',graphite,x,-.037,z,.009,.029,.009,0,0,0,'metal');
     hooks.part('stock',patina,x,.292,z+.005*a,.039,.061,.012,0,0,0,'metal');
     hooks.part('rivet',brass,x,.299,z+.011*a,.009,.009,.009,Math.PI/2,0,0,'metal');
     // Unit interval [-1,0] measured down from the fixed attachment.
     wires.part('floret',graphite,x,-.5,z,.0037,1,.0037,0,0,0,'metal');
    }
   });
  }
  const lines=wires.build(),brackets=hooks.build();
  lines.position.y=top;
  lines.traverse(o=>{o.userData.skipDensity=true});
  plants.add(brackets);carrier.add(plants,lines);root.add(carrier);
  lifts.push({t,lines,top,plants,brackets});
 }
 root.add(fixed.build());
 rigs.set(root,{lifts,vines});
 setGardenLift(root,0);
 return root;
}

export function setGardenLift(root,slot,amount=1){
 const rig=rigs.get(root);
 if(!rig)return;
 for(const {t,lines,top,plants,updates} of rig.lifts){
  const drop=slot===t.index+1?T.MathUtils.clamp(amount,0,1):0;
  const y=t.bottom+(t.service-t.bottom)*drop;
  if(plants.position.y===y)continue;
  plants.position.y=y;
  lines.scale.y=top-y-.315;
  if(updates)for(const update of updates)update();
 }
 root.userData.lowered=amount>0?slot:0;
 root.userData.travel=amount;
}

const find=layer=>layer?.children.find(n=>n.userData.trellis);

// Keep the original per-tray assembly for inspection and Sculta. Only
// the live scene opts in, before its surface finishes are assigned.
export function optimizeGarden(layers){
 for(const layer of [layers.activities,layers.annex]){
  const root=find(layer),rig=rigs.get(root);
  if(!rig||rig.batched)continue;
  batchGarden(root,rig);
  rig.batched=true;
 }
}

// A positive slot is in the first dome, a negative slot in the annex.
// Capture the groups once so a moving pulley never traverses foliage.
export function gardenRig(layers){
 const a=find(layers.activities),b=find(layers.annex);
 if(!a&&!b)return;
 return (slot=0,amount=1)=>{
  if(a)setGardenLift(a,slot>0?slot:0,amount);
  if(b)setGardenLift(b,slot<0?-slot:0,amount);
 };
}
