import {roomEdition} from '../src/room-editions.js';
import {roomDetails} from '../src/timber-details.js';
import {fittedWardrobe,disposeWardrobe} from '../src/timber-wardrobe.js';
// Explicitly opt in via npm run models:houses -- --timber [type].
// Never pass a lab design to the standard project or costing pipeline.
import {mkdir,writeFile} from 'node:fs/promises';
import {loadSculta} from 'sculta-3d';
import {activities,timberForms,profilesFor,hd6Height} from '../src/timber-design.js';
import {buildTimberFrame} from '../src/timber-model.js';
import {timberMeshes,partTriangles} from '../src/timber-mesh.js';
import {surfaces,clearance,stairStudy,wingStudy,standingStudy} from '../src/timber-checks.js';
import {otherRailIntersections} from '../src/rail-intersections.js';
import {hd6Size,referenceShell,hd6Limits,panelLimit} from '../src/house-shell.js';
import {stockSummary} from '../src/timber-stock.js';

function audit(model){
 const {config,levels,beams,panels,duplicates,stock,dim,bounds}=model;
 const triangles=surfaces(model);
 const openings=levels.openings.map(path=>clearance(path,triangles));
 const stairs=levels.stairPaths||levels.accessPaths?stairStudy(levels,triangles):undefined;
 if(duplicates.length||openings.some(p=>p.hits.length)||stairs&&(stairs.maxError>1e-6||stairs.minHead<2.2))
  throw Error(JSON.stringify({duplicates,openings,stairs}));
 const solids=beams.map(r=>{
  if(r.solid)return r.solid;
  const surfaces=partTriangles(r);
  return {valid:true,pieces:[surfaces],surfaces};
 });
 const intersections=otherRailIntersections(beams,solids).map(pair=>pair.map(i=>beams[i].id+' '+beams[i].name));
 if(intersections.length)throw Error('Member intersections '+JSON.stringify(intersections));
 const sections=config.type!=='lookout'?standingStudy(model,triangles):null;
 if(sections&&levels.domes){
  sections.withoutBeams=standingStudy(model,triangles.filter(t=>t.part.p)).standing;
  sections.frameDifference=sections.withoutBeams-sections.standing;
 }
 const garage=config.type==='lookout'?clearance({...levels.openings[1],name:'Въезд при поднятых воротах',from:[levels.openings[1].from[0],.005,5.4]},
  triangles.filter(t=>t.part.kind!=='door')):null;
 if(garage?.hits.length)throw Error(JSON.stringify(garage));
 return {config,dim,bounds,levels,openings,garage,sections,stairs,stock,steelProfiles:model.steelProfiles,duplicates,intersections,divided:model.divided,
  wing:['wing','garden'].includes(config.type)?wingStudy(model,triangles):undefined,
  panelCount:panels.length,beamCount:beams.length,maxPlanarityError:Math.max(...panels.map(p=>p.error)),
  panels:panels.map(({id,name,kind,service,cell,cellSpan,p,n,thickness,sheet})=>({id,name,kind,service,cell,cellSpan,p,n,thickness,
    sheet:kind==='metal'?sheet:undefined,profileWidth:kind==='steel'?sheet.width:undefined})),
  members:beams.map(({id,name,kind,service,a,b,width,depth,length})=>({id,name,kind,service,a,b,width,depth,length}))};
}
// Fall back to the catalogue's millimetre import for the smallest
// bevels. Apply the corresponding inverse scale in the Sculta session.
function prepareLayer(houseLayer,name,instances){
 const source=houseLayer(name,null,[],instances);
 if(source.input===source.triangles)return source;
 const precise=houseLayer('frame',null,[],instances);
 if(precise.welded)throw Error('Insufficient weld precision: '+name);
 return precise;
}

// Some open, disconnected panels in a combined OBJ trigger Sculta's solid
// union diagnostic. Retry each original component of a flagged layer on
// its own, retaining both sets of messages and never unioning the blanks.
function inspectWarnings(engine,layers,warnings,houseLayer){
 const groups=[];
 for(const layer of layers){
  if(![...warnings].some(line=>line.includes("'"+layer.name+"'")&&line.includes('overlapping/')))continue;
  const report={layer:layer.name,checked:layer.instances.length,overlapWarnings:[]};
  for(let i=0;i<layer.instances.length;i+=16){
   const session=engine.createSession();
   try{
    const commands=layer.instances.slice(i,i+16).map((instance,j)=>{
     const name='part_'+(i+j);
     const mesh=prepareLayer(houseLayer,name,[instance]);
     session.insertAsset(name+'.obj',mesh.bytes);
     return name+' = load("'+name+'.obj")'+mesh.transform;
    });
    const check=session.eval(commands.join('\n'),{strict:false});
    if(Object.keys(check.parts).length!==commands.length)throw Error(check.text);
    report.overlapWarnings.push(...check.warnings.filter(line=>line.includes('overlapping/')));
   }finally{session.free()}
  }
  groups.push(report);
 }
 return groups;
}

export async function bakeTimber({houseLayer,detailedLayers,verify},only){
 if(only&&!Object.hasOwn(timberForms,only))throw Error('Use '+Object.keys(timberForms).join(', '));
 const room=process.env.GEOSATVA_ROOM;
 if(room&&!activities.includes(room))throw Error('Unknown room');
 const edition=process.env.GEOSATVA_EDITION;
 if(edition&&!['0','1'].includes(edition))throw Error('Unknown edition');
 const dir='outputs/timber-lab/sculta'+(edition?'-edition-'+edition:room?'-'+room:'');
 await mkdir(dir,{recursive:true});
 const reference={hd6Size,hd6Height,hd6Limits,panelLimit,stock:stockSummary(referenceShell(hd6Size).faces)};
 await writeFile(dir+'/reference.json',JSON.stringify(reference,null,2));
 const engine=await loadSculta();
 for(const type of only?[only]:Object.keys(timberForms))for(const variant of edition?[profilesFor(type)[0]]:[...profilesFor(type),...(['wing','saucer','bay','wings','court'].includes(type)?['split']:[])]){
  const split=variant==='split',profile=split?profilesFor(type)[0]:variant;
  const model=buildTimberFrame(edition?roomEdition(type,Number(edition)):{type,profile,split,study:process.env.GEOSATVA_STUDY==='1',interior:room}),diagnostics=audit(model);
  const scene=timberMeshes(model),session=engine.createSession();
  const details=roomDetails(model);
  if(details)scene.layers.details=details;
  const wardrobe=fittedWardrobe(model.levels.room);
  if(wardrobe)scene.layers.wardrobe=wardrobe;
  const millimetreLayers=[],summary={hidden:[],zones:{}},submitted=new Map(),warnings=new Set(),welded={};
  try{
   const layers=detailedLayers(scene.layers,summary);
   // Components within each Sculta input have disjoint expanded boxes.
   // Preserve the engine's exact warnings on open multi-component layers.
   for(const layer of layers){
    if(layer.boxes.some((a,i)=>layer.boxes.slice(i+1).some(b=>a.intersectsBox(b))))
     throw Error('Overlapping layer envelopes: '+layer.name);
   }
   let obs;
   for(let first=0;first<layers.length;first+=20){
    const commands=[];
    for(const {name,style,instances} of layers.slice(first,first+20)){
     const mesh=prepareLayer(houseLayer,name,instances);
     const file='batch_'+commands.length+'.obj';
     session.insertAsset(file,mesh.bytes);
     submitted.set(name,mesh.triangles);
     if(mesh.welded)welded[name]=mesh.welded;
     if(mesh.transform)millimetreLayers.push(name);
     commands.push(name+' = load("'+file+'")'+mesh.transform+' | mat("'+name+'",'+style+')');
    }
    obs=session.eval(commands.join('\n'),{strict:false});
    for(const line of obs.warnings)warnings.add(line);
   }
   const parts=Object.values(obs.parts);
   if(parts.length!==submitted.size||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces||p.non_manifold_edges||!p.consistent_winding))throw Error(obs.text);
   const glb=session.exportSceneBytes('glb');
   verify(glb,obs.parts,submitted,true);
   const componentChecks=inspectWarnings(engine,layers,warnings,houseLayer);
   const path=dir+'/'+type+(variant===profilesFor(type)[0]?'':'-'+variant);
   await writeFile(path+'.glb',glb);
   await writeFile(path+'.json',JSON.stringify({assembly:'visual',units:'metres, Y up. Sheet widths and cell spans in mm',
    ...diagnostics,hidden:summary.hidden,millimetreLayers,layerBoundsDisjoint:true,componentChecks,parts:obs.parts,warnings:[...warnings],welded},null,2));
   console.log(path,parts.length,'layers',parts.reduce((s,p)=>s+p.tris,0),'triangles',glb.length,'bytes',
    warnings.size,'warnings',diagnostics.intersections.length,'beam overlaps');
  }finally{session.free();scene.dispose();disposeWardrobe(wardrobe);disposeWardrobe(details)}
 }
}
