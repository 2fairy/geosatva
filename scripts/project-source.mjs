// Node counterpart of opening an example/shape URL in play.js. The uncut
// model drives the room, while drawings and bills share the cut snapshot.
import {projectDaylight} from './project-daylight.mjs';
import {MeshBasicMaterial} from 'three';
import {exampleDesign,linkedShape,catalogDesign,collection} from '../src/house-catalog.js';
import {projectExample} from '../src/space-use.js';
import {spaceSettings,spaceEntry} from '../src/space-settings.js';
import {spaceStudy,referenceCells} from '../src/space-windows.js';
import {area} from '../src/space-contours.js';
import {faceArea} from '../src/space-daylight.js';
import {defaults,projectFile} from '../src/project-file.js';
import {normalizeAccessories} from '../src/accessory-state.js';
import {buildFrame} from '../src/model.js';
import {deckPlan} from '../src/deck.js';
import {constructionBase} from '../src/construction-base.js';
import {underfloorPlan} from '../src/space-underfloor.js';
import {furniturePlacement} from '../src/furniture-preview.js';
import {buildEntry} from '../src/entry-preview.js';
import {withOpening,linerArea} from '../src/opening-model.js';
import {materialDefaults,timberStudy} from '../src/timber.js';
import {drawingSpace} from '../src/report-scope.js';
import {dist} from '../src/geometry.js';

const downloads=new WeakMap();

function editorDesign(item){
 const shape=item?.shape!=null;
 if(shape===(item?.example!=null))throw Error('Project needs exactly one example or shape');
 // Shape links seed automatic windows with the editor's starting settings.
 // That house is not an authored layout for the shape.
 const sample=projectExample(shape?'16':String(item.example));
 const design=shape?(item.unpriced?catalogDesign(item.shape, ['hexa','tria','zome'].find(system=>collection(system).some(([id])=>id===item.shape))):linkedShape(item.shape)):sample&&exampleDesign(sample);
 if(item.unpriced&&design?.accessories)design.accessories={...design.accessories,approach:'stairs',furniture:false};
 if(!design)throw Error('Unknown project: '+(item.shape??item.example));
 const space=spaceSettings(sample.settings);
 if(item.cover&&item.cover!==space.cover)throw Error('Project cover mismatch: '+item.id);
 return {...design,space,strictPanels:true,stock:{...defaults,...design.stock}};
}

function roomStats(item,plan){
 const purpose=item.example!=null?plan.settings?.purpose??null:null;
 const hasLayout=!!(purpose&&purpose!=='empty'&&plan.best&&!plan.error);
 const best=hasLayout?plan.best:null,totals=plan.totals;
 const pool=best?.pool,sauna=best?.sauna;
 // Garden stations count planting islands. House places are permanent
 // berths, excluding convertible guest furniture.
 const net=best?.loft?.extension&&best.hammock?.nets[0]?.box;
 const places=!best||purpose==='garden'?null:purpose==='home'?
  totals?.permanent??best.permanent:totals?.places??best.places;
 return {hasLayout,purpose,places,gardenIslands:purpose==='garden'?best?.places??null:null,
  capacity:purpose==='home'&&best?totals?.capacity??best.capacity??places:null,
  separateBath:!!best?.familyBath,wcStatus:best?.wcStatus??null,upperArea:best?.upperArea??null,
  publicWC:best?.publicWC?{width:best.publicWC.w,depth:best.publicWC.d,door:best.publicWC.door.width,
   serviceArea:area(best.publicWC.serviceShape??[])}:null,
  netSize:net?[net[1]-net[0],net[3]-net[2]]:null,
  useArea:hasLayout?totals?.use??plan.useArea:null,
  waterLitres:pool?.litres??null,waterDepth:pool?.waterDepth??null,waterArea:pool?.waterArea??null,
  saunaArea:sauna?sauna.area??sauna.w*sauna.d:null};
}

// Base.parts already contains the terrace. Project each board onto the
// horizontal plane once, including bevelled ends and concave floor cuts.
export function baseStock({parts}){
 const result={piles:0,deckArea:0,joistVolume:0,floorVolume:0,insulationArea:0,screedVolume:0};
 for(const {kind,name,p,terrace,thickness} of parts){
  if(kind==='pile'){result.piles++;continue}
  const a=area(p.map(([x,,z])=>[x,z]));
  if(kind==='board'){
   if(terrace)result.deckArea+=a;
   else result.floorVolume+=a*thickness;
  }else if(['starter','joist','brace','beam','sleeper'].includes(kind))result.joistVolume+=a*thickness;
  else if(kind==='layer'&&name==='Пеноплекс'&&thickness===.05)result.insulationArea+=a;
  else if(kind==='layer'&&name==='Бетонная стяжка с тёплым полом')result.screedVolume+=a*thickness;
 }
 return result;
}

function panelStats(snapshot,material){
 const wood=timberStudy(snapshot,material),ribs=snapshot.rails.rails;
 // One cassette can consist of several cut fragments. As in glazingSheet,
 // count it once and sum all its outer polygons including the frame.
 const glass=new Set(),opaque=new Set();
 let glassArea=0,opaqueArea=0;
 for(const {bottom,p,faceKey} of snapshot.faces){
  if(bottom)continue;
  if(snapshot.glassCells.has(faceKey)){
   glass.add(faceKey);glassArea+=faceArea(p);
  }else{
   opaque.add(faceKey);opaqueArea+=faceArea(p);
  }
 }
 return {opaqueCount:opaque.size,opaqueArea,glassCount:glass.size,glassArea,
  coverArea:opaqueArea+glassArea,flapArea:null,zipLength:null,
  timberVolume:wood.volume,timberMass:wood.mass,timberDensity:wood.density,missingBodies:wood.missing,
  ribCount:ribs.length,ribLength:ribs.reduce((n,r)=>n+dist(r.a,r.b),0),
  contourLength:snapshot.length,entryCount:snapshot.opening?.members.length??0,
  postCount:snapshot.postStudy?.posts?.length??0};
}

function tentStats(canopy){
 // The tent report includes the flap in the cover and the entrance bars
 // in the total length. The hidden panel frame is not part of this bill.
 return {opaqueCount:0,opaqueArea:0,glassCount:0,glassArea:0,
  coverArea:canopy.area,flapArea:canopy.flap,zipLength:canopy.seal,
  timberVolume:null,timberMass:null,timberDensity:null,missingBodies:null,
  ribCount:canopy.bars.length,ribLength:canopy.length,contourLength:null,
  portalLength:canopy.bars.filter(r=>r.edge).reduce((sum,r)=>sum+r.length,0),
  entryCount:canopy.bars.filter(r=>r.edge).length,postCount:0};
}

export async function projectSource(item,{household}={}){
 const design=editorDesign(item),model=buildFrame(design);
 if(household)design.space=spaceSettings({...design.space,...household});
 const material={...materialDefaults},accessories=normalizeAccessories(design.accessories);
 const {cover}=design.space,panels=cover==='panels';
 const finish=new MeshBasicMaterial();
 const materials=Object.fromEntries(['trim','glass','steel','beam','boards','lining','skin'].map(k=>[k,finish]));
 const plans=deckPlan(model,accessories.deck);
 let door;
 try{
  door=buildEntry(plans,accessories,materials,model.faces,model);
  const data=door?.userData;
  if(panels&&accessories.entry!=='none'&&(!data?.portal||accessories.canopy&&!data.roof)){
   throw Error('Project entrance did not fit: '+item.id);
  }
  const entry=spaceEntry({entryPreview:door});
  const plan=spaceStudy(model,design.space,entry);
  if(!panels&&!plan.canopy)throw Error('Project tent did not fit: '+item.id);
  const snapshot=panels?{...withOpening(model,door),facadeFinish:material.finish,
   glassCells:new Set(plan.windows?.cells??referenceCells(model,entry))}:model;
  const space=drawingSpace(snapshot);
  const stats={system:model.system,cover,parts:model.parts.length,
   width:model.dim.w,depth:model.dim.l,height:model.dim.h,
   floorArea:Number.isFinite(model.footprint)?model.footprint:null,
   volume:space?.total??null,beforeOpening:!!space?.beforeOpening,
   standingHeight:2.2,standingArea:space?.area??null,
   terrace:panels?accessories.deck:null,
   hasSeating:panels&&!!furniturePlacement(plans,accessories),
   outlet:item.example!=null&&panels?plan.best?.flue?.key??null:null,
   ...roomStats(item,plan),...panels?panelStats(snapshot,material):tentStats(plan.canopy)};
  const source={item,model,plan,design,stats,dispose(){downloads.delete(source)}};
  const project=projectFile({c:design,active:design.nodes[0].id,material});
  // Keep the entry datums and deck ring without retaining preview buffers.
  const entryPreview=door&&{position:door.position,rotation:door.rotation,userData:{approach:data.approach&&{
   width:data.approach.width,offset:data.approach.offset}}};
  downloads.set(source,{snapshot,material,accessories,project,plans,entryPreview});
  stats.daylight=projectDaylight(source,{snapshot});
  if(panels){
   Object.assign(stats,baseStock(projectDetails(source).base));
   stats.liningArea=linerArea(model,snapshot.glassCells,snapshot.opening);
   stats.entrySkinArea=snapshot.opening?.takeoff?.skinArea??0;
  }
  if(stats.daylight.count!==(stats.glassCount??0))throw Error('Glazing schedule mismatch '+item.id);
  return source;
 }finally{
  // The cut snapshot and room retain geometry data, not the preview meshes.
  for(const root of [door,door?.userData.portal])root?.traverse(o=>o.geometry?.dispose());
  finish.dispose();
 }
}

export function projectDetails(source){
 const data=downloads.get(source);
 if(!data)throw Error('Unknown or disposed project source');
 if(data.details)return data.details;
 const {model,plan,stats}=source;
 const {snapshot,plans,accessories,entryPreview}=data;
 const base=plan.canopy?null:constructionBase(model,accessories,plans,snapshot.opening);
 const services=stats.purpose==='home'&&plan.best?.kitchen&&plan.best?.bath&&base?
  underfloorPlan({model,plans,accessories,entryPreview},plan,base):null;
 return data.details={snapshot,plans,accessories,base,services};
}

async function generate(plan,{snapshot,material,accessories,project}){
 const writer=await import('openskp');
 const panelPages={};
 let skp,report;
 if(plan.canopy){
  const {canopySKP}=await import('../src/space-canopy-skp.js');
  const {canopyReport}=await import('../src/space-canopy-report.js');
  skp=await canopySKP(plan,writer);
  report=await canopyReport(plan);
 }else{
  const {modelSKP}=await import('../src/model-skp.js');
  const {makeReport}=await import('../src/report.js');
  skp=await modelSKP(snapshot,writer,accessories);
  report=await makeReport(snapshot,{material,accessories,detailOnly:false,
   onPanelPage(label,page){panelPages[label]=page}
  });
 }
 return {skp,pdf:Buffer.from(await report.arrayBuffer()),project,panelPages};
}

export async function projectFiles(source){
 const data=downloads.get(source);
 if(!data)throw Error('Unknown or disposed project source');
 return data.files??=generate(source.plan,data);
}
