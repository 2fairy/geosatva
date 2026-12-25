// Static project reader. Different views can share one construction set.
// Sculta runs once per design, sequentially, outside the browser.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {rooms,storyHome,storyPath,roomPath,separateCover} from '../src/house-stories.js';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkIntegrity} from 'openskp';
import {catalogue,designs,projectKey,publishModel,inspectPresentation} from './project-models.mjs';
import {projectSource,projectFiles} from './project-source.mjs';
import {planSvg,planPdf,planFacts} from './project-plans.mjs';
import {engineeringSheets,systemsPdf} from './project-systems.mjs';
import {briefPdf} from './project-brief.mjs';
import {windowPdf} from './project-windows.mjs';
import {houseEtchings} from './house-etchings.mjs';
import {buildRoomPages} from './room-gallery.mjs';
import {interiors} from '../src/showcase.js';
import {projectPage,facade} from './project-page.mjs';
import {kitExample} from '../src/project-kit.js';

const assets=fileURLToPath(new URL('../assets/',import.meta.url));
const pages=bytes=>Buffer.from(bytes).toString('latin1').match(/\/Type\s*\/Page\b/g)?.length||0;

async function buildSet(target,item,version,models){
 const key=projectKey(item),dir=join(target,'files',key);
 const stories=catalogue.filter(entry=>projectKey(entry)===key);
 const glb='geosatva-'+key+'.glb',files={};
 const family=storyHome(item.id),cover=facade(family.id);
 const exterior=await readFile(join(assets,cover));
 await mkdir(dir,{recursive:true});
 async function save(file,content){
  files[file]=Buffer.byteLength(content);
  if(!files[file])throw Error('Empty download '+key+'/'+file);
  await writeFile(join(dir,file),content);
 }
 let checks;
 if(models){
  // Optional local reuse of a checked model produced by project-models.mjs.
  // A Pages release always builds from the checked-out sources.
  const path=join(models,key);
  checks=JSON.parse(await readFile(join(path,'model-check.json'),'utf8'));
  await copyFile(join(path,glb),join(dir,glb));
 }else checks=await publishModel(item,dir);
 const bytes=await readFile(join(dir,glb));
 const {names,triangles}=inspectPresentation(bytes);
 if(triangles!==checks.triangles||checks.dropped)throw Error('Incomplete model '+key);
 files[glb]=bytes.length;
 const source=await projectSource(item);
 try{
  const {plan,stats,model}=source;
  const {outside,cut,empty,highlights}=houseEtchings(source);
  for(const [name,svg] of [['shell',outside],['section',cut],['section-empty',empty]]){
   if(!svg.startsWith('<svg')||/NaN|Infinity|undefined/.test(svg))throw Error('Invalid '+name+' '+key);
   await writeFile(join(dir,name+'.svg'),svg);
  }
  if(stats.glassCount!==checks.glass)throw Error(`Glazing mismatch ${key}: ${stats.glassCount} vs ${checks.glass}`);
  if(item.example!=null&&(!plan.best||plan.error))throw Error('Missing layout '+key);
  if(names.has('terrace_set')!==stats.hasSeating)throw Error('Terrace mismatch '+key);
  if(Boolean(stats.outlet)!==[...names].some(n=>n.startsWith('detail_stack_')))throw Error('Flue mismatch '+key);
  // An exterior and its interior can be two entries for the same design.
  // The downloaded plans must remain identifiable from either card.
  const printSource={...source,item:{...stories[0],title:rooms[stories[0].id].slice(0,2)}};
  const sheets=engineeringSheets(source);
  const diagramBook=await systemsPdf(printSource,sheets);
  if(!sheets.length||pages(diagramBook)!==sheets.length)throw Error('Incomplete diagrams '+key);
  await save('systems.pdf',diagramBook);
  if(stats.daylight?.count)await save('windows.pdf',await windowPdf(source));
  const {pdf,skp,project,panelPages}=await projectFiles(source);
  const frames=pages(pdf);
  if(!frames||!checkIntegrity(skp)||!JSON.parse(project))throw Error('Incomplete exports '+key);
  await save('frame.pdf',pdf);
  await save('frame.skp',skp);
  await save('project.json',project);
  let floors=0;
  if(item.example!=null){
   const interior=await planPdf(printSource);
   floors=pages(interior);
   if(!floors)throw Error('Empty floor plan '+key);
   await save('interior.pdf',interior);
  }
  for(const entry of stories){
   const view={...source,item:entry};
   const photo=interiors.some(v=>v.id===entry.id)
    ?await readFile(join(assets,'stories',entry.id+'-photo.jpg'))
    :await readFile(join(assets,'stories',entry.id+'.jpg'));
   const brief=await briefPdf(view,{photo,exterior});
   if(pages(brief)!==1)throw Error('Incomplete project brief '+entry.id);
   await save('brief-'+entry.id+'.pdf',brief);
   const plans=floors?[planSvg(view),planSvg(view,true)]:null;
   const layout=plans?planFacts(view):[];
   const data={item:entry,stats,model,plans,layout,highlights,sheets,panelPages,files,version};
   const page=projectPage(data);
   const folder=join(target,entry.id);
   await mkdir(folder,{recursive:true});
   if(entry.id===family.id&&separateCover(family)){
    await writeFile(join(folder,'index.html'),projectPage({...data,coverFirst:true}));
    await writeFile(join(target,roomPath(entry.id)),page);
   }else await writeFile(join(folder,'index.html'),page);
   // Keep old bookmarks working. New links always belong to their house,
   // at the same relative depth as the original project page.
   const home=storyHome(entry.id);
   if(entry.id!==home.id){
    await mkdir(join(target,home.id),{recursive:true});
    await writeFile(join(target,storyPath(entry.id)),page);
   }
  }
  return {key,stories:stories.map(e=>e.id),...checks,frames,floors,systems:sheets.map(sheet=>sheet.kind),files,price:kitExample(stats)};
 }finally{source.dispose()}
}

export async function buildProjects(target,{version='',models='',only=[]}={}){
 const chosen=only.length?designs.filter(item=>only.includes(projectKey(item))):designs;
 if(only.length&&chosen.length!==new Set(only).size)throw Error('Unknown catalogue key');
 const result=[];
 for(const item of chosen){
  const summary=await buildSet(target,item,version,models);
  console.log(JSON.stringify(summary));
  result.push(summary);
 }
 if(!only.length){
  await buildRoomPages(target,version);
  // The light landing page receives only measured dimensions and totals.
  // A local single-model rebuild must not truncate the catalogue.
  const table=Object.fromEntries(result.flatMap(({stories,price})=>
   stories.filter(id=>storyHome(id).id===id).map(id=>[id,price])));
  await writeFile(join(target,'kit-prices.json'),JSON.stringify(table));
 }
 return result;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [target,models,...only]=process.argv.slice(2);
 if(!target)throw Error('Provide the target directory');
 await buildProjects(target,{models,only});
}
