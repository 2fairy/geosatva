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
  let group,current,shape,finishType,environment=null;
  setting.reflect=map=>{
   environment=map;
   for(const {name,material} of group.children)if(name!=='campDeck'&&name!=='campSeams'){
    if(!!map!==!!material.envMap)material.needsUpdate=true;
    material.envMap=map;
   }
  };
  setting.paint=finish=>{
   const home=stage.referenceRoom?null:stage.generatedHome;
   const canopy=home?.canopy,key=canopy??stage.glassCells;
   if(group&&key===shape&&finishType===canopy?.cover){
    if(current!==finish){paintCamp(group,finish);current=finish}
    return false;
   }
   const model=canopy?{canopy,shell:home.study.shell}:
    {...stage.drawnFrame??stage.model,glassCells:stage.glassCells,plans:stage.plans};
   const next=campUnits(model,setting.placements,finish,night);
   if(group){
    group.removeFromParent();
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
   }
   group=next;current=finish;shape=key;finishType=canopy?.cover;
   cover.add(group);
   if(environment)setting.reflect(environment);
   return true;
  };
  setting.paint(stage.finish);
  cover.add(campPicnic(setting));
  campLights(cover,setting,night);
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
