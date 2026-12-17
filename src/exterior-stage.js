import {detailEntrance} from './model-details.js';
import {settingPlan} from './setting-plan.js';
import {cassetteProfile,liningGeometry,veneerAxes} from './entry-lining.js';
import {liningFaces} from './panel-lining.js';
import {windowSection,paneTriangles} from './window-section.js';
import {zomeSkin} from './zome-skin.js';
import {skirtFinish} from './skirt-finish.js';
import {referenceGlazing} from './reference-glazing.js';
import {withOpening} from './opening-model.js';
import {markJoints} from './frame-shading.js';
import {frameMembers} from './frame-members.js';
import {baseMeshes,constructionBase} from './construction-base.js';
import {railProblem} from './joint-focus.js';
import {enterInterior} from './interior-view.js';
import * as T from 'three';
import {waterOverlay} from './water-view.js';
import {RenderBudget,renderPreference,setRenderPreference,renderRatio} from './render-budget.js';
import {makeClearing,lightScene} from './clearing.js';
import {facadeProfile} from './facade-profile.js';
import {softwood,cladding} from './exterior-materials.js';
import {buildFurniture} from './furniture-preview.js';
import {contains,deckPlan,deckMaterials,deckGround} from './deck.js';
import {cutMesh,locateEntry,previewTriangle} from './entry-cut.js';
import {buildEntry} from './entry-preview.js';
import {Stage} from './scene.js';
import {scaleBlocks} from './scale-blocks.js';
import {RealismLayer} from './procedural-looks.js';
const v=p=>new T.Vector3(...p);
function buffer(){return {positions:[],uv:[],edgeIds:[]}}
function addRail(batch,r,faces=r.solid.surfaces,offset=0){
 const along=v(r.frame.u),side=v(r.frame.side),normal=v(r.frame.n),origin=v(r.a);
 // The bottom mitres of the TD7 contain slivers below the resolution of
 // the preview. Filter the Float32 triangle and its pick ID together, as
 // for the opening. The double-precision cutting surfaces stay intact.
 const tri=new T.Triangle();
 const read=(to,p)=>to.set(Math.fround(p[0]),Math.fround(p[1]),Math.fround(p[2]));
 for(const face of faces)for(let k=1;k+1<face.length;k++){
  read(tri.a,face[0]);read(tri.b,face[k]);read(tri.c,face[k+1]);
  if(!previewTriangle(tri))continue;
  for(const p of [face[0],face[k],face[k+1]]){
   const q=v(p).sub(origin);batch.positions.push(...p);batch.uv.push(q.dot(along)*.72+offset+r.index*.391,4*(q.dot(side)+q.dot(normal))+r.index*.153);
  }batch.edgeIds.push(r.index)
 }
}
function geometry(b){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g}

// Diagrammatic intake slots on the visible TRIA base course. The floor
// model remains unperforated until a ventilation section is specified.
function triaIntakes(model,excluded,mat){
 if(model.system!=='tria')return null;
 const part=model.parts?.find(p=>p.dir!=='top');
 if(!part)return null;
 const centre=f=>f.p.reduce((s,p)=>s.map((v,i)=>v+p[i]/f.p.length),[0,0,0]);
 const candidates=model.faces.filter(f=>f.kind==='skirt'&&!excluded.has(f.faceKey)&&f.n?.[2]>.5)
  .map(f=>({f,c:centre(f)}));
 const group=new T.Group();
 for(const sign of [-1,1]){
  const choice=candidates.filter(({c})=>sign*(c[0]-part.x)>0)
   .sort((a,b)=>Math.abs(a.c[0]-part.x-sign*part.w*.28)-Math.abs(b.c[0]-part.x-sign*part.w*.28))[0];
  if(!choice)continue;
  const {f,c}=choice,normal=new T.Vector3(...f.n),across=new T.Vector3(normal.z,0,-normal.x).normalize();
  const edge=Math.min(...f.p.map((p,i)=>Math.hypot(p[0]-f.p[(i+1)%f.p.length][0],p[2]-f.p[(i+1)%f.p.length][2])));
  const width=Math.min(.18,edge*.35);
  if(width<.06)continue;
  const points=[],p=new T.Vector3(...c).addScaledVector(normal,.006);
  for(const triangle of [[[-1,-1],[1,-1],[1,1]],[[-1,-1],[1,1],[-1,1]]]){
   for(const [x,y] of triangle){
    const q=p.clone().addScaledVector(across,x*width/2).addScaledVector(new T.Vector3(0,1,0),y*.009);
    points.push(...q);
   }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals();
  const slot=new T.Mesh(geo,mat);slot.name='Схема приточного отверстия TRIA';group.add(slot);
 }
 return group.children.length?group:null;
}

// Orbit clearance is measured from the fitted subject, not the origin.
// Keep a closer bound for small houses and leave room for every full layout.
export function orbitLimit(fit,overview=0){
 return Math.max(fit+Math.min(12,fit*.3),Math.min(41,Math.max(28,fit*1.86)),overview>0?overview+4:0);
}
// OrbitControls dollies along a fixed ray. Translate both ends of that
// ray together so wheel, pinch and programmatic zoom keep the same angles.
export function trackOverview({wide,home,distance},target,eye){
 const t=T.MathUtils.smoothstep(eye.distanceTo(target)/distance,.58,1);
 eye.sub(target);
 target.lerpVectors(home,wide,t);
 eye.add(target);
}
export class ExteriorStage extends Stage{
 orbitChanged(){
  // Trackpad and pointer events can outnumber visible frames several times.
  if(!this.orbitFrame)this.orbitFrame=requestAnimationFrame(()=>{this.orbitFrame=0;this.draw()});
 }
 setGraphics(value){
  this.graphics.select(setRenderPreference(value));
  this.renderTier=this.graphics.tier;
  this.r.shadowMap.needsUpdate=true;
  this.spaceScene?.invalidate();
  this.draw();
 }
 viewport(kind,camera){
  if(!this.graphics||this.snapshotActive||this.exportingFrame)return;
  camera.updateMatrixWorld();
  const g=this.graphics;
  if(document.hidden)g.reset();
  else if(g.kind!==kind||this.lastCamera!==camera||!this.lastPose.equals(camera.matrixWorld)||this.lastZoom!==camera.zoom){
   this.renderTier=g.frame(kind,performance.now());
   this.lastCamera=camera;this.lastZoom=camera.zoom;
   this.lastPose.copy(camera.matrixWorld);
  }
  const size=this.r.getSize(this.bufferSize);
  const ratio=renderRatio(size.x,size.y,devicePixelRatio,this.renderTier,kind);
  if(this.r.getPixelRatio()!==ratio)this.r.setPixelRatio(ratio);
 }
 async setRealistic(on){
  this.qualityDisabled=!on;
  if(!on){
   this.qualityMode?.dispose();this.qualityMode=null;this.draw();return;
  }
  if(this.qualityMode)return;
  const {QualityMode}=await import('./quality-mode.js');
  if(this.qualityDisabled||this.qualityMode||(!this.filled&&!this.r.isWebGLRenderer))return;
  const mode=await QualityMode.create(this);
  if(!mode){
   if(!this.qualityDisabled&&!this.qualityMode)return this.setRealistic(true);
   return;
  }
  this.qualityMode=mode;
  try{this.draw()}catch(error){this.qualityMode=null;mode.dispose();this.draw();throw error}
 }
 constructor(canvas,onSelect){super(canvas,hit=>onSelect(hit.id,hit.edge,hit.cell),null,softwood);this.badWood=new T.MeshStandardMaterial({color:0xe75a39,roughness:.9});this.badAxis=new T.LineBasicMaterial({color:0xff6854});
 this.wood.forEach((m,i)=>{m.roughness=.76;m.color.setHex([0xe6ded3,0xd6cbbd,0xebe0d5,0xddd1c4][i])});
 this.activeWood=this.wood.map((m,i)=>{const c=m.clone();c.color.setHex([0xffffff,0xf4e4d5,0xfff5e6,0xf9f0e8][i]);return c});
 this.timeOfDay='day';
 this.graphics=new RenderBudget(renderPreference());this.renderTier=this.graphics.tier;
 this.lastPose=new T.Matrix4();this.bufferSize=new T.Vector2();
 this.jointOutline=new T.LineBasicMaterial({color:0x533116});
 this.selectedAxis=new T.LineBasicMaterial({color:0xffe366,depthTest:false});
 this.contactMaterial=new T.MeshBasicMaterial({color:0x59deff,side:T.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false});
 this.postWood=this.wood[0].clone();this.postWood.color.setHex(0xf2e5d6);this.postWood.side=T.DoubleSide;
 this.seamWood=this.wood.map((m,i)=>{const c=m.clone();c.color.setHex([0xd6b598,0xe4c8aa,0xd2ad8e,0xe0bc9b][i]);return c});
 this.fills=cladding();
 this.doorWood=this.postWood.clone();this.doorWood.color.setHex(0xe4c49c);
 this.frameWood=this.postWood.clone();this.frameWood.color.setHex(0xc9a580);
 this.entryGlass=this.fills[2].clone();this.entryGlass.color.setHex(0x739ab4);this.entryGlass.opacity=.46;
 this.footWood=[0xe6cfaa,0xf2ddbd].map(color=>new T.MeshStandardMaterial({color,map:this.texture,roughness:.88,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
 this.triaPlinth=[0x595b5e,0x73767a].map(color=>new T.MeshStandardMaterial({color,roughness:.81,metalness:.16,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
 this.skirtWood=this.footWood;
 this.skirtDetailMaterials=[1,.84,.64,.78].map(tone=>{
  const material=this.footWood[0].clone();
  material.color.multiplyScalar(tone);
  return material;
 });
 this.interiorPlywood=new T.MeshStandardMaterial({color:0xe9cda9,map:this.texture,roughness:.88,side:T.DoubleSide});
 // The wall wins the depth test from indoors, even where an external
 // fold touches it at a grazing angle. Both sides of the roof are exterior.
 this.roofFills=this.fills.slice(0,2).map(source=>{
  const mat=source.clone();
  mat.polygonOffset=false;
  return mat;
 });
 this.windowLight=new T.PointLight(0xffba70,0,4.8,2);
 this.scene.add(this.windowLight);
 lightScene(this,'frame');
 this.profileMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.FrontSide,roughness:.52,metalness:.23,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
 this.entryProfile=this.profileMaterial.clone();this.entryProfile.side=T.FrontSide;
 this.roofProfile=this.entryProfile.clone();
 this.roofProfile.polygonOffsetFactor=0;
 this.roofProfile.polygonOffsetUnits=-1;
 this.lining=this.interiorPlywood.clone();
 this.lining.polygonOffset=true;
 this.lining.polygonOffsetFactor=-2;
 this.lining.polygonOffsetUnits=-3;
 this.revealBack=this.lining.clone();
 this.revealBack.side=T.BackSide;
 // The reference entry has a separate plywood liner. Its exposed folds
 // belong to the exterior finish, including the sides of the raised head.
 this.cassetteBack=new T.MeshStandardMaterial({color:0x34373a,roughness:.72,metalness:.18,
  side:T.BackSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
 this.innerTrim=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
 this.trim=new T.MeshStandardMaterial({color:0x24272a,roughness:.6});
 this.realism=new RealismLayer(this);
 }
 startInterior(pad,kind=this.filled?'dome':'frame',roomWalk){
  if(!this.model||this.walk)return;
  const furnished=kind==='reference';
  if(furnished&&!roomWalk)return;
  this.endPortPick();
  this.r.localClippingEnabled=false;
  this.enteringWalk=true;
  this.referenceRoom=furnished;
  this.walkKind=kind;
  try{
   this.homeDirty=false;this.syncGenerated?.();
   this.generatedHome?.display();
   this.walk=enterInterior(this,pad,furnished,roomWalk);
  }finally{this.enteringWalk=false}
  this.onInterior?.(true);
 }
 exitInterior(){
  if(!this.walk)return;
  const walk=this.walk;this.walk=null;this.referenceRoom=false;
  this.r.localClippingEnabled=!!this.cutaway;
  walk.dispose();
  this.walkKind=null;this.homeDirty=true;
  this.onInterior?.(false,walk.kind);this.draw();
 }
 setCutaway(on){
 this.exitInterior();
 this.cutaway=on;this.sectionPlane??=new T.Plane();this.r.localClippingEnabled=on;
 this.r.shadowMap.needsUpdate=true;
 const planes=on?[this.sectionPlane]:null;
 this.shellOutlet?.clip(planes);
 for(const mat of [this.profileMaterial,this.entryProfile,this.roofProfile,...this.roofFills,this.innerTrim,this.interiorPlywood,this.revealBack,this.cassetteBack,this.lining,this.trim,...this.fills,...this.wood,...this.activeWood,...this.seamWood,this.chosen,this.badWood,this.badAxis,this.selectedAxis,this.jointOutline,this.contactMaterial,this.postWood,this.doorWood,this.frameWood,this.entryGlass].filter(Boolean)){mat.clippingPlanes=planes;mat.clipShadows=on}
 this.waterGroup?.traverse(o=>{if(o.material){o.material.clippingPlanes=planes;o.material.needsUpdate=true}});
 this.draw()
 }
 updateSection(){
 const p=this.model?.parts.find(part=>part.id===this.selected);if(!p||!this.cutaway)return;
 // A vertical section through the selected dome, with the near half removed as the view rotates.
 const a=this.controls.getAzimuthalAngle(),n=this.sectionPlane.normal;
 n.set(-Math.sin(a),0,-Math.cos(a));this.sectionPlane.constant=-(n.x*p.x+n.z*p.z);
 }
 showStudy(study){
  if(this.studyGroup){
   this.studyGroup.removeFromParent();
   this.studyGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
   this.studyGroup=null;
  }
  if(study?.mass && this.group){
   const group=this.studyGroup=new T.Group();
   this.group.add(group);
   const overlay={depthTest:false,depthWrite:false,transparent:true};
   const center=new T.Mesh(new T.SphereGeometry(.085,16,12),new T.MeshBasicMaterial({...overlay,color:0x36dcff}));
   center.position.copy(v(study.center));center.renderOrder=101;group.add(center);
   for(const p of study.sites){
    const axis=new T.BufferGeometry().setFromPoints([v(p),v([p[0],0,p[2]])]);
    const line=new T.Line(axis,new T.LineDashedMaterial({...overlay,color:0xffed8b,dashSize:.12,gapSize:.06}));
    line.computeLineDistances();line.renderOrder=100;group.add(line);
   }
  }
  this.draw();
 }
 setScaleVisible(on){
  this.exitInterior();
  this.scaleGuide??=scaleBlocks(this);
  this.scaleGuide.group.visible=on;
  this.draw();
 }
 setTime(key){
  this.timeOfDay=['day','evening','night'].includes(key)?key:'day';
  this.syncLandscape();
 }
 prepareSite(){
  if(this.timeOfDay===this.clearingKey)return;
  if(this.loading?.key!==this.timeOfDay)this.landscapeReady=this.loadLandscape(this.timeOfDay);
  return this.landscapeReady;
 }
 async loadLandscape(key){
  const request=this.loading={key};
  this.onLighting?.('loading',key);
  let next;
  try{next=await makeClearing(key)}
  catch(error){
   if(this.loading!==request)return;
   this.loading=null;
   this.timeOfDay=this.clearingKey??'day';
   this.onLighting?.('error',this.timeOfDay);
   return;
  }
  if(this.loading!==request){next.dispose();return}
  this.loading=null;
  this.clearing?.dispose();
  this.clearing=next;
  this.clearingKey=key;
  this.landscape=next.sky;
  for(const mat of [...this.fills,this.entryGlass].filter(Boolean)){
   if(!mat.envMap)mat.needsUpdate=true;
   mat.envMap=next.reflection;
  }
  this.scene.add(this.landscape);
  this.realism?.sync();
  this.syncLandscape();
  this.draw();
  this.onLighting?.('ready',key);
 }
 syncLandscape(){
  if(!this.cam)return;
  if(this.filled&&(!this.planning||this.previewingSite)&&this.timeOfDay!==this.loading?.key){
   if(this.timeOfDay!==this.clearingKey)this.prepareSite();
   else if(this.loading){
    this.loading=null;
    this.onLighting?.('ready',this.clearingKey);
   }
  }
  const light=this.filled&&this.clearingKey||'frame';
  if(light!==this.activeLight){lightScene(this,light);this.realism?.setLighting(light);this.activeLight=light}
  if(!this.landscape)return;
  this.landscape.visible=this.filled;
  this.scene.fog=this.filled?this.clearing?.fog??null:null;
  if(!this.model)return;
  const [x,,z]=this.model.bounds;
  const scale=Math.max(1,this.controls.maxDistance/65);
  this.landscape.scale.setScalar(1);
  this.landscape.position.set(0,deckGround,0);
 }
 setAccessories(options={}){
  const next={...options};
  if(JSON.stringify(next)===JSON.stringify(this.accessories))return;
  this.exitInterior();
  this.accessories=next;
  const refit=this.cam&&this.model&&Math.abs(this.controls.getDistance()-this.fitDistance)<.001;
  this.deck?.removeFromParent();
  this.deck?.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});
  this.deck=null;this.entryPreview=null;this.furniturePreview=null;
  this.portal?.removeFromParent();
  this.portal?.traverse(o=>o.geometry?.dispose());this.portal=null;
  if(!this.model)return;
  this.syncDeck();
  this.applyEntry();
  this.realism?.sync();
  this.r.shadowMap.needsUpdate=true;
  if(refit)this.fit(false);
  else this.draw();
 }
 syncDeck(){
  this.syncLandscape();
  if(this.grid)this.grid.visible=!this.filled;
  if((this.filled||(this.accessories?.entry&&this.accessories.entry!=='none'))&&this.model&&!this.deck){
   this.plans=deckPlan(this.model,this.accessories?.deck);
   if(this.plans.length){
    this.deckFinishes??=deckMaterials(this.texture);
    this.entryPreview=buildEntry(this.plans,this.accessories,{
     ...this.deckFinishes,beam:this.postWood??this.deckFinishes.beam,skin:this.fills[0],profile:this.roofProfile??this.profileMaterial,entryProfile:this.entryProfile,innerTrim:this.innerTrim,trim:this.trim,glass:this.entryGlass??this.fills[2],doorWood:this.doorWood,frameWood:this.frameWood,lining:this.lining
    },this.model.faces,{system:this.model.system,hd6:this.model.hd6,hd6Scale:this.model.hd6Scale,firstFloor:this.model.firstFloor,skirtHeight:this.model.skirtHeight,width:this.model.rails.settings?.width,depth:this.model.rails.effectiveDepth});
    const base=constructionBase(this.model,{...this.accessories,deck:this.plans[0].width},this.plans,this.entryPreview?.userData);
    if(base.vestibuleFloors.length){
     this.entryPreview.userData.floorBeyondDeck=base.vestibuleFloors.some(part=>part.p.some(([x,,z])=>
      !this.plans.some(plan=>contains(plan.rim,new T.Vector2(x,z)))));
    }
    this.deck=baseMeshes(base,this.deckFinishes);
    this.portal=this.entryPreview?.userData.portal;
    if(this.portal)this.group.add(this.portal);
    detailEntrance(this.entryPreview,this.deckFinishes.steel);
    if(this.entryPreview)this.deck.add(this.entryPreview);
    this.furniturePreview=buildFurniture(this.plans,this.accessories,this.deckFinishes);
    if(this.furniturePreview)this.deck.add(this.furniturePreview);
    this.group.add(this.deck);
   }
  }
  if(this.deck)this.deck.visible=this.filled;
  if(this.portal)this.portal.visible=!this.filled;
  if(this.shadowGround){
   this.shadowGround.visible=!this.filled;this.shadowGround.position.y=this.filled&&this.deck?deckGround:-.021;
   this.shadowGround.material.opacity=this.filled ? .46 : .22;
  }
  this.realism?.sync();
 }
 setFilled(on){
  this.exitInterior();
  const refit=!!this.siteOrbit||this.cam&&this.model&&Math.abs(this.controls.getDistance()-this.fitDistance)<.001;
  const initialView=refit&&Math.abs(this.controls.getPolarAngle()-this.initialPolar)<.001&&
    Math.abs(this.controls.getAzimuthalAngle()-this.initialAzimuth)<.001;
  if(this.qualityMode&&this.filled!==on){this.qualityMode.dispose();this.qualityMode=null}
  this.filled=on;this.homeDirty=true;
  this.syncDeck();
  this.applyEntry();
  for(const mat of this.fills){mat.colorWrite=on;mat.depthWrite=on&&!mat.transparent}
  // Keep invisible panels available for ray picking, but out of the shadow pass.
  for(const panel of this.panels??[])panel.castShadow=on&&!panel.material.transparent;
  if(this.profile)this.profile.visible=on;
  if(this.interior)this.interior.visible=on;
  if(this.windowLight)this.windowLight.visible=on&&this.glassCells?.size>0;
  this.r.shadowMap.needsUpdate=true;
  this.selectDome(this.selected);
  if(refit)this.fit(initialView)
 }
 clearWaterView(){
  const g=this.waterGroup;if(!g)return;
  g.removeFromParent();g.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.waterGroup=null
 }
 setWaterView(on){
  this.waterView=on;this.clearWaterView();
  if(on&&this.model&&this.group){
   this.waterGroup=waterOverlay(this.model);
   if(this.cutaway)this.waterGroup.traverse(o=>{if(o.material)o.material.clippingPlanes=[this.sectionPlane]});
   this.group.add(this.waterGroup)
  }
  this.draw()
 }
 show(m,selected,fit=false,keepView=false,glazing=null){
  this.exitInterior();
  this.shellOutlet?.dispose();
 const previousOrbit=this.siteOrbit;
 const offset=previousOrbit&&this.cam.position.clone().sub(this.controls.target);
 const finishingDeck=this.filled&&!this.deck&&this.model?.strictPanels?.complete===false&&m.strictPanels?.complete;
 this.clearWaterView();
 this.scaleGuide??=scaleBlocks(this);
 this.scaleGuide.update(m.parts);
 this.model=m;this.selected=selected;this.candidates=[];this.highlight=null;this.contacts=null;if(this.group){this.scene.remove(this.group);this.group.traverse(o=>{o.userData.uncut?.geometry.dispose();o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()})}
 const g=this.group=new T.Group();this.scene.add(g);
 this.deck=null;this.entryPreview=null;this.furniturePreview=null;this.plans=[];this.portal=null;this.syncDeck();
 // The same exposed surfaces support picking in either display mode.
 this.panels=[];
 this.buildPanels(glazing);
 this.drawnFrame=null;
 this.r.shadowMap.needsUpdate=true;
 this.applyEntry();
 this.setWaterView(this.waterView);this.selectDome(selected);
 if(previousOrbit&&this.filled){
  // A size edit changes the plots but should never reset the viewing direction.
  this.overview(offset);
 }else if(!keepView||!this.started||fit||finishingDeck)this.fit(!this.started||fit||finishingDeck);
 this.started=true;
 }
 buildFrameMeshes(m){
 const g=this.group;
 for(const obj of this.candidates)if(!this.panels.includes(obj)){obj.removeFromParent();obj.geometry.dispose()}
 this.candidates=[...this.panels];
 this.drawnFrame=m;this.members=frameMembers(m);
 // Replace the box previews by the fitted faces in the same local coordinates.
 // Portal meshes are independent of the deck and remain pickable in frame mode.
 if(this.portal&&m.opening){
  this.portal.updateWorldMatrix(true,true);
  this.portal.traverse(o=>{
   if(o.userData.frameIndex==null)return;
   const q=m.opening.members[-1-o.userData.frameIndex];
   if(!q?.length||q.portalSide!=null)return;
   const inv=o.matrixWorld.clone().invert(),b=buffer(),tri=new T.Triangle();
   // Intersecting cuts can leave sub-micron slivers in the polygon fan.
   // Test the actual Float32 preview, keeping the timber surfaces and IDs intact.
   for(const face of q.surfaces){
    const points=face.map(p=>{
     const t=v(p).applyMatrix4(inv);
     return t.set(Math.fround(t.x),Math.fround(t.y),Math.fround(t.z));
    });
    for(let i=2;i<points.length;i++){
     const a=points[0],u=points[i-1],w=points[i];
     if(!previewTriangle(tri.set(a,u,w)))continue;
     for(const t of [a,u,w]){b.positions.push(t.x,t.y,t.z);b.uv.push(t.z,t.x+t.y)}
    }
   }
   const old=o.geometry;o.geometry=geometry(b);old.dispose();
  });
 }
 this.entryRails=new Set((m.opening?.changed??[]).map(r=>r.index));
 const middle=new Set(m.faces.filter(f=>f.middle).map(f=>f.faceKey));
 const batches=new Map(),bad=buffer();
 for(const r of m.rails.rails){
  if(!r.solid.valid){bad.positions.push(...r.a,...r.b);bad.edgeIds.push(r.index);continue}
  const owners=r.owners,warn=railProblem(r),insert=r.signature.split(',').some(k=>middle.has(k));
  const append=(variant,faces,offset)=>{
   const key=[owners.join('/'),variant,+warn,+insert].join(':');
   if(!batches.has(key))batches.set(key,{...buffer(),owners,variant,warn,insert});
   addRail(batches.get(key),r,faces,offset);
  };
  if(r.bundle){
   const outer=new Set(r.solid.surfaces);
   for(const [i,piece] of r.solid.pieces.entries())append(i,piece.filter(face=>outer.has(face)),i*.37);
  }else append(r.index%4);

 }
 for(const b of batches.values()){const mesh=new T.Mesh(geometry(b),this.wood[b.variant]);mesh.userData={owners:b.owners,variant:b.variant,warn:b.warn,insert:b.insert,edgeIds:b.edgeIds};mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);this.candidates.push(mesh)}
 if(bad.edgeIds.length){const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(bad.positions,3));
  const line=new T.LineSegments(geom,this.badAxis);line.userData={lines:bad.edgeIds};g.add(line);this.candidates.push(line)}
 for(const [i,post] of (m.postStudy?.posts??[]).entries()){
  const b=buffer();for(const f of post.surfaces)for(let i=1;i<f.length-1;i++)for(const p of [f[0],f[i],f[i+1]]){
   b.positions.push(...p);b.uv.push(p[1],(p[0]+p[2])*4)
  }
  const mesh=new T.Mesh(geometry(b),this.postWood);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
  mesh.userData.frameIndex=-1-i-(m.opening?.members.length??0);this.candidates.push(mesh);
 }
 for(const mesh of this.candidates)if(mesh.userData.edgeIds||mesh.userData.frameIndex!=null)markJoints(mesh,this.members);
 this.portal?.traverse(mesh=>{if(mesh.userData.frameIndex!=null)markJoints(mesh,this.members)});
 this.selectDome(this.selected);
 }
 applyEntry(){
  if(!this.model)return;
  const entry=this.entryPreview?.userData;
  if(this.panels&&this.panelEntry!==this.entryPreview)this.replacePanels(this.requestedGlazing);
  const frame=withOpening(this.model,this.entryPreview);
  if(this.drawnFrame!==frame)this.buildFrameMeshes(frame);
  for(const obj of [...this.panels,this.profile,...this.interior?.children??[]]){
   if(!obj?.isMesh||obj.userData.finish===2||obj.userData.cutEnd)continue;
   cutMesh(obj,entry?.cut);
  }
  if(this.highlight)this.selectRail(this.highlightIndex);
 }
 replacePanels(glazing){
 for(const obj of [...this.panels,this.profile,...this.interior?.children??[]])obj?.userData.uncut?.geometry.dispose();
 this.interior?.removeFromParent();
 this.interior?.traverse(o=>o.geometry?.dispose());
 const old=new Set(this.panels);
 if(this.profile){this.profile.removeFromParent();this.profile.geometry.dispose()}
 this.candidates=this.candidates.filter(obj=>!old.has(obj));
 for(const obj of old){obj.removeFromParent();obj.geometry.dispose()}
 this.panels=[];
 this.buildPanels(glazing);
 }
 setGlazing(glazing){
  if(this.walkKind!=='frame')this.exitInterior();
 this.replacePanels(glazing);
 this.applyEntry();
 this.r.shadowMap.needsUpdate=true;
 this.draw()
 }
 buildPanels(glazing){
 const {model:m,group:g,selected}=this;
 this.panelEntry=this.entryPreview;
 this.entryCells=this.entryPreview?.userData.entryCells??new Set();
 this.requestedGlazing=glazing;this.homeDirty=true;
 // Keep hand-picked cells authoritative, including an empty selection.
 // Resolve generated glass only after syncDeck has placed the real door.
 if(!glazing&&this.spaceGlazing)glazing=this.spaceGlazing();
 this.requestedGlassCells=new Set();
 this.glassCells=new Set();
 const interior=this.interior=new T.Group();
 interior.visible=!!this.filled;g.add(interior);
 const intakes=m.system==='tria'?triaIntakes(m,this.entryCells,this.intakeMaterial??=
  new T.MeshBasicMaterial({color:0x171b1e,side:T.DoubleSide,depthWrite:false})):null;
 if(intakes)interior.add(intakes);
 const buffers=new Map();
 const {panels,flashing}=zomeSkin(m,this.entryCells);
 const sections=new Map();
 const surfaces=panels.size?m.faces.map(f=>panels.get(f.faceKey)??f):m.faces;
 const reference=glazing?null:referenceGlazing(m);
 for(const f of surfaces){
  const requested=glazing?glazing.has(f.faceKey):reference?reference.has(f.faceKey):f.referenceWindow??(!f.skirt&&f.n?.[2]>.7&&f.n[1]<.72);
  if(requested)this.requestedGlassCells.add(f.faceKey);
  const glass=requested&&!this.entryCells.has(f.faceKey);
  if(glass)this.glassCells.add(f.faceKey);
  const finish=glass?2:m.system==='zome'&&f.kind==='triangle'&&!f.skirt?4:m.system==='tria'&&f.skirt?6:m.system==='zome'&&f.kind==='skirt'?8:0;
  const key=f.id+'/'+finish;
  if(!buffers.has(key))buffers.set(key,{id:f.id,finish,arr:[],uv:[],cells:[]});
  const {arr,uv,cells}=buffers.get(key);
  const origin=v(f.p[0]),along=v(f.p[1]).sub(origin).normalize();
  const across=v(f.n??[0,1,0]).cross(along);
  if(glass){
   const section=windowSection(f);
   sections.set(f.faceKey,section);
   for(const triangle of paneTriangles(section.front,section.back)){
    for(const point of triangle){
     const q=point.clone().sub(origin);
     arr.push(...point);uv.push(q.dot(along)*1.6,q.dot(across)*1.6);
    }
    cells.push(f.faceKey);
   }
   continue;
  }
  for(let i=1;i<f.p.length-1;i++){
   for(const p of [f.p[0],f.p[i],f.p[i+1]]){
    const q=v(p).sub(origin);
    arr.push(...p);
    uv.push(q.dot(along)*1.6,q.dot(across)*1.6);
   }
   cells.push(f.faceKey);
  }
 }
 const reliefModel=this.entryPreview?withOpening(m,this.entryPreview):m;
 const skirt=skirtFinish(reliefModel,new Set(),this.skirtDetailMaterials);
 if(skirt.children.length)interior.add(skirt);
 // One unshadowed source below the largest window group suggests warm spill onto the deck.
 if(this.windowLight){
  const windowGroup=[...buffers.values()].filter(b=>b.finish===2).sort((a,b)=>b.arr.length-a.arr.length)[0];
  this.windowLight.visible=!!windowGroup&&this.filled;
  if(windowGroup){
   const box=new T.Box3().setFromArray(windowGroup.arr);
   box.getCenter(this.windowLight.position);
   this.windowLight.position.y=box.min.y+1.15;
  }
 }
 // The inside follows the structural faces, even under overlapping ZOME sheets.
 if(this.innerTrim){
  const lining=liningFaces(m.faces);
  const seams=facadeProfile(lining,this.glassCells,this.innerTrim,this.entryCells,[],true,sections);
  if(seams)interior.add(seams);
  const points=[],insideUV=[];
  for(const f of lining)if(!this.glassCells.has(f.faceKey)){
   // Use one basis for the whole panel, regardless of polygon ordering.
   const [along,across]=veneerAxes(v(f.n));
   for(let i=2;i<f.p.length;i++)for(const p of [f.p[0],f.p[i-1],f.p[i]]){
    points.push(...p);
    const q=v(p);insideUV.push(q.dot(along),q.dot(across));
   }
  }
  if(points.length){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(insideUV,2));geo.computeVertexNormals();
   const inner=new T.Mesh(geo,this.interiorPlywood??this.fills[0]);
   inner.receiveShadow=inner.castShadow=true;
   interior.add(inner);
  }
  // Follow the inner surface through sloping starter panels and mitred corners.
  const addSkirt=(polygons,localEntry)=>{
  const skirt=[];
  for(let polygon of polygons){
   for(const [level,sign] of [[-.004,1],[.045,-1]]){
    const clipped=[];
    polygon.forEach((a,i)=>{
     const b=polygon[(i+1)%polygon.length];
     if(sign*(a[1]-level)>=0)clipped.push(a);
     if((a[1]-level)*(b[1]-level)<0){
      const t=(level-a[1])/(b[1]-a[1]);
      clipped.push(a.map((x,j)=>x+t*(b[j]-x)));
     }
    });
    polygon=clipped;
   }
   for(let j=2;j<polygon.length;j++)skirt.push(...polygon[0],...polygon[j-1],...polygon[j]);
  }
  if(skirt.length){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(skirt,3));
   this.skirtFinish??=new T.MeshBasicMaterial({color:0xc9a780,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4});
   const mesh=new T.Mesh(geo,this.skirtFinish);
   if(localEntry){mesh.position.copy(localEntry.position);mesh.rotation.copy(localEntry.rotation);mesh.userData.cutEnd=true}
   interior.add(mesh);
  }
  };
  addSkirt(lining.filter(f=>!f.bottom&&!this.glassCells.has(f.faceKey)).map(f=>f.p));
  const entry=this.entryPreview;
  if(entry){
   // Fit the reveal skins to their posts before tracing the interior plinth.
   // applyEntry reuses this assembled model from the opening cache.
   const {opening}=reliefModel;
   // Continue the HD6 cassette lining behind the framing. Retain the
   // glazing perimeter, including the transom, and close the head return.
   if(opening?.reference&&this.lining){
    // The fitted facade already carries its own profile in panelSet.
    const points=opening.lining.panels;
    const back=new T.Mesh(liningGeometry(points),this.lining);
    back.name='Внутренняя обшивка входа';
    back.position.copy(entry.position);back.rotation.copy(entry.rotation);
    back.userData.cutEnd=true;back.receiveShadow=true;interior.add(back);
    const joints=cassetteProfile(opening.lining.parts,this.innerTrim);
    if(joints){
     joints.position.copy(entry.position);joints.rotation.copy(entry.rotation);
     joints.userData.cutEnd=true;interior.add(joints);
    }
   }
   for(const skin of entry.userData.shellMeshes){
    if(skin===entry.userData.canopyMesh)continue;
    // Generic portals wrap the fitted posts. Keep their exact cuts, and
    // use the room finish on the reverse without duplicating billable parts.
    if(this.revealBack){
     const reverse=new T.Mesh(liningGeometry(skin.geometry.attributes.position.array),opening?.reference?this.cassetteBack:this.revealBack);
     reverse.position.copy(entry.position);reverse.rotation.copy(entry.rotation);
     reverse.userData.cutEnd=true;reverse.receiveShadow=true;interior.add(reverse);
    }
    const pos=skin.geometry.attributes.position,triangles=[];
    for(let i=0;i<pos.count;i+=3)triangles.push([0,1,2].map(j=>[pos.getX(i+j),pos.getY(i+j),pos.getZ(i+j)]));
    if(opening?.reference){
     const points=opening.lining.panels;
     const inner=[];
     for(let i=0;i<points.length;i+=9)inner.push([0,3,6].map(j=>points.slice(i+j,i+j+3)));
     addSkirt(inner,entry);
    }else addSkirt(triangles,entry);
   }
  }
  if(reliefModel.opening?.lining&&this.lining){
   const ends=reliefModel.opening.lining.returns;
   const geo=liningGeometry(ends);
   // On the cassette portal these ends sit between two skins. Only
   // the shadow joint should show through at the outside perimeter.
   const returns=new T.Mesh(geo,reliefModel.opening.reference?this.trim:this.lining);
   returns.position.copy(entry.position);returns.rotation.copy(entry.rotation);
   returns.userData.cutEnd=true;
   interior.add(returns);
   const outline=new T.LineSegments(new T.EdgesGeometry(geo,12),this.jambSeam??=new T.LineBasicMaterial({color:0x252629}));
   outline.position.copy(entry.position);outline.rotation.copy(entry.rotation);
   interior.add(outline);
  }
 }
 // The ZOME relief supplies its own facet edges; hide only the flat
 // cassette outlines in house view. Structural edges remain in frame view.
 const profileFaces=m.system==='zome'?surfaces.filter(f=>f.kind!=='skirt'):surfaces;
 this.profile=this.profileMaterial&&facadeProfile(profileFaces,this.glassCells,this.profileMaterial,this.entryCells,flashing,false,sections);
 if(this.profile){this.profile.visible=!!this.filled;g.add(this.profile)}
 for(const {id,finish,arr,uv,cells} of buffers.values()){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(arr,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
  const active=Number(id===selected);
  const material=finish===4?this.footWood?.[active]:finish===6?this.triaPlinth?.[active]:finish===8?this.skirtWood?.[active]:null;
  const obj=new T.Mesh(geom,material??this.fills[(finish===2?2:0)+active]);
  obj.userData={id,finish,cells};obj.receiveShadow=true;obj.castShadow=!!this.filled&&!obj.material.transparent;
  this.panels.push(obj);g.add(obj);this.candidates.push(obj);
 }
 }
 selectDome(id){
  this.exitInterior();this.selected=id;
 const entry=this.entryPreview?.userData;
 if(entry){
  const active=this.model.faces.some(f=>f.id===id&&entry.entryCells?.has(f.faceKey));
  for(const mesh of entry.shellMeshes){
   const palette=mesh===entry.canopyMesh&&this.roofFills?this.roofFills:this.fills;
   mesh.material=palette[Number(active)];
  }
 }
 for(const obj of this.candidates||[]){const d=obj.userData;if(d.owners||d.lines)obj.visible=!this.filled;
 if(d.lines||d.frameIndex!=null)continue;
 if(d.owners){const active=d.owners.includes(id);obj.material=d.warn?this.badWood:this.filled?this.trim:(active?(d.owners.length>1||d.insert?this.seamWood:this.activeWood):this.wood)[d.variant]}
 else {const active=Number(d.id===id);
  obj.material=(d.finish===4?this.footWood?.[active]:d.finish===6?this.triaPlinth?.[active]:d.finish===8?this.skirtWood?.[active]:null)
   ??this.fills[(d.finish===2?2:0)+active]}}this.draw()}
 selectRail(index){
 this.highlightIndex=index;
 if(this.contacts){this.group.remove(this.contacts);this.contacts.geometry.dispose();this.contacts=null}
 if(this.highlight){this.group.remove(this.highlight);this.highlight.traverse(o=>{o.userData.uncut?.geometry.dispose();o.geometry?.dispose()});this.highlight=null}
 const r=this.members?.get(index);if(r?.solid.valid){const b=buffer();addRail(b,r);this.chosen.polygonOffset=true;this.chosen.polygonOffsetFactor=r.bundle?0:-2;this.chosen.polygonOffsetUnits=r.bundle?0:-2;
 this.highlight=new T.Mesh(geometry(b),this.chosen);this.highlight.renderOrder=1;
 // Preserve the seams between the three blanks even on coplanar faces.
 if(r.bundle){
  const outer=new Set(r.solid.surfaces);
  for(const piece of r.solid.pieces){
   const faces=buffer();addRail(faces,r,piece.filter(f=>outer.has(f)));
   const g=geometry(faces),outline=new T.LineSegments(new T.EdgesGeometry(g,.1),this.jointOutline);
   g.dispose();outline.renderOrder=2;this.highlight.add(outline);
  }
 }
 this.group.add(this.highlight)}else if(r){const g=new T.BufferGeometry().setFromPoints([v(r.a),v(r.b)]);this.highlight=new T.Line(g,this.selectedAxis);this.highlight.renderOrder=3;this.group.add(this.highlight)}
 if(r?.solid.valid){
  const pts=[];
  for(const cap of [...r.solid.endAPlanes,...r.solid.endBPlanes,...(r.solid.sideContacts??[])])for(const p of cap.contactPolygons||[])
   for(let i=1;i<p.length-1;i++)pts.push(...p[0],...p[i],...p[i+1]);
  if(pts.length){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   this.contacts=new T.Mesh(g,this.contactMaterial);this.contacts.renderOrder=4;this.group.add(this.contacts)
  }
 }
 this.draw()
 }
 capture(model){
  if(this.model!==model||this.r.getContext().isContextLost()||!this.c.width||!this.c.height)return null;
  // The cover has its own resolution. The logical viewport, framing and
  // adaptive history are identical before and after the synchronous copy.
  const r=this.r,visible=this.scaleGuide.group.visible,ratio=r.getPixelRatio();
  const {x:w,y:h}=r.getSize(new T.Vector2()),copy=document.createElement('canvas');
  this.scaleGuide.group.visible=false;this.exportingFrame=true;
  try{
   if(w>0&&h>0)r.setPixelRatio(1800/Math.max(w,h));
   if(this.planning||this.spaceScene?.visible()){
    if(!this.spaceScene?.capture())return null;
   }else this.draw();
   copy.width=this.c.width;copy.height=this.c.height;
   const ctx=copy.getContext('2d');if(!ctx)return null;
   ctx.fillStyle='#213f39';ctx.fillRect(0,0,copy.width,copy.height);ctx.drawImage(this.c,0,0);
  }finally{
   this.exportingFrame=false;this.scaleGuide.group.visible=visible;
   r.setPixelRatio(ratio);this.spaceScene?.invalidate();this.draw();
  }
  return {data:copy.toDataURL('image/jpeg',.91),width:copy.width,height:copy.height}
 }
 focusRail(index){
  this.exitInterior();
  const r=this.members?.get(index);if(!r)return;
  const target=v(r.a).lerp(v(r.b),.5),dir=v(r.frame.n);dir.y=0;
  if(dir.lengthSq()<.01)dir.copy(this.cam.position).sub(this.controls.target).setY(0);
  dir.normalize().setY(.47).normalize();
  const field=Math.max(2.2,2*v(r.a).distanceTo(v(r.b)));
  this.siteOrbit=null;
  target.y+=field*.19;this.controls.target.copy(target);
  this.cam.position.copy(target).addScaledVector(dir,field/(2*Math.tan(this.cam.fov*Math.PI/360)*Math.min(1,this.cam.aspect)));
  this.controls.update();this.draw()
 }
 endPortPick(){
  const tool=this.portTool;if(!tool)return;
  tool.mesh.removeFromParent();tool.mesh.geometry.dispose();tool.mesh.material.dispose();
  this.c.style.cursor='';this.portTool=null;tool.done();this.draw()
 }
 beginPortPick(id,accept,done){
  this.exitInterior();
  this.endPortPick();const part=this.model?.parts.find(p=>p.id===id);if(!part)return;
  const pts=[],indices=[],origin=[part.x,part.y,part.z];
  for(const [j,f] of part.local.faces.entries())for(let i=1;i<f.p.length-1;i++){
   for(const p of [f.p[0],f.p[i],f.p[i+1]])pts.push(...p.map((x,k)=>x+origin[k]));indices.push(j)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0x50cde3,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false}));
  this.group.add(mesh);mesh.updateMatrixWorld(true);this.c.style.cursor='crosshair';this.portTool={mesh,indices,accept,done};this.draw()
 }
 pick(x,y){if(this.walk||!this.candidates)return;this.ray.params.Line.threshold=.045;this.ray.setFromCamera({x,y},this.cam);
 if(this.portTool){const {mesh,indices,accept}=this.portTool,hit=this.ray.intersectObject(mesh)[0];
  if(hit){const index=indices[hit.faceIndex];this.endPortPick();accept(index)}return}
 const pickable=this.candidates.filter(o=>o.visible);
 if(!this.filled)this.portal?.traverse(o=>{if(o.isMesh&&o.userData.frameIndex!=null)pickable.push(o)});
 if(this.filled&&this.profile?.userData.cells)pickable.push(this.profile);
 const hits=this.ray.intersectObjects(pickable,false).filter(h=>
  (h.object!==this.profile||this.profile.userData.cells[h.faceIndex])&&
  (!this.cutaway||this.sectionPlane.distanceToPoint(h.point)>=-1e-7));
 if(this.placeEntry&&this.filled){
  if(hits.length){
   const p=hits[0].point;
   this.placeEntry(locateEntry(this.plans,new T.Vector2(p.x,p.z)));
  }
  return;
 }
 // The door is a separate module. A click on it must never edit the far wall.
 if(this.filled&&this.entryPreview){
  const door=this.ray.intersectObject(this.entryPreview,true).find(h=>!this.cutaway||this.sectionPlane.distanceToPoint(h.point)>=-1e-7);
  if(door&&door.distance<(hits[0]?.distance??Infinity))return;
 }
 // In wireframe an invisible, near panel must not mask a visible rear rail.
 const timber=h=>h.object.userData.frameIndex!=null||h.object.userData.edgeIds||h.object.userData.lines;
 const hit=this.filled?hits.find(h=>timber(h)&&h.distance<=(hits[0]?.distance??0)+.001)??hits[0]:hits.find(timber)??hits[0];if(!hit)return;
 if(hit.object===this.profile)return this.profile.userData.cells[hit.faceIndex];
 const d=hit.object.userData,index=d.frameIndex??d.edgeIds?.[hit.faceIndex]??d.lines?.[Math.floor(hit.index/2)],r=this.members.get(index);
 return {id:r?(r.owners.includes(this.selected)?this.selected:r.owners[0]):d.id,edge:index??null,cell:d.cells?.[hit.faceIndex]}
 }
 draw(){
  if(this.orbitFrame){cancelAnimationFrame(this.orbitFrame);this.orbitFrame=0}
  if(this.planning||this.spaceScene?.visible())return this.spaceScene?.draw(false,true);
  if(!this.model)return;
  if(this.homeDirty&&this.syncGenerated){
   this.homeDirty=false;this.syncGenerated();
  }
  this.generatedHome?.display();
  if(this.siteOrbit&&!this.walk&&!this.enteringWalk&&this.controls.enabled)
   trackOverview(this.siteOrbit,this.controls.target,this.cam.position);
  this.updateSection();
  // Cutaway follows the camera. The complete house and its sun are static;
  // editing, glazing and lighting already invalidate their shadow map.
  this.r.shadowMap.autoUpdate=!this.filled||!!this.cutaway;
  this.paintSite();
 }
 // Perspective cameras and walking share the very same scene. Borrow the
 // camera only for this paint, leaving the editor orbit and its target intact.
 roomView(camera,compile){
  const cam=this.cam,r=this.r;
  const {autoUpdate}=r.shadowMap,clip=r.localClippingEnabled;
  const hidden=[this.scaleGuide?.group,this.highlight,this.contacts,this.waterGroup].filter(o=>o?.visible);
  try{
   this.cam=camera;r.localClippingEnabled=false;r.shadowMap.autoUpdate=false;
   for(const node of hidden)node.visible=false;
   return this.paintSite(compile);
  }finally{
   for(const node of hidden)node.visible=true;
   this.cam=cam;r.localClippingEnabled=clip;r.shadowMap.autoUpdate=autoUpdate;
  }
 }
 paintSite(compile=false){
  if(this.filled&&this.clearing?.refresh(this.plans,this.entryPreview,this.cam,!this.qualityDisabled,this))this.r.shadowMap.needsUpdate=true;
  if((this.filled?this.clearing:this.r.isWebGLRenderer)&&!this.qualityMode&&!this.qualityPending&&!this.qualityDisabled){
   this.qualityPending=this.setRealistic(true).catch(error=>{
    this.qualityDisabled=true;this.onWorldProgress?.(1);console.warn('Enhanced rendering unavailable',error);
   }).finally(()=>{this.qualityPending=null});
  }
  if(compile)return this.r.compileAsync?.(this.scene,this.cam);
  this.viewport(this.surveyTarget?'room':this.previewingSite?'inside':this.walk||this.enteringWalk?'walk':this.filled?'dome':'frame',this.cam);
  if(this.qualityMode)this.qualityMode.render();
  else this.r.render(this.scene,this.cam);
 }
 overview(offset){
  const site=settingPlan(this.settingKind,this.model,this.plans,this.entryPreview);
  if(!site)return;
  const [x,y,z,tx,ty,tz]=site.view;
  const home=v(this.model.bounds.map(([a,b])=>(a+b)/2));
  home.y=home.y*.59+(this.deck?deckGround*.56:0);
  this.controls.target.set(tx,ty,tz);
  const reach=Math.min(1.7,Math.max(1,1.58/this.cam.aspect));
  this.cam.position.set(x,y,z).sub(this.controls.target).multiplyScalar(reach).add(this.controls.target);
  this.siteOrbit={home,wide:this.controls.target.clone(),distance:this.controls.getDistance()};
  this.controls.maxDistance=orbitLimit(this.fitDistance??1,this.siteOrbit.distance);
  if(offset)this.cam.position.copy(this.controls.target).add(offset);
  this.cam.far=Math.max(180,this.controls.maxDistance+125);
  this.cam.updateProjectionMatrix();
  this.controls.update();
  this.draw();
 }
 fit(reset){
 if(this.walk){if(reset)this.walk.reset();else this.draw();return}
 this.siteOrbit=null;
 const m=this.model;if(!m)return;const c=this.controls,ctr=m.bounds.map(([a,b])=>(a+b)/2),target=v(ctr);target.y*=.59;
 const elevated=this.filled&&this.deck;
 if(elevated)target.y+=deckGround*.56;
 // In a paired shell the entrance can be on either side of the valley.
 // Show its face on the first orbit. A subsequent edit keeps the user's orbit.
 const paired=this.entryPreview&&m.system==='hexa'&&m.parts.length===2&&m.faces.some(f=>f.hd6Joint);
 const yaw=paired?this.entryPreview.rotation.y*.7:0;
 const dir=!reset?this.cam.position.clone().sub(c.target):
  this.mode==='plan'?new T.Vector3(0,1,.001):
  paired?new T.Vector3(Math.sin(yaw),elevated?.145:.33,Math.cos(yaw)):
  m.hd6Scale?new T.Vector3(-1.65,.57,1):new T.Vector3(.48,elevated?.135:.33,1);
 dir.normalize();
 c.target.copy(target);this.cam.position.copy(target).addScaledVector(dir,14);this.cam.lookAt(target);this.cam.updateMatrixWorld();
 const right=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(this.cam.matrixWorld,1),y=Math.tan(this.cam.fov*Math.PI/360);
 let d=1;
 const include=p=>{const v0=v(p).sub(target);d=Math.max(d,v0.dot(dir)+Math.max(Math.abs(v0.dot(right))/(y*this.cam.aspect*.85),Math.abs(v0.dot(up))/(y*.74)))};
 for(const f of m.faces)for(const p of f.p)include(p);
 if(elevated)for(const {rim,piles} of this.plans){
  for(const p of rim)include([p.x,0,p.y]);
  for(const p of piles)include([p.x,deckGround,p.y]);
 }
 if(elevated&&this.entryPreview){
  const {min,max}=new T.Box3().setFromObject(this.entryPreview);
  for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])include([x,y,z]);
 }
 this.fitDistance=d;
 c.maxDistance=orbitLimit(d);
 c.zoomSpeed=.8;
 this.syncLandscape();this.cam.far=Math.max(180,c.maxDistance+125);this.cam.updateProjectionMatrix();this.cam.position.copy(target).addScaledVector(dir,d);c.update();
 if(reset&&this.filled&&!this.started&&this.settingKind&&this.settingKind!=='forest')this.overview();
 if(reset){this.initialPolar=c.getPolarAngle();this.initialAzimuth=c.getAzimuthalAngle()}
 this.draw()
 }
}
