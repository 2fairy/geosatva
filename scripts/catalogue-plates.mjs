// Orthographic sections for the unpriced editor presets, using the same view as the facade.
import {writeFile} from 'node:fs/promises';
import {additionalForms,additionalRooms} from '../src/house-stories.js';
import {projectSource} from './project-source.mjs';
import {houseEtchings} from './house-etchings.mjs';
for(const home of additionalForms){
 const layout=additionalRooms.find(item=>item.home===home.id);
 const source=await projectSource(layout??{...home,unpriced:true});
 try{
  const {outside,cut}=houseEtchings(source);
  for(const [suffix,svg] of [['',outside],['-cut',cut]]){
   if(/NaN|undefined|Infinity/.test(svg))throw Error('Invalid plate '+home.id);
   await writeFile('assets/plates/ink-'+home.id+suffix+'.svg',svg);
  }
  console.log(home.id,source.stats.width,source.stats.height,source.stats.glassCount);
 }finally{source.dispose()}
}
