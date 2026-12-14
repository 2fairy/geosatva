import {campPicnic} from './camp-picnic.js';
import {pondBoat} from './pond-boat.js';
import {estateGarden} from './estate-garden.js';
import {campLights} from './camp-lights.js';
import {estateHouse} from './estate-house.js';
import {estatePond} from './estate-pond.js';
import {estateScreen} from './estate-screen.js';
import {campUnits,paintCamp} from './camp-units.js';
import {surfaceHeight} from './meadow.js';

export function shapeSetting(g,setting){
 const p=g.attributes.position,w=g.attributes.wear;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  p.setY(i,setting.ground(x,z,p.getY(i)));
  w.setX(i,Math.max(-1,Math.min(1,-setting.distance(x,z))));
 }
 p.needsUpdate=w.needsUpdate=true;
 g.computeVertexNormals();
 setting.height=surfaceHeight(g);
}
export function populate(cover,setting,stage,night){
 if(setting.kind==='camp'){
  const group=campUnits({...stage.drawnFrame??stage.model,glassCells:stage.glassCells,
   entryPreview:stage.entryPreview,plans:stage.plans},setting.placements,stage.finish,night);
  cover.add(group,campPicnic(setting));
  campLights(cover,setting,night);
  setting.reflect=map=>{
   for(const mesh of group.children)if(mesh.name!=='campDeck'){
    mesh.material.envMap=map;
    mesh.material.needsUpdate=true;
   }
  };
  let current=stage.finish;
  setting.paint=finish=>{if(finish!==current){paintCamp(group,finish);current=finish}};
 }else{
  const {house,pond}=setting;
  const home=estateHouse(night),lake=estatePond(night);
  home.position.set(house.x,house.y,house.z);
  lake.position.set(pond.x,pond.y,pond.z);lake.rotation.y=-Math.PI/2;
  setting.water=lake.getObjectByName('lagoon').material;
  lake.add(pondBoat());
  cover.add(home,lake,estateScreen(setting.fence),estateGarden(setting));
 }
}
