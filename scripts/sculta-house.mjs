// Bake each visual layer of an editor preset as a Sculta assembly in metres.
// The skins are open render surfaces, not boolean operands or solid stock.
import * as T from 'three';
import {loadSculta} from 'sculta-3d';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {zoneAssembly} from '../src/space-model.js';
import {underfloorPlan,heatCassettePlan} from '../src/space-underfloor.js';
import {detailAssembly} from '../src/space-details.js';
import {purposes,exampleProjects,projectExample,activities,plantings} from '../src/space-use.js';
import {spaceSettings,interiorStyles} from '../src/space-settings.js';
import {podiumStock} from '../src/space-podium-layout.js';
import {deckMeasure} from '../src/space-kit.js';
import {deckTop,soffit} from '../src/space-zones.js';
import {saunaLocal} from '../src/space-sauna-plan.js';
import {area} from '../src/space-contours.js';
import {withVertexColors} from './sculta-colors.mjs';
import {tentModel} from '../src/space-tent.js';
import {poolFloor} from '../src/space-pool-floor.js';
import {pitchModel} from '../src/space-pitch.js';
import {studyFloor,annexPart} from '../src/space-shell.js';
import {spaceStudy} from '../src/space-windows.js';
import {spaceEntry} from '../src/space-plan.js';
import {catalogDesign,exampleDesign,linkedShape} from '../src/house-catalog.js';
import {makeDesign,designs} from '../src/gallery.js';
import {buildFrame} from '../src/model.js';
import {ExteriorStage} from '../src/exterior-stage.js';
import {cladding} from '../src/exterior-materials.js';

function build(design){
 const mat=new T.MeshStandardMaterial(),wood=Array(4).fill(mat);
 const stage=Object.assign(Object.create(ExteriorStage.prototype),{
  scene:new T.Scene(),fills:cladding(),innerTrim:mat,lining:mat,interiorPlywood:mat,revealBack:mat,cassetteBack:mat,profileMaterial:mat,trim:mat,wood,activeWood:wood,seamWood:wood,
  deckFinishes:{beam:mat,steel:mat,boards:mat},scaleGuide:{update(){}},r:{shadowMap:{}},draw(){},fit(){}
 });
 stage.setAccessories(design.accessories);
 stage.setFilled(true);
 stage.show(buildFrame(design),1);
 stage.group.updateMatrixWorld(true);
 return stage;
}

function placement(node,j,world){
 if(node.isInstancedMesh){node.getMatrixAt(j,world);world.premultiply(node.matrixWorld)}
 else world.copy(node.matrixWorld);
 return world;
}

// Sculta 0.4.6 welds OBJ coordinates on a 10 µm grid, rounding ties away
// from zero. Test the actual OBJ decimals, without snapping editor vertices
// or dropping a short edge whose endpoints straddle a cell boundary.
const weldScale=1e5,weldDiagonalSq=3/(weldScale*weldScale);
const weldIndex=n=>n<0?-Math.round(-n*weldScale):Math.round(n*weldScale);
function sameWeldCell(a,b){
 return a.distanceToSquared(b)<=weldDiagonalSq&&weldIndex(a.x)===weldIndex(b.x)&&
  weldIndex(a.y)===weldIndex(b.y)&&weldIndex(a.z)===weldIndex(b.z);
}

// OBJ has no portable colour channel. Only retain authored surface paint,
// never infer colours from an untagged copy sharing a plant material.
const paintFinishes=new Set(['WOOD','STONE','LAMINATE','FABRIC','METAL','WASH','GLOW']);
function paintOf(node){
 if(node.userData.kasane)return 'kasane';
 if(node.material?.vertexColors&&node.geometry.attributes.color?.itemSize===3&&
  (node.userData.poolWater||paintFinishes.has(node.userData.finish)))return 'surface';
 return '';
}

// Frame, seam, entry and portal bevels have sub-10 µm ends. Import these unpainted
// structural layers in millimetres, then scale about the model origin in
// Sculta-Pipe. All reported bounds and GLB vertices remain in metres.
export function houseLayer(name,root,skip=[],instances){
 const mm=name==='frame'||name==='seams'||name==='portal'||name==='entry';
 const data=layer(root,skip,instances,mm?1000:1);
 if(data)data.transform=mm?' | scale(0.001,0.001,0.001)':'';
 return data;
}

export function layer(root,skip=[],instances,scale=1){
 const points=new Map(),vertices=[],lines=[],faces=[],v=new T.Vector3(),world=new T.Matrix4();
 let input=0,welded=0,colors;
 function draw(node,j,range){
  // Adjacent cabinet parts can share a corner without sharing topology.
  if(instances)points.clear();
  const {index,attributes:{position:p,color}}=node.geometry;
  const painted=paintOf(node);
  if(painted&&(!color||color.itemSize!==3||color.count!==p.count))throw Error('Missing '+painted+' colours in '+node.name);
  if(painted)colors??=[];
  placement(node,j,world);
  const reverse=world.determinant()<0;
  const {start,count}=range??node.geometry.drawRange;
  const end=Math.min(index?.count??p.count,start+count);
  for(let i=start;i+2<end;i+=3){
   input++;
   const tri=[];
   for(let k=i;k<i+3;k++){
    const vertex=index?index.getX(k):k;
    v.fromBufferAttribute(p,vertex).applyMatrix4(world);
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('Non-finite vertex in '+node.name);
    const key=[v.x,-v.z,v.y].map(x=>(x*scale).toFixed(7)).join(' ');
    if(!points.has(key)){
     points.set(key,vertices.length+1);
     lines.push('v '+key);
     const point=new T.Vector3(...key.split(' ').map(Number));
     vertices.push(point);
     // Reverse the OBJ axis swap before reducing to GLB Float32 precision.
     if(painted)colors.push(point.x/scale,point.z/scale,-point.y/scale,color.getX(vertex),color.getY(vertex),color.getZ(vertex));
    }
    tri.push(points.get(key));
   }
   // Triangles that collapse at OBJ precision have no surface normal.
   const [a,b,c]=tri.map(i=>vertices[i-1]);
   if(new T.Triangle(a,b,c).getArea()<1e-12)continue;
   if(sameWeldCell(a,b)||sameWeldCell(b,c)||sameWeldCell(c,a)){welded++;continue}
   faces.push('f '+(reverse?tri.reverse():tri).join(' '));
  }
 }
 function visit(node){
  if(skip.includes(node))return;
  if(node.isMesh)for(let j=0;j<(node.isInstancedMesh?node.count:1);j++)draw(node,j);
  node.children.forEach(visit);
 }
 if(instances)for(const [node,j,range] of instances)draw(node,j,range);
 else if(root)visit(root);
 if(!faces.length&&welded)throw Error('All '+welded+' OBJ triangles collapse at Sculta weld precision');
 if(!faces.length)return null;
 const bytes=new TextEncoder().encode(lines.concat(faces).join('\n')+'\n');
 return {bytes,input,triangles:faces.length,welded,colors:colors&&new Float32Array(colors)};
}

// Browser draw batches can contain touching but independent workpieces.
// Partition along the authored Sculta blank boundaries only. In particular,
// never use connectivity to split a continuous tapered sheet or a pane.
function* blankRanges(geometry,world){
 const {scultaCuts}=geometry.userData;
 if(!scultaCuts){
  yield [geometry.boundingBox.clone().applyMatrix4(world)];
  return;
 }
 const p=geometry.attributes.position,v=new T.Vector3();
 let start=0;
 for(const end of scultaCuts){
  if(geometry.index||end<=start||end%3||end>p.count)throw Error('Invalid Sculta blank in '+geometry.name);
  const box=new T.Box3();
  for(let i=start;i<end;i++)box.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(world));
  yield [box,{start,count:end-start}];
  start=end;
 }
 if(start!==p.count)throw Error('Incomplete Sculta blank in '+geometry.name);
}

// Sculta-Pipe mat() accepts display sRGB and converts to linear on GLB export.
// Retain the product of the mesh material and each individual instance tint.
const rgb=color=>color.clone().convertLinearToSRGB().toArray().map(n=>n.toFixed(6)).join(',');
export function detailedLayers(layers,summary){
 const result=[],world=new T.Matrix4();
 for(const [zone,group] of Object.entries(layers)){
  if(!group.visible){summary.hidden.push(zone);continue}
  const styles=new Map(),buckets=[];
  group.traverseVisible(node=>{
   if(!node.isMesh||!node.material.visible)return;
   const m=node.material;
   if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
   let component='';
   node.traverseAncestors(parent=>{if(parent.userData.kind==='public-wc')component='wc_'});
   const surface=zone==='soil'?'ground':node.userData.tent??(node.userData.poolWater?'water':
    m.blending===T.AdditiveBlending?'light':m.transparent?'glass':m.emissive?.getHex()?'light':
    (node.userData.finish??(m.metalness>.4?'metal':'matte')).toLowerCase());
   for(let j=0;j<(node.isInstancedMesh?node.count:1);j++){
    const color=new T.Color();
    if(node.instanceColor)node.getColorAt(j,color);
    color.multiply(m.color);
    if(zone==='soil')color.multiply(new T.Color(0x9e8362));
    let style='color=('+rgb(color)+'), metallic='+(m.metalness??0)+', roughness='+(m.roughness??1);
    if(m.transparent)style+=', alpha='+m.opacity;
    if(m.emissive?.getHex())style+=', emissive=('+rgb(m.emissive)+'), emissive_strength='+m.emissiveIntensity;
    if(m.side===T.DoubleSide)style+=', double_sided=true';
    const key=component+surface+' '+style+' '+paintOf(node);
    // Sculta welds coincident positions inside an asset. Keep touching
    // bodies in separate assets, with their original placements intact.
    // This partition is NOT a collision or fit test between assets.
    if(!styles.has(key))styles.set(key,[]);
    const batch=styles.get(key);
    placement(node,j,world);
    for(const [box,range] of blankRanges(node.geometry,world)){
     box.expandByScalar(1e-5);
     let bucket=batch.find(b=>!b.boxes.some(other=>other.intersectsBox(box)));
     if(!bucket){
      bucket={name:'detail_'+zone+'_'+component+surface+'_'+buckets.length,style,instances:[],boxes:[]};
      batch.push(bucket);buckets.push(bucket);
     }
     bucket.instances.push([node,j,range]);bucket.boxes.push(box);
    }
   }
  });
  if(!buckets.length)continue;
  const counts=summary.zones[zone]={instances:0,styles:styles.size,layers:buckets.length,input:0,triangles:0};
  for(const bucket of buckets){
   counts.instances+=bucket.instances.length;
   result.push({...bucket,counts});
  }
 }
 return result;
}

function verify(glb,parts,submitted,details){
 if(new TextDecoder().decode(glb.slice(0,4))!=='glTF')throw Error('Invalid GLB');
 const view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength);
 const scene=JSON.parse(new TextDecoder().decode(glb.subarray(20,20+view.getUint32(12,true))));
 if(view.getUint32(8,true)!==glb.length||scene.meshes.length!==submitted.size||
  new Set(scene.nodes.map(node=>node.name)).size!==submitted.size)throw Error('Missing layer');
 for(const {mesh,name} of scene.nodes){
  const part=parts[name],primitives=scene.meshes[mesh].primitives;
  const triangles=primitives.reduce((sum,p)=>sum+scene.accessors[p.indices].count/3,0);
  if(!part||triangles!==part.tris||triangles!==submitted.get(name))throw Error('Triangle mismatch in '+name+' · input '+submitted.get(name)+' · imported '+part?.tris+' · GLB '+triangles);
  if(!details)continue;
  const [x,y,z]=part.bbox_min,[u,v,w]=part.bbox_max;
  const close=(a,b)=>a.every((n,i)=>Math.abs(n-b[i])<1e-5);
  const pos=scene.accessors[primitives[0].attributes.POSITION];
  if(primitives.length!==1||scene.materials[primitives[0].material]?.name!==name||
   !close(pos.min,[x,z,-v])||!close(pos.max,[u,w,-y]))throw Error('Invalid material or bounds in '+name);
 }
}

export function gardenOptions(planting='kasane',trellis='auto'){
 if(!Object.hasOwn(plantings,planting))throw Error('Use --planting='+Object.keys(plantings).join('|'));
 if(!['auto','single','off'].includes(trellis))throw Error('Use --trellis=auto|single|off');
 const suffix=(planting==='kasane'?'':'-planting-'+planting)+(trellis==='auto'?'':'-trellis-'+trellis);
 return {planting,trellis,suffix};
}

export function gardenReport(room){
 const {purpose,mix}=room.programme??room.settings??{};
 const g=room.best?.gantry;
 if(!g&&purpose!=='garden'&&!mix?.includes('garden')&&!room.best?.items?.some(q=>q.purpose==='garden'))return;
 const {planting,trellis}=room.settings;
 const rings=g?.rings.map(({r,y},level)=>({level,r,y}))??[];
 const trays=[];
 if(g){
  const [ox,oz]=room.shell.world(0,0),[u,v]=room.shell.world(1,0);
  const rotation=Math.atan2(oz-v,u-ox);
  for(const {level,edge,index,x,z,w,d,h,bottom,service,yaw} of g.trays){
   const [X,Z]=room.shell.world(x,z);
   // Like the station list, local dimensions include the planting volume.
   // The GLB pose is the raised bottom centre, in metres with Y up.
   trays.push({index,level,edge,x,z,w,d,h,bottom,service,yaw,world:{x:X,y:bottom,z:Z,yaw:yaw+rotation}});
  }
 }
 return {planting,trellis,tiers:rings.length,trayCount:trays.length,rings,trays,clearance:g?.clearance,
  height:g?.height,plantArea:g?.plantArea,footArea:g?.footArea};
}

// Read the same gallery entry as play.js. Normalise once after explicit
// overrides, so the chosen style owns its initial furniture and railing.
export function studyOptions(argv){
 const option=(key,fallback)=>argv.find(q=>q.startsWith('--'+key+'='))?.split('=')[1]??fallback;
 const spaces=argv.indexOf('--spaces'),study=spaces>=0,details=argv.includes('--details');
 const id=option('example'),example=id==null?null:projectExample(id);
 if(id!=null&&!example)throw Error('Use --example=1…'+exampleProjects.length);
 if(example&&example.id!==argv[0])throw Error('Use preset '+example.id+' with this example');
 if(details&&!study)throw Error('Use --details with --spaces <seed>');
 if(!study&&(example||['cover','purpose','mix','places','screens','planting','trellis','fittings','style','lining'].some(k=>option(k)!=null)))
  throw Error('Use --spaces <seed> to export a programme');
 const sample=example?.settings??{},arg=study?argv[spaces+1]:null;
 const seed=arg!=null&&!arg.startsWith('--')?Number(arg):sample.seed??0;
 if(!Number.isInteger(seed)||seed<0||seed>2147483647)throw Error('Invalid --spaces seed');
 const {planting,trellis,suffix:gardenSuffix}=gardenOptions(option('planting',sample.planting),option('trellis',sample.trellis));
 const purpose=option('purpose',sample.purpose??'home'),cover=option('cover',sample.cover??'panels');
 const mix=option('mix',(sample.mix??[]).join(',')).split(',').filter(Boolean);
 const places=Number(option('places',sample.places??4)),screens=option('screens',sample.screens??'auto');
 if(!Object.hasOwn(purposes,purpose)||!['panels','canvas','film'].includes(cover)||!['auto','open','private'].includes(screens)||
  !Number.isInteger(places)||places<1||places>16||mix.length>2||mix.some(k=>!activities.includes(k)||k===purpose)||new Set(mix).size!==mix.length)
  throw Error('Invalid purpose, cover, screens, places or mix');
 const windows=option('windows',sample.windows??'day');
 if(!['day','wide','reference'].includes(windows))throw Error('Use --windows=day, wide or reference');
 const style=argv.includes('--timber')?'timber':option('style',sample.style??'capsule');
 const fittings=option('fittings',sample.fittings??'original');
 const lining=option('lining',sample.lining??'auto');
 if(!Object.hasOwn(interiorStyles,style))throw Error('Use --style='+Object.keys(interiorStyles).join('|'));
 const settings=spaceSettings({...sample,seed,windows,purpose,cover,mix,places,screens,planting,trellis,style,fittings,lining,
  cinema:argv.includes('--cinema')||!!sample.cinema,boiler:argv.includes('--electric')?'electric':option('boiler',sample.boiler),
  loungeMode:option('lounge',sample.loungeMode),level:argv.includes('--ground')?'ground':sample.level});
 if(settings.fittings!==fittings)throw Error('Invalid --fittings');
 if(settings.lining!==lining)throw Error('Invalid --lining');
 const finishSuffix=(style==='timber'||style!==(sample.style??'capsule')?'-'+style:'')+
  (fittings!=='original'||sample.fittings&&fittings!==sample.fittings?'-'+fittings:'')+(lining==='auto'?'':'-lining-'+lining);
 return {study,details,seed,exampleId:Number(id??0),exampleSystem:example?.system,settings,gardenSuffix,finishSuffix};
}

// A study GLB contains the interior layers only. Do not copy the full
// foundation or terrain through the water, or change either source mesh.
export function addStudyFloor(plan,zones,details){
 if(plan.canopy||zones.layers.floor)return;
 const rooms=[plan,plan.annex].filter(Boolean);
 const empty=!Object.keys(zones.layers).length;
 const floor=new T.Group();
 for(const room of rooms){
  if(!empty&&!(details&&room.best?.pool?.sunken))continue;
  const mesh=studyFloor(room,{finish(o,type){o.userData.finish=type}});
  floor.add(room===plan?mesh:annexPart(plan,mesh));
 }
 if(floor.children.length){zones.layers.floor=floor;zones.root.add(floor)}
}

function homeReport(plan,layers){
 const c=plan.best,stock=podiumStock(plan),net=c.hammock;
 const {permanent,capacity,unplaced}=plan.totals??c;
 return {podium:c.podium,secondary:c.secondary,loft:c.loft,beds:permanent,
  guestBeds:capacity-permanent,capacity,unplaced,
  chest:layers.living?.userData.chest?.litres??c.chestLitres,distribution:heatCassettePlan(plan),outlet:c.flue?.key,
  podiumStock:stock?{area:stock.area,covers:stock.covers,levels:stock.levels,
   count:stock.rows.reduce((n,r)=>n+r.count,0)}:undefined,
  deck:c.upper?{top:deckTop,soffit,hardArea:deckMeasure(c),upperArea:c.upperArea,highArea:c.highArea,
   landingHead:c.landingHead,netArea:net?.area??0,netCount:net?.nets.length??0,cordMetres:net?.cordMetres??0,
   nets:net?.nets.map(({box,sag,pitch})=>({box,sag,pitch}))}:undefined};
}

function poolReport(pool){
 if(!pool)return;
 const {mode,center,sunken,diameter,across,innerRadius,rim,top,bottom,base,waterY,waterDepth,waterArea,volume,litres}=pool;
 return {mode,center,sunken,diameter,across,innerRadius,rim,top,bottom,depth:top-bottom,base,waterY,waterDepth,waterArea,volume,litres};
}

function saunaReport(s){
 if(!s)return;
 const {benches,ceiling}=saunaLocal(s);
 // Keep the full geometric envelope separate from the room actually
 // enclosed beneath the flat lid. Neither figure subtracts fittings.
 const volume=ceiling?.gross??s.w*s.d*s.h;
 return {width:s.w,depth:s.depth??s.d,height:s.h,peak:s.section?.peak??s.h,area:s.area??s.w*s.d,volume,
  ceiling:ceiling?.under,roomVolume:ceiling?.volume??volume,above:ceiling?.above??0,
  benchAreas:benches.map(area),clear:s.clear,leafCount:s.leafCount,lightWidth:s.lightWidth,
  lightHeight:s.lightHeight,glassArea:s.glassArea,glassBefore:s.glassBefore};
}

export function studyReport(plan,layers){
 const {settings,rotation,best:c}=plan;
 const report={windows:settings.windows,outlet:c.flue?.key,foldingChairs:c.chairs?.length,
  cells:[...plan.windows.cells],glazedPanelArea:plan.windows.area,settings,rotation};
 if(plan.canopy){
  const {area,length,flap,seal,bars}=plan.canopy;
  report.tent={area,length,flap,seal,bars:bars.length};
 }
 if(!c.activity)report.home=homeReport(plan,layers);
 report.programmes=[plan,plan.annex].filter(Boolean).map(room=>{
  const b=room.best;
  return {name:room.programme?.purpose??room.settings?.purpose??room.mode,places:b?.places??b?.capacity??room.capacity,missing:b?.unplaced,
   wcStatus:b?.wcStatus,publicWC:b?.publicWC?{width:b.publicWC.w,depth:b.publicWC.d,height:b.publicWC.h,
    serviceArea:area(b.publicWC.serviceShape??[]),builtInShape:b.publicWC.builtInShape,
    serviceShape:b.publicWC.serviceShape,bevel:b.publicWC.bevel,towelCabinet:b.publicWC.towels?.shape,
    door:b.publicWC.door,pan:b.publicWC.wcCenter,basin:b.publicWC.basinCenter}:undefined,
   garden:gardenReport(room),pool:poolReport(b?.pool),sauna:saunaReport(b?.sauna),
   lounger:b?.lounger?{length:b.lounger.length,width:b.lounger.width}:undefined,
   absent:b?.absent,items:b?.items?.map(({purpose,kind,x,z,w,d,h,yaw,seats})=>({purpose,kind,x,z,w,d,h,yaw,seats}))};
 });
 return report;
}

// The regular export is the shell study. In a combined presentation model
// the tent owns its ribs. Cut the deck as in the live walk before exporting.
export function externalLayers(stage,plan){
 if(plan?.canopy)return [];
 const {deck,entryPreview:entry,furniturePreview,interior,profile,portal,panels}=stage;
 const door=entry?.userData.swing?.pivot;
 return [
   ['frame',stage.group,[deck,interior,profile,portal,...panels],'0.53,0.28,0.12'],
   ['portal',portal,[],'0.5,0.24,0.09'],
   ['foundation',deck,[entry,furniturePreview].filter(Boolean),'0.63,0.42,0.22'],
   ...(furniturePreview?[['terrace_set',furniturePreview,[],'0.28,0.42,0.35']]:[]),
   ['entry',entry,[door],'0.36,0.21,0.12'],
   ['door',door,[],'0.59,0.31,0.12'],
   ['lining',interior,[],'0.74,0.54,0.31'],
   ['seams',profile,[],'0.09,0.12,0.14'],
   ['facade',{children:panels.filter(p=>p.userData.finish!==2)},[],'0.2,0.32,0.36'],
   ...(panels.some(p=>p.userData.finish===2)?[['glazing',{children:panels.filter(p=>p.userData.finish===2)},[],'0.42,0.64,0.73']]:[])
  ].map(([name,node,skip,color])=>({name,node,skip,style:'color=('+color+')'+
   (plan&&name==='glazing'?', alpha=0.28, double_sided=true':'')}));
}

export function presentationFloor(stage,plan){
 const floors=[plan,plan.annex].filter(Boolean).map(room=>poolFloor(stage,room)).filter(Boolean);
 for(const floor of floors)floor.show(true);
 return ()=>{for(const floor of floors.reverse())floor.dispose()};
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv[2]==='--timber'){
  const {bakeTimber}=await import('./sculta-timber.mjs');
  await bakeTimber({houseLayer,detailedLayers,verify},process.argv[3]);
 }else await bakeHouses();
}
async function bakeHouses(){
const {study,details,seed,exampleId,exampleSystem,settings,gardenSuffix,finishSuffix}=studyOptions(process.argv.slice(2));
const linked=!study&&linkedShape(process.argv[2]);
const complete=process.argv.includes('--complete');
if(complete&&!details&&!linked)throw Error('Use --complete with a linked shape or --spaces --details');
const {purpose:use,cover,mix,places,screens}=settings;
const engine=await loadSculta();
await mkdir('outputs/sculta',{recursive:true});
for(const system of ['hexa','tria','zome'])for(const preset of process.argv[2]==='all'?designs.map(d=>d[0]):[process.argv[2]??(system==='hexa'?'hd6':'vaulted')]){

 if(!/^[a-zA-Z0-9_-]+$/.test(preset))throw Error('Invalid preset name');
 if(linked&&system!==linked.system)continue;
 if(study&&system!==(exampleSystem??(['twins','gallery11','duet'].includes(preset)?'hexa':({h:'hexa',t:'tria',z:'zome'})[preset[0]])))continue;
 const config=exampleId?exampleDesign({...projectExample(String(exampleId)),id:preset,system,settings}):
  study?catalogDesign(preset,system):linked||makeDesign(preset,system);
 const belt=process.argv.indexOf('--belt');
 if(study&&belt>0){
  const next=Number(process.argv[belt+1]);
  config.nodes[0].h+=config.skirtHeight-next;config.skirtHeight=next;
 }
 const stage=build(config);
 let zones,studyData,glazing,restoreFloor;
 // Public shape links start with the same room and automatic glass as play.js.
 // Keep the all-designs geometry audit independent of the interior search.
 const plan=study||linked?spaceStudy(stage.model,study?settings:projectExample('16').settings,spaceEntry(stage)):null;
 if(plan?.windows&&!plan.canopy){
  stage.setGlazing(plan.windows.cells);
  stage.group.updateMatrixWorld(true);
  glazing={cells:[...stage.glassCells],panelArea:plan.windows.area};
 }
 if(study){
  if(!plan.best)throw Error('No layout for '+preset+' · '+plan.error);
  if(plan.settings.boiler?.startsWith('shared-'))plan.underfloor=underfloorPlan(stage,plan);
  zones=details?detailAssembly(plan):zoneAssembly(plan);
  if(plan.canopy){
   zones.layers.tent=tentModel(plan);
   zones.layers.soil=pitchModel(plan);
   zones.root.add(zones.layers.tent,zones.layers.soil);
  }else if(complete&&stage.deck)restoreFloor=presentationFloor(stage,plan);
  else addStudyFloor(plan,zones,details);
  const [ox,oz]=plan.shell.world(0,0),[x,z]=plan.shell.world(1,0);
  zones.root.position.set(ox,0,oz);zones.root.rotation.y=Math.atan2(oz-z,x-ox);
  studyData=studyReport(plan,zones.layers);
  zones.root.updateMatrixWorld(true);
 }
 const session=engine.createSession(),commands=[],submitted=new Map();
 const summary=details?{seed,assembly:'visual',grouping:'zone/material/disjoint bounds',
  interPartCollisionsChecked:false,hidden:[],zones:{}}:undefined;
 try{
  const layers=details?detailedLayers(zones.layers,summary):study?Object.entries(zones.layers).flatMap(([name,group])=>group.children.map((node,index)=>{
   return {name:'zone_'+name+'_'+index,node,style:'color=('+rgb(node.material?.color??new T.Color(0x706154))+')'};
  })):externalLayers(stage,complete?plan:undefined);
  if(study&&complete)layers.push(...externalLayers(stage,plan));
  // The WASM asset table is bounded. Load a short batch into the persistent
  // scene before reusing those upload slots, even for the analytical stairs.
  let obs;
  const warnings=new Set(),welded={},paint=new Map();
  function flush(){
   if(!commands.length)return;
   obs=session.eval(commands.join('\n'),{strict:false});
   for(const warning of obs.warnings)warnings.add(warning);
   commands.length=0;
  }
  for(const {name,node,skip,style,instances,counts} of layers){
   const data=houseLayer(name,node,skip,instances);
   if(!data){
    if(counts)throw Error('Empty detail layer '+name);
    continue;
   }
   if(counts){counts.input+=data.input;counts.triangles+=data.triangles}
   if(data.welded)welded[name]=data.welded;
   if(details&&data.colors)paint.set(name,data.colors);
   const file='slot_'+commands.length+'.obj';
   session.insertAsset(file,data.bytes);
   submitted.set(name,data.triangles);
   commands.push(name+' = load("'+file+'")'+data.transform+' | mat("'+name+'",'+style+')');
   if(commands.length===24)flush();
  }
  flush();
  if(!obs)throw Error('No visible layers');
  const parts=Object.values(obs.parts);
  if(parts.length!==submitted.size||parts.some(p=>!p.tris||p.nan_verts||p.degenerate_faces))throw Error(obs.text);
  let glb=session.exportSceneBytes('glb');
  verify(glb,obs.parts,submitted,details);
  if(paint.size){
   summary.vertexColors={};
   glb=withVertexColors(glb,paint,summary.vertexColors);
   verify(glb,obs.parts,submitted,details);
  }
  const activitySuffix=study&&(exampleId||use!=='home'||cover!=='panels'||mix.length||screens!=='auto')?
   '-'+[exampleId?'example'+exampleId:'',studyData.settings.purpose,...mix,cover,places,screens].filter(Boolean).join('-'):'';
  const path='outputs/sculta/'+system+'-'+preset+(study?'-spaces-'+seed+(zones.layers.loft?'-upper':'-ground')+(belt>0?'-'+config.skirtHeight:'')+(studyData.windows==='day'?'':'-'+studyData.windows)+(studyData.settings.cinema?'-cinema':'')+finishSuffix+(studyData.settings.boiler!=='gas'?'-'+studyData.settings.boiler:'')+(studyData.home?.podium?'-podium':'')+activitySuffix+gardenSuffix+(details?'-details':''):'')+(complete?'-complete':'');
  await writeFile(path+'.glb',glb);
  await writeFile(path+'.json',JSON.stringify({parts:obs.parts,warnings:[...warnings],welded,summary,glazing,study:studyData},null,2));
  console.log(path,warnings.size,'diagnostics',parts.length,'layers',parts.reduce((s,p)=>s+p.tris,0),'triangles',glb.length,'bytes',
   Object.values(welded).reduce((a,b)=>a+b,0),'triangles omitted at Sculta weld precision');
 }finally{session.free();restoreFloor?.();zones?.dispose()}
}
}
