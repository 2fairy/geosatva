import * as T from 'three';
import {fabricDivider} from './space-curtain.js';
import {botanyModule} from './space-botany.js';
import {gardenModel} from './space-garden-model.js';
import {retreatModule} from './space-retreat.js';
import {cultureLight} from './space-culture-light.js';
import {cultureModule} from './space-culture.js';
import {loungerModule} from './space-lounger.js';
import {poolModule} from './space-pool.js';
import {saunaModule} from './space-sauna.js';
import {publicWCModel} from './space-public-wc.js';
import {wallWC} from './space-bath.js';
import {purposes} from './space-use.js';

export function screenModule(q){
 return fabricDivider(q);
}

export function programmeModel(room){
 const root=new T.Group();
 root.name='Занятия · '+purposes[room.settings.purpose][0];
 for(const source of room.best.items??[]){
  const item={...source,style:room.settings.style};
  const group=item.kind==='divider'?screenModule(item):item.purpose==='pool'?poolModule(item):item.purpose==='garden'?botanyModule(item,room.settings.planting):
   ['yoga','tea'].includes(item.purpose)?retreatModule(item):cultureModule(item);
  group.position.set(item.x,0,item.z);
  group.rotation.y=item.yaw;
  group.userData.purpose=item.purpose;
  group.userData.kind=item.kind;
  root.add(group);
 }
 cultureLight(root,room);
 if(room.best.publicWC)root.add(publicWCModel(room.best.publicWC,wallWC,room));
 if(room.best.lounger)root.add(loungerModule(room.best.lounger));
 const sauna=room.best.sauna;
 if(sauna){
  const group=saunaModule(sauna,room.glass);
  group.position.set(sauna.x,0,sauna.z);group.rotation.y=sauna.yaw;
  group.userData.purpose='pool';group.userData.kind='sauna';
  root.add(group);
 }
 if(room.best.gantry)root.add(gardenModel(room.best.gantry,room.settings.planting));
 root.userData.lamp=[0,Math.min(2.5,room.bands.profile.peak-.18),0];
 return root;
}
