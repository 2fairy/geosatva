import {mkdir,writeFile} from 'node:fs/promises';
import {forestStay} from '../src/forest-stay.js';
import {utilityStudy} from '../src/space-utility-plan.js';
import {bottomFridge} from '../src/space-counter-run.js';
import {spaceResources} from '../src/space-resources.js';
import {projectSource,projectDetails} from './project-source.mjs';
import {planSvg} from './project-plans.mjs';
import {projectExample} from '../src/space-use.js';
import {additionalRooms,houseStories} from '../src/house-stories.js';
const directory='assets/living';
await mkdir(directory,{recursive:true});
const plans={};
for(const item of [...houseStories.flatMap(h=>h.items),...additionalRooms]){
 const n=item.example;
 if(!n||plans[n]||(projectExample(String(n)).settings.purpose??'home')!=='home')continue;
 const source=await projectSource({...item,title:item.title??item.name},{household:forestStay});
 try{
 const {stats:s,plan}=source,c=plan.best;
 if(!c||plan.error||!s.places)throw Error('Missing layout '+n);
 const sizes=box=>box?[Math.round((box[1]-box[0])*100),Math.round((box[3]-box[2])*100)]:null;
 const service=utilityStudy(plan);
 const {base,services,plans:decks}=projectDetails(source),tank=services?.reservoir;
 if(!tank)throw Error('Missing accessible tank for '+n);
 const beams=[...base.beams,...base.terrace.beams].map(({a,b,top,bottom,width})=>({
  a:plan.shell.local(a[0],a[2]),b:plan.shell.local(b[0],b[2]),top,bottom,width
 }));
 const rings=decks.map(deck=>deck.ring.map(v=>plan.shell.local(v.x,v.y)));
 await writeFile(directory+'/'+n+'.json',JSON.stringify({rings,beams,lanes:services.lanes,supports:services.supports,reservoir:tank}));
 const needs=spaceResources({people:s.places,...forestStay});
 plans[n]={beds:s.places,guests:s.capacity-s.places,kitchen:sizes(c.kitchen)?.[0],
  service:sizes(c.tech),stove:!!c.stove,boiler:!!c.boiler,bath:!!c.bathBox,separate:!!c.familyBath,
  niches:Math.floor(service.storageLitres),laundry:!!c.services?.rooms?.some(r=>r.machine),
  tank:tank?.litres??0,water:needs.litres,food:needs.dryFoodLitres,cold:needs.coldFoodLitres,fridge:bottomFridge(c)?.litres??0};
 console.log(item.id,n,JSON.stringify(plans[n]),s.width,s.depth);

 for(const en of [false,true])await writeFile(directory+'/'+n+(en?'-en':'')+'.svg',planSvg(source,en,{services}));
 }finally{source.dispose()}
}
await writeFile(directory+'/plans.json',JSON.stringify(plans,null,2)+'\n');
